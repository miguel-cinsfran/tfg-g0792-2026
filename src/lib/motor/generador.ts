// Generar sesión (un solo generador para FULL_BODY/UPPER/LOWER).
// Plantillas en templates.json, parámetros por objetivo en objetivos.json
// (via reglas.ts). Selección determinista via seleccion.ts.

import type {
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
import type { ParametrosObjetivo, PrioridadSeries, Slot, TemplateDef } from './reglas.js';
import { ordenarParaSeleccion } from './seleccion.js';
import { nivelNumerico, grupoDePatron } from './evaluacion.js';
import type { GrupoEvaluable } from './evaluacion.js';

export type Prioridad = PrioridadSeries;

// Item de plan con su prioridad del slot. Usado solo dentro del
// generador y de recortarAPresupuesto; no se exporta al tipo público.
export interface ItemPlanConPrioridad {
	entry: EjercicioPlanificado;
	prioridad: Prioridad;
}

// Límite del rango de trabajo del objetivo según la unidad del
// ejercicio. La base sale del estado o de reps_iniciales; lo que entra
// acá siempre sale dentro de [piso, tope].
export function limitarAlRango(
	base: number,
	unidad: 'repeticiones' | 'segundos',
	objetivo: Objetivo,
): number {
	const params = parametrosDeObjetivo(objetivo);
	const piso = unidad === 'segundos' ? params.seg_min : params.reps_min;
	const tope = unidad === 'segundos' ? params.seg_max : params.reps_max;
	return Math.min(tope, Math.max(piso, base));
}

export type EsPorTiempo = (ejercicio_id: string) => boolean;

const esRepsSiempre: EsPorTiempo = () => false;

// Costo de una serie: las repeticiones por un tiempo por repetición,
// o los segundos sostenidos, más el descanso de esa serie.
function costoSerie(
	entry: EjercicioPlanificado,
	segPorRepeticion: number,
	esPorTiempo: EsPorTiempo,
): number {
	const trabajo = esPorTiempo(entry.ejercicio_id)
		? entry.reps_objetivo
		: entry.reps_objetivo * segPorRepeticion;
	return trabajo + entry.descanso_segundos;
}

// Suma un descanso por cada serie, incluida la última: hace que las
// sesiones reales tiendan a entrar holgadas bajo el tiempo elegido.
export function duracionEstimada(
	items: readonly ItemPlanConPrioridad[],
	segPorRepeticion: number,
	calentamientoSeg: number,
	esPorTiempo: EsPorTiempo = esRepsSiempre,
): number {
	let total = calentamientoSeg;
	for (const item of items) {
		total += item.entry.series * costoSerie(item.entry, segPorRepeticion, esPorTiempo);
	}
	return total;
}

// Baja una serie del primer item reducible entre los tiers dados, en
// orden del plan. Solo si series > minSeries.
function reducirUnaSerie(
	items: ItemPlanConPrioridad[],
	tiers: readonly Prioridad[],
	minSeries: number,
): boolean {
	for (const tier of tiers) {
		for (const item of items) {
			if (item.prioridad === tier && item.entry.series > minSeries) {
				item.entry.series -= 1;
				return true;
			}
		}
	}
	return false;
}

// Quita un ejercicio entero de prioridad baja o media, en ese orden.
function quitarUnEjercicio(items: ItemPlanConPrioridad[]): boolean {
	for (const tier of ['baja', 'media'] as const) {
		const idx = items.findIndex((it) => it.prioridad === tier);
		if (idx >= 0) {
			items.splice(idx, 1);
			return true;
		}
	}
	return false;
}

interface PresupuestoRecorte {
	presupuesto_seg: number;
	segPorRepeticion: number;
	calentamientoSeg: number;
	minSeries: number;
	esPorTiempo: EsPorTiempo;
}

function cabeEnPresupuesto(items: ItemPlanConPrioridad[], p: PresupuestoRecorte): boolean {
	return (
		duracionEstimada(items, p.segPorRepeticion, p.calentamientoSeg, p.esPorTiempo) <= p.presupuesto_seg
	);
}

// Reduce series hasta entrar o hasta agotar los tiers. Dice si entró.
function reducirHastaCupo(
	items: ItemPlanConPrioridad[],
	tiers: readonly Prioridad[],
	p: PresupuestoRecorte,
): boolean {
	for (;;) {
		if (!reducirUnaSerie(items, tiers, p.minSeries)) return false;
		if (cabeEnPresupuesto(items, p)) return true;
	}
}

// Quita ejercicios hasta entrar o hasta agotar baja y media. Dice si entró.
function quitarHastaCupo(items: ItemPlanConPrioridad[], p: PresupuestoRecorte): boolean {
	for (;;) {
		if (!quitarUnEjercicio(items)) return false;
		if (items.length === 0) return true;
		if (cabeEnPresupuesto(items, p)) return true;
	}
}

// Recorta el plan hasta entrar en presupuesto, o hasta el piso (solo ALTA
// en MIN_SERIES). En fuerza, las series de prioridad alta no bajan
// mientras quede una serie de prioridad media o baja que recortar, y los
// ejercicios de media o baja salen antes de tocar las series de alta.
// En el resto de objetivos, dos pasadas: baja series por tier; si no
// alcanza, quita ejercicios enteros baja/media (nunca ALTA).
// Piso: devolver as-is.
export function recortarAPresupuesto(
	itemsEntrada: readonly ItemPlanConPrioridad[],
	presupuesto_seg: number,
	segPorRepeticion: number,
	calentamientoSeg: number,
	minSeries: number,
	esPorTiempo: EsPorTiempo = esRepsSiempre,
	objetivo: Objetivo = 'hipertrofia',
): ItemPlanConPrioridad[] {
	const items = itemsEntrada.map((i) => ({ entry: { ...i.entry }, prioridad: i.prioridad }));
	const p: PresupuestoRecorte = { presupuesto_seg, segPorRepeticion, calentamientoSeg, minSeries, esPorTiempo };
	if (cabeEnPresupuesto(items, p)) {
		return items;
	}

	if (objetivo === 'fuerza') {
		if (reducirHastaCupo(items, ['baja', 'media'], p)) return items;
		if (quitarHastaCupo(items, p)) return items;
		if (reducirHastaCupo(items, ['alta'], p)) return items;
		return items;
	}

	const TIERS: readonly Prioridad[] = ['baja', 'media', 'alta'] as const;
	if (reducirHastaCupo(items, TIERS, p)) return items;
	if (quitarHastaCupo(items, p)) return items;
	return items;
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

function calcularRepsPlanificadas(
	estado: EstadoEjercicio | undefined,
	ejercicio: Ejercicio,
	objetivo: Objetivo,
): number {
	const unidad = ejercicio.medido_en === 'segundos' ? 'segundos' : 'repeticiones';
	const base = estado ? estado.reps_objetivo : ejercicio.reps_iniciales;
	const limitado = limitarAlRango(base, unidad, objetivo);
	// Reintroducción post-dolor: si vuelve de un bloqueo, sus N
	// primeras sesiones vuelven a volumen reducido. La reducción se
	// aplica solo al plan de esta sesión (estado.reps_objetivo real
	// no baja), después del límite del rango. Piso 1 para que un plan
	// con reps=1 no quede en cero.
	const restantes = estado?.reintroduccion_sesiones_restantes ?? null;
	const reintroPorcentaje = rules.dolor['RULE-DOLOR-REINTRO-PORCENTAJE'];
	if (restantes !== null && restantes > 0) {
		return Math.max(1, Math.floor((limitado * reintroPorcentaje) / 100));
	}
	return limitado;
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

	let candidatos = pool;
	if (slot.novedad) {
		const frescos = pool.filter((e) => !contexto.idsRecientes.has(e.id));
		if (frescos.length > 0) candidatos = frescos;
	}
	const elegido = ordenarParaSeleccion(candidatos, contexto.estados, contexto.objetivo, catalogo)[0];
	idsElegidos.add(elegido.id);

	const series =
		slot.prioridad_series === 'alta'
			? contexto.params.series_por_ejercicio
			: Math.max(contexto.params.series_por_ejercicio - 1, 2);

	const estado = contexto.estadoPorId.get(elegido.id);
	const reps_objetivo = calcularRepsPlanificadas(estado, elegido, contexto.objetivo);
	const entry: EjercicioPlanificado = {
		ejercicio_id: elegido.id,
		series,
		reps_objetivo,
		rir_objetivo: contexto.params.rir,
		descanso_segundos: contexto.params.descanso_seg,
	};
	return { entry, prioridad: slot.prioridad_series };
}

// `sesionesRecientes` es el historial reciente; el filtro de novedad
// toma las últimas RULE-SEL-HISTORIAL-SESIONES por fecha (lo recorta
// la función, no hace falta pre-cortarlo).
export function generarSesion(
	tipo_sesion: TipoSesion,
	perfil: Perfil,
	catalogo: Ejercicio[],
	estados: EstadoEjercicio[],
	sesionesRecientes: SesionCompletada[],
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
	const presupuesto_seg = perfil.duracion_sesion_min * 60;
	const presupuesto = rules.presupuesto;
	const porId = new Map(catalogo.map((e) => [e.id, e]));
	const esPorTiempo: EsPorTiempo = (id) => porId.get(id)?.medido_en === 'segundos';
	const recortado = recortarAPresupuesto(
		itemsConPrioridad,
		presupuesto_seg,
		presupuesto['RULE-PRESUPUESTO-SEG-POR-REPETICION'],
		presupuesto['RULE-PRESUPUESTO-CALENTAMIENTO-SEG'],
		presupuesto['RULE-PRESUPUESTO-MIN-SERIES'],
		esPorTiempo,
		perfil.objetivo,
	);

	return {
		plan: recortado.map((i) => i.entry),
		patrones_sin_pool: patronesSinPool,
		patrones_fuera_del_plan: patronesFueraDelPlan,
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
}
