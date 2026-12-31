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
	TipoSesion,
	Zona,
} from './schema.js';
import { rules, templates, parametrosDeObjetivo } from './reglas.js';
import type { ParametrosObjetivo, Slot, TemplateDef } from './reglas.js';
import { idVarianteActualDe, idBaseDe, elegirVarianteDisponible } from './variante-actual.js';
import { movimientosFueraValidos } from './movimientos-fuera.js';
import {
	motivosDeVariante,
	motivosDeCantidad,
	motivosDeTiempo,
	decisionesDelGenerador,
	desgloseDeCantidad,
} from './motivos.js';

import {
	recortarAPresupuesto,
	sumarSeriesConExperiencia,
	type ItemPlanConPrioridad,
} from './presupuesto.js';
import { medidaDeDe } from './trabajo.js';
import { formarBloques } from './bloques.js';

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
	perfil: Perfil;
	catalogo: Ejercicio[];
	estados: EstadoEjercicio[];
	idsBloqueados: Set<string>;
	estadoPorId: Map<string, EstadoEjercicio>;
	zonasDolor: Set<Zona>;
	tieneAnclaje: boolean;
	movimientosFuera: Set<string>;
}

function armarContextoSeleccion(
	tipo_sesion: TipoSesion,
	perfil: Perfil,
	catalogo: Ejercicio[],
	estados: EstadoEjercicio[],
): ContextoSeleccion {
	const plantilla = templates[tipo_sesion];
	const params = parametrosDeObjetivo(perfil.objetivo);
	const idsBloqueados = new Set(estados.filter((e) => e.bloqueado).map((e) => e.ejercicio_id));
	const estadoPorId = new Map(estados.map((e) => [e.ejercicio_id, e]));

	return {
		plantilla,
		params,
		objetivo: perfil.objetivo,
		perfil,
		catalogo,
		estados,
		idsBloqueados,
		estadoPorId,
		zonasDolor: new Set(perfil.zonas_dolor_preexistente),
		tieneAnclaje: perfil.tiene_anclaje,
		movimientosFuera: new Set(movimientosFueraValidos(perfil, catalogo)),
	};
}

