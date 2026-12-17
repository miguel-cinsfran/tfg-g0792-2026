// Generar sesión (un solo generador para FULL_BODY/UPPER/LOWER).
// Plantillas en templates.json, parámetros por objetivo en objetivos.json
// (via reglas.ts). Selección determinista via seleccion.ts. Los motivos
// se arman en motivos.ts y no cambian las decisiones.

import type {
	DecisionSesion,
	Ejercicio,
	EjercicioPlanificado,
	EstadoEjercicio,
	Objetivo,
	Patron,
	Perfil,
	SesionCompletada,
	TipoSesion,
	Zona,
} from './schema.js';
import { rules, templates, parametrosDeObjetivo } from './reglas.js';
import type { ParametrosObjetivo, Slot, TemplateDef } from './reglas.js';
import { ordenarParaSeleccion } from './seleccion.js';
import { nivelNumerico, grupoDePatron } from './evaluacion.js';
import type { GrupoEvaluable } from './evaluacion.js';
import {
	motivosDelPlan,
	motivosDeTiempo,
	decisionesDelGenerador,
	desgloseDeCantidad,
} from './motivos.js';

export {
	duracionEstimada,
	recortarAPresupuesto,
	type Prioridad,
	type EsPorTiempo,
	type ItemPlanConPrioridad,
} from './presupuesto.js';
import { recortarAPresupuesto, type EsPorTiempo, type ItemPlanConPrioridad } from './presupuesto.js';

export { limitarAlRango } from './reglas.js';

export function calcularRepsPlanificadas(
	estado: EstadoEjercicio | undefined,
	ejercicio: Ejercicio,
	objetivo: Objetivo,
): number {
	const { limitado, reduccion } = desgloseDeCantidad(estado, ejercicio, objetivo);
	if (!reduccion) return limitado;
	// Reintroducción post-dolor: las primeras sesiones vuelven a volumen
	// reducido. El estado real no baja; solo el plan de esta sesión.
	const porcentaje = rules.dolor['RULE-DOLOR-REINTRO-PORCENTAJE'];
	return Math.max(1, Math.floor((limitado * porcentaje) / 100));
}

// Lo que la selección de cada slot necesita del perfil, los estados y el historial.
interface ContextoSeleccion {
	plantilla: TemplateDef;
	params: ParametrosObjetivo;
	objetivo: Objetivo;
	catalogo: Ejercicio[];
	estados: EstadoEjercicio[];
	idsRecientes: Set<string>;
	idsBloqueados: Set<string>;
	estadoPorId: Map<string, EstadoEjercicio>;
	zonasDolor: Set<Zona>;
	desdeBase: Set<GrupoEvaluable>;
	nivelPorGrupo: Record<GrupoEvaluable, number>;
	tieneAnclaje: boolean;
}

function armarContextoSeleccion(
	tipo_sesion: TipoSesion,
	perfil: Perfil,
	catalogo: Ejercicio[],
	estados: EstadoEjercicio[],
	sesionesRecientes: SesionCompletada[],
): ContextoSeleccion {
	const plantilla = templates[tipo_sesion];
	const params = parametrosDeObjetivo(perfil.objetivo);

	const ventana = rules.ejercicio_seleccion['RULE-SEL-HISTORIAL-SESIONES'];
	const idsRecientes = new Set(
		[...sesionesRecientes]
			.sort((a, b) => b.fecha - a.fecha)
			.slice(0, ventana)
			.flatMap((s) => s.ejercicios.map((e) => e.ejercicio_id)),
	);

	const idsBloqueados = new Set(estados.filter((e) => e.bloqueado).map((e) => e.ejercicio_id));
	const estadoPorId = new Map(estados.map((e) => [e.ejercicio_id, e]));
	const zonasDolor = new Set(perfil.zonas_dolor_preexistente);
	const desdeBase = new Set(perfil.grupos_desde_base ?? []);
	const nivelPorGrupo: Record<GrupoEvaluable, number> = {
		PUSH: nivelNumerico(perfil.evaluacion_por_patron.PUSH),
		PULL: nivelNumerico(perfil.evaluacion_por_patron.PULL),
		LEGS: nivelNumerico(perfil.evaluacion_por_patron.LEGS),
		CORE: nivelNumerico(perfil.evaluacion_por_patron.CORE),
	};

	return {
		plantilla,
		params,
		objetivo: perfil.objetivo,
		catalogo,
		estados,
		idsRecientes,
		idsBloqueados,
		estadoPorId,
		zonasDolor,
		desdeBase,
		nivelPorGrupo,
		tieneAnclaje: perfil.tiene_anclaje,
	};
}

