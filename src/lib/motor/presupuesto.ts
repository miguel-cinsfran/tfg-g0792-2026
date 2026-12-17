// Recorte por tiempo del plan. Lo consume el generador, que reexporta
// estas funciones para no cambiar los importes existentes.

import type { EjercicioPlanificado } from './schema.js';
import type { PrioridadSeries } from './reglas.js';
import type { Objetivo, Patron } from './schema.js';

export type Prioridad = PrioridadSeries;

// Item de plan con su prioridad del slot. Usado solo dentro del
// generador y de este módulo; no se exporta al tipo público.
export interface ItemPlanConPrioridad {
	entry: EjercicioPlanificado;
	prioridad: Prioridad;
	patron?: Patron;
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
		duracionEstimada(items, p.segPorRepeticion, p.calentamientoSeg, p.esPorTiempo) <=
		p.presupuesto_seg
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

// Reduce series hasta entrar en presupuesto, o hasta el piso (solo ALTA
// en MIN_SERIES). En fuerza, las series de prioridad alta no bajan
// mientras quede una serie de prioridad media o baja que recortar, y los
// ejercicios de media o baja salen antes de tocar las series de alta.
// En el resto de objetivos, dos pasadas: baja series por tier; si no
// alcanza, quita ejercicios enteros baja/media (nunca ALTA). Piso: as-is.
export function recortarAPresupuesto(
	itemsEntrada: readonly ItemPlanConPrioridad[],
	presupuesto_seg: number,
	segPorRepeticion: number,
	calentamientoSeg: number,
	minSeries: number,
	esPorTiempo: EsPorTiempo = esRepsSiempre,
	objetivo: Objetivo = 'hipertrofia',
): ItemPlanConPrioridad[] {
	const items = itemsEntrada.map((i) => ({ ...i, entry: { ...i.entry } }));
	const p: PresupuestoRecorte = {
		presupuesto_seg, segPorRepeticion, calentamientoSeg, minSeries, esPorTiempo,
	};
	if (cabeEnPresupuesto(items, p)) return items;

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