function filtrarPool(
	slot: Slot,
	catalogo: Ejercicio[],
	contexto: ContextoSeleccion,
	idsElegidos: Set<string>,
	excluirFuera = true,
): Ejercicio[] {
	// El nivel solo fija la variante inicial; la generación no filtra
	// por nivel. Cada lugar usa la variante actual de su cadena.
	const pool = catalogo.filter(
		(e) =>
			e.patron === slot.patron &&
			(!e.requiere_anclaje || contexto.tieneAnclaje) &&
			!contexto.idsBloqueados.has(e.id) &&
			!idsElegidos.has(e.id) &&
			e.zonas_involucradas.every((zona) => !contexto.zonasDolor.has(zona)) &&
			(!excluirFuera || !contexto.movimientosFuera.has(idBaseDe(e, contexto.catalogo))),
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

type ResultadoSlot =
	| { tipo: 'fuera_del_plan' }
	| { tipo: 'elegido_fuera' }
	| { tipo: 'sin_pool' }
	| { tipo: 'elegido'; ejercicio: Ejercicio; esRespaldo: boolean };

function elegirDelSlot(
	slot: Slot,
	catalogo: Ejercicio[],
	contexto: ContextoSeleccion,
	idsElegidos: Set<string>,
): ResultadoSlot {
	const pool = filtrarPool(slot, catalogo, contexto, idsElegidos);
	if (pool.length === 0) {
		if (!tienePoolPermanente(slot, catalogo, contexto)) return { tipo: 'fuera_del_plan' };
		return filtrarPool(slot, catalogo, contexto, idsElegidos, false).length > 0
			? { tipo: 'elegido_fuera' }
			: { tipo: 'sin_pool' };
	}

	const representante = catalogo.find(
		(e) => e.patron === slot.patron && (slot.subpatron === undefined || e.subpatron === slot.subpatron),
	)!;
	const actualId = idVarianteActualDe(representante, contexto.perfil, catalogo);
	const actual = catalogo.find((e) => e.id === actualId) ?? representante;
	const { ejercicio, esRespaldo } = elegirVarianteDisponible(
		actual,
		new Set(pool.map((e) => e.id)),
		catalogo,
	);
	return ejercicio === null ? { tipo: 'sin_pool' } : { tipo: 'elegido', ejercicio, esRespaldo };
}

function planificarSlot(
	slot: Slot,
	catalogo: Ejercicio[],
	contexto: ContextoSeleccion,
	idsElegidos: Set<string>,
	patronesSinPool: Patron[],
	patronesFueraDelPlan: Patron[],
	patronesElegidosFuera: Patron[],
): ItemPlanConPrioridad | null {
	const resultado = elegirDelSlot(slot, catalogo, contexto, idsElegidos);
	if (resultado.tipo === 'sin_pool') {
		if (!slot.opcional) patronesSinPool.push(slot.patron);
		return null;
	}
	if (resultado.tipo === 'fuera_del_plan') {
		if (!slot.opcional) patronesFueraDelPlan.push(slot.patron);
		return null;
	}
	if (resultado.tipo === 'elegido_fuera') {
		if (!slot.opcional) patronesElegidosFuera.push(slot.patron);
		return null;
	}
	const { ejercicio: elegido, esRespaldo } = resultado;
	idsElegidos.add(elegido.id);

	const estado = contexto.estadoPorId.get(elegido.id);
	const motivos = [
		...motivosDeVariante(esRespaldo),
		...motivosDeCantidad(estado, elegido, contexto.objetivo),
	];

	const series = contexto.params.series_por_ejercicio;

	const entry: EjercicioPlanificado = {
		ejercicio_id: elegido.id,
		series,
		reps_objetivo: calcularRepsPlanificadas(estado, elegido, contexto.objetivo),
		rir_objetivo: contexto.params.rir,
		descanso_segundos: contexto.params.descanso_seg,
		transicion_segundos: contexto.params.transicion_seg,
		motivos,
	};
	return {
		entry,
		prioridad: slot.prioridad_series,
		patron: slot.patron,
		...(slot.opcional ? { opcional: true } : {}),
	};
}

function recortarSegunPerfil(
	items: readonly ItemPlanConPrioridad[],
	perfil: Perfil,
	catalogo: Ejercicio[],
	transicionSeg: number,
	segPorRepeticion: number,
): ItemPlanConPrioridad[] {
	const presupuesto = rules.presupuesto;
	return recortarAPresupuesto(
		items,
		perfil.duracion_sesion_min * 60,
		segPorRepeticion,
		presupuesto['RULE-PRESUPUESTO-CALENTAMIENTO-SEG'],
		presupuesto['RULE-PRESUPUESTO-MIN-SERIES'],
		medidaDeDe(catalogo),
		perfil.objetivo,
		transicionSeg,
	);
}

function planRecortado(
	itemsConPrioridad: readonly ItemPlanConPrioridad[],
	recortado: readonly ItemPlanConPrioridad[],
	objetivo: Objetivo,
): { plan: EjercicioPlanificado[]; quitados: ItemPlanConPrioridad[] } {
	const antesPorId = new Map(itemsConPrioridad.map((i) => [i.entry.ejercicio_id, i]));
	const quedan = new Set(recortado.map((i) => i.entry.ejercicio_id));
	// Los opcionales que no entraron nunca se ofrecieron: no se informan
	// como ejercicios quitados por tiempo.
	const quitados = itemsConPrioridad.filter(
		(i) => !quedan.has(i.entry.ejercicio_id) && i.opcional !== true,
	);
	const plan = recortado.map((item) => {
		const antes = antesPorId.get(item.entry.ejercicio_id);
		const perdioSeries = antes !== undefined && item.entry.series < antes.entry.series;
		const ganoSeries = antes !== undefined && item.entry.series > antes.entry.series;
		return {
			...item.entry,
			motivos: [
				...(item.entry.motivos ?? []),
				...(ganoSeries ? ['R-CAN-07' as const] : []),
				...motivosDeTiempo(perdioSeries, item.prioridad, objetivo),
			],
		};
	});
	return { plan, quitados };
}

// Forma los bloques del plan completo antes de recortar para que la
// estimación aproveche las parejas, y los vuelve a formar después porque
// quitar ejercicios no deja huecos en la numeración.
function planRecortadoPorBloques(
	itemsConPrioridad: readonly ItemPlanConPrioridad[],
	perfil: Perfil,
	catalogo: Ejercicio[],
	transicionSeg: number,
	segPorRepeticion: number,
): { plan: EjercicioPlanificado[]; quitados: ItemPlanConPrioridad[] } {
	// La regla es el piso: con velocidad rápida el plan no gana series.
	const segsParaPlan = Math.max(
		rules.presupuesto['RULE-PRESUPUESTO-SEG-POR-REPETICION'], segPorRepeticion,
	);
	const planCompleto = formarBloques(
		itemsConPrioridad.map((i) => i.entry), perfil.objetivo, catalogo,
	);
	const itemsConBloque = itemsConPrioridad.map((i, indice) => ({
		...i,
		entry: planCompleto[indice],
	}));
	const recortado = recortarSegunPerfil(itemsConBloque, perfil, catalogo, transicionSeg, segsParaPlan);
	const presupuesto = rules.presupuesto;
	const sumado = sumarSeriesConExperiencia(
		recortado,
		perfil,
		perfil.duracion_sesion_min * 60,
		segsParaPlan,
		presupuesto['RULE-PRESUPUESTO-CALENTAMIENTO-SEG'],
		medidaDeDe(catalogo),
		transicionSeg,
	);
	const { plan: recortadoFinal, quitados } = planRecortado(
		itemsConBloque, sumado, perfil.objetivo,
	);
	const plan = formarBloques(recortadoFinal, perfil.objetivo, catalogo).map(
		(entry): EjercicioPlanificado => ({
			...entry,
			motivos: [...(entry.motivos ?? []), 'R-ORD-01'],
		}),
	);
	return { plan, quitados };
}

// `decisionInicial`, cuando llega, es la regla de división que fijó
// `tipo_sesion`.
export function generarSesion(
	tipo_sesion: TipoSesion,
	perfil: Perfil,
	catalogo: Ejercicio[],
	estados: EstadoEjercicio[],
	decisionInicial?: DecisionSesion,
	segPorRepeticion = rules.presupuesto['RULE-PRESUPUESTO-SEG-POR-REPETICION'],
): GeneracionResultado {
	const contexto = armarContextoSeleccion(tipo_sesion, perfil, catalogo, estados);

	// Un mismo ejercicio no se repite dentro de la sesión aunque dos
	// slots compartan pool. Defensa ante templates futuros.
	const idsElegidos = new Set<string>();

	const itemsConPrioridad: ItemPlanConPrioridad[] = [];
	const patronesSinPool: Patron[] = [];
	const patronesFueraDelPlan: Patron[] = [];
	const patronesElegidosFuera: Patron[] = [];

	for (const slot of contexto.plantilla.slots) {
		const item = planificarSlot(
			slot, catalogo, contexto, idsElegidos,
			patronesSinPool, patronesFueraDelPlan, patronesElegidosFuera,
		);
		if (item !== null) itemsConPrioridad.push(item);
	}

	// patrones_sin_pool se computa antes del recorte: la falta de pool
	// no se resuelve quitando ejercicios.
	const { plan, quitados } = planRecortadoPorBloques(
		itemsConPrioridad, perfil, catalogo, contexto.params.transicion_seg, segPorRepeticion,
	);

	return {
		plan,
		patrones_sin_pool: patronesSinPool,
		patrones_fuera_del_plan: patronesFueraDelPlan,
		patrones_elegidos_fuera: patronesElegidosFuera,
		decisiones: [
			...(decisionInicial === undefined ? [] : [decisionInicial]),
			...decisionesDelGenerador(
				patronesSinPool, patronesFueraDelPlan, quitados, patronesElegidosFuera,
			),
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
	// Patrones vacíos solo porque la persona dejó fuera el movimiento.
	patrones_elegidos_fuera?: Patron[];
	// Reglas que dieron el tipo y explican los lugares sin plan.
	decisiones: DecisionSesion[];
}