function filtrarPool(
	slot: Slot,
	catalogo: Ejercicio[],
	contexto: ContextoSeleccion,
	idsElegidos: Set<string>,
): Ejercicio[] {
	// Nivel: el filtro conservador no pisa una elección explícita del
	// usuario. Un estado propio solo existe por haberlo ejecutado o por
	// haberlo elegido (cambio de variante en biblioteca, sugerencia de
	// progresión aceptada); sin esta excepción, la variante confirmada
	// por encima del nivel no aparecía nunca.
	const pool = catalogo.filter(
		(e) =>
			e.patron === slot.patron &&
			(nivelNumerico(e.nivel_requerido) <= contexto.nivelPorGrupo[grupoDePatron(slot.patron)] ||
				contexto.estadoPorId.has(e.id)) &&
			(!contexto.desdeBase.has(grupoDePatron(e.patron)) ||
				e.regresion_id === null ||
				contexto.estadoPorId.has(e.id)) &&
			(!e.requiere_anclaje || contexto.tieneAnclaje) &&
			!contexto.idsBloqueados.has(e.id) &&
			!idsElegidos.has(e.id) &&
			e.zonas_involucradas.every((zona) => !contexto.zonasDolor.has(zona)),
	);
	if (slot.subpatron) {
		return pool.filter((e) => e.subpatron === slot.subpatron);
	}
	return pool;
}

function tienePoolPermanente(slot: Slot, catalogo: Ejercicio[], contexto: ContextoSeleccion): boolean {
	// Causa permanente (equipo o dolor declarado) vs bloqueo en
	// sesión: el pool sin nivel, base ni bloqueos decide.
	const poolPermanente = catalogo.filter(
		(e) =>
			e.patron === slot.patron &&
			(!e.requiere_anclaje || contexto.tieneAnclaje) &&
			e.zonas_involucradas.every((zona) => !contexto.zonasDolor.has(zona)) &&
			(slot.subpatron === undefined || e.subpatron === slot.subpatron),
	);
	return poolPermanente.length > 0;
}

function candidatosDelSlot(
	slot: Slot,
	pool: Ejercicio[],
	idsRecientes: Set<string>,
): { candidatos: Ejercicio[]; hayFrescos: boolean } {
	if (!slot.novedad) return { candidatos: pool, hayFrescos: false };
	const frescos = pool.filter((e) => !idsRecientes.has(e.id));
	return frescos.length > 0
		? { candidatos: frescos, hayFrescos: true }
		: { candidatos: pool, hayFrescos: false };
}

function planificarSlot(
	slot: Slot,
	catalogo: Ejercicio[],
	contexto: ContextoSeleccion,
	idsElegidos: Set<string>,
	patronesSinPool: Patron[],
	patronesFueraDelPlan: Patron[],
): ItemPlanConPrioridad | null {
	const pool = filtrarPool(slot, catalogo, contexto, idsElegidos);

	if (pool.length === 0) {
		if (tienePoolPermanente(slot, catalogo, contexto)) patronesSinPool.push(slot.patron);
		else patronesFueraDelPlan.push(slot.patron);
		return null;
	}

	const { candidatos, hayFrescos } = candidatosDelSlot(slot, pool, contexto.idsRecientes);
	const elegido = ordenarParaSeleccion(candidatos, contexto.estados, contexto.objetivo, catalogo)[0];
	idsElegidos.add(elegido.id);

	const estado = contexto.estadoPorId.get(elegido.id);
	const motivos = motivosDelPlan(
		{
			pool, candidatos, novedad: slot.novedad, hayFrescos,
			estados: contexto.estados, objetivo: contexto.objetivo, catalogo,
		},
		estado,
		elegido,
	);

	const series =
		slot.prioridad_series === 'alta'
			? contexto.params.series_por_ejercicio
			: Math.max(contexto.params.series_por_ejercicio - 1, 2);

	const entry: EjercicioPlanificado = {
		ejercicio_id: elegido.id,
		series,
		reps_objetivo: calcularRepsPlanificadas(estado, elegido, contexto.objetivo),
		rir_objetivo: contexto.params.rir,
		descanso_segundos: contexto.params.descanso_seg,
		motivos,
	};
	return { entry, prioridad: slot.prioridad_series, patron: slot.patron };
}

function recortarSegunPerfil(
	items: readonly ItemPlanConPrioridad[],
	perfil: Perfil,
	catalogo: Ejercicio[],
): ItemPlanConPrioridad[] {
	const presupuesto = rules.presupuesto;
	const porId = new Map(catalogo.map((e) => [e.id, e]));
	const esPorTiempo: EsPorTiempo = (id) => porId.get(id)?.medido_en === 'segundos';
	return recortarAPresupuesto(
		items,
		perfil.duracion_sesion_min * 60,
		presupuesto['RULE-PRESUPUESTO-SEG-POR-REPETICION'],
		presupuesto['RULE-PRESUPUESTO-CALENTAMIENTO-SEG'],
		presupuesto['RULE-PRESUPUESTO-MIN-SERIES'],
		esPorTiempo,
		perfil.objetivo,
	);
}

function planRecortado(
	itemsConPrioridad: readonly ItemPlanConPrioridad[],
	recortado: readonly ItemPlanConPrioridad[],
	objetivo: Objetivo,
): { plan: EjercicioPlanificado[]; quitados: ItemPlanConPrioridad[] } {
	const antesPorId = new Map(itemsConPrioridad.map((i) => [i.entry.ejercicio_id, i]));
	const quedan = new Set(recortado.map((i) => i.entry.ejercicio_id));
	const quitados = itemsConPrioridad.filter((i) => !quedan.has(i.entry.ejercicio_id));
	const plan = recortado.map((item) => {
		const antes = antesPorId.get(item.entry.ejercicio_id);
		const perdioSeries = antes !== undefined && item.entry.series < antes.entry.series;
		return {
			...item.entry,
			motivos: [
				...(item.entry.motivos ?? []),
				...motivosDeTiempo(perdioSeries, item.prioridad, objetivo),
			],
		};
	});
	return { plan, quitados };
}

// `sesionesRecientes` es el historial reciente; el filtro de novedad
// toma las últimas RULE-SEL-HISTORIAL-SESIONES por fecha (lo recorta
// la función, no hace falta pre-cortarlo). `decisionInicial`, cuando
// llega, es la regla de división que fijó `tipo_sesion`.
export function generarSesion(
	tipo_sesion: TipoSesion,
	perfil: Perfil,
	catalogo: Ejercicio[],
	estados: EstadoEjercicio[],
	sesionesRecientes: SesionCompletada[],
	decisionInicial?: DecisionSesion,
): GeneracionResultado {
	const contexto = armarContextoSeleccion(tipo_sesion, perfil, catalogo, estados, sesionesRecientes);

	// Un mismo ejercicio no se repite dentro de la sesión aunque dos
	// slots compartan pool. Defensa ante templates futuros.
	const idsElegidos = new Set<string>();

	const itemsConPrioridad: ItemPlanConPrioridad[] = [];
	const patronesSinPool: Patron[] = [];
	const patronesFueraDelPlan: Patron[] = [];

	for (const slot of contexto.plantilla.slots) {
		const item = planificarSlot(slot, catalogo, contexto, idsElegidos, patronesSinPool, patronesFueraDelPlan);
		if (item !== null) itemsConPrioridad.push(item);
	}

	// patrones_sin_pool se computa antes del recorte: la falta de pool
	// no se resuelve quitando ejercicios.
	const recortado = recortarSegunPerfil(itemsConPrioridad, perfil, catalogo);
	const { plan, quitados } = planRecortado(itemsConPrioridad, recortado, perfil.objetivo);

	return {
		plan,
		patrones_sin_pool: patronesSinPool,
		patrones_fuera_del_plan: patronesFueraDelPlan,
		decisiones: [
			...(decisionInicial === undefined ? [] : [decisionInicial]),
			...decisionesDelGenerador(patronesSinPool, patronesFueraDelPlan, quitados),
		],
	};
}

export interface GeneracionResultado {
	plan: EjercicioPlanificado[];
	// Patrones cuyo pool quedó vacío tras los filtros. La UI lo resuelve
	// con el menú de contingencia de ALG-07.
	patrones_sin_pool: Patron[];
	// Patrones vacíos por causa permanente (equipo o dolor declarado
	// en el alta): fuera del plan, no se avisan como contingencia.
	patrones_fuera_del_plan: Patron[];
	// Reglas que dieron el tipo y explican los lugares sin plan.
	decisiones: DecisionSesion[];
}
