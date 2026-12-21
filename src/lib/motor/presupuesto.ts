// Recorte por tiempo del plan. Lo consume el generador, que reexporta
// estas funciones para no cambiar los importes existentes.

import type { EjercicioPlanificado, Nivel, Objetivo, Patron, Perfil } from './schema.js';
import { rules } from './reglas.js';
import type { PrioridadSeries } from './reglas.js';
import { grupoDePatron } from './evaluacion.js';
import type { GrupoEvaluable } from './evaluacion.js';

export type Prioridad = PrioridadSeries;

// Item de plan con su prioridad del slot. Usado solo dentro del
// generador y de este módulo; no se exporta al tipo público.
export interface ItemPlanConPrioridad {
	entry: EjercicioPlanificado;
	prioridad: Prioridad;
	patron?: Patron;
	opcional?: boolean;
}

export type EsPorTiempo = (ejercicio_id: string) => boolean;

const esRepsSiempre: EsPorTiempo = () => false;

// Suma un descanso del objetivo por vuelta de cada bloque, salvo después de
// la última vuelta del último bloque: la sesión termina ahí. Dentro de una
// vuelta, cada ejercicio que entra suma su trabajo y se cuenta una
// transición entre ejercicios. Sin bloque, cada ejercicio es su propio
// bloque y la cuenta es la de siempre.
export function duracionEstimada(
	items: readonly ItemPlanConPrioridad[],
	segPorRepeticion: number,
	calentamientoSeg: number,
	esPorTiempo: EsPorTiempo = esRepsSiempre,
	transicionSeg = 0,
): number {
	const porBloque = new Map<number, ItemPlanConPrioridad[]>();
	items.forEach((item, indice) => {
		const bloque = item.entry.bloque ?? indice;
		porBloque.set(bloque, [...(porBloque.get(bloque) ?? []), item]);
	});

	let total = calentamientoSeg;
	const bloques = [...porBloque.values()];
	bloques.forEach((miembros, indiceBloque) => {
		const maximo = Math.max(...miembros.map((item) => item.entry.series));
		for (let vuelta = 0; vuelta < maximo; vuelta++) {
			const activos = miembros.filter((item) => vuelta < item.entry.series);
			for (const item of activos) {
				const trabajo = esPorTiempo(item.entry.ejercicio_id)
					? item.entry.reps_objetivo
					: item.entry.reps_objetivo * segPorRepeticion;
				total += trabajo;
			}
			total += Math.max(0, activos.length - 1) * transicionSeg;
			const ultimaVuelta = indiceBloque === bloques.length - 1 && vuelta === maximo - 1;
			if (!ultimaVuelta) total += activos[0]?.entry.descanso_segundos ?? 0;
		}
	});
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
	transicionSeg: number;
}

function cabeEnPresupuesto(items: ItemPlanConPrioridad[], p: PresupuestoRecorte): boolean {
	return (
		duracionEstimada(items, p.segPorRepeticion, p.calentamientoSeg, p.esPorTiempo, p.transicionSeg) <=
		p.presupuesto_seg
	);
}

// Suma una serie por ejercicio cuando sobra tiempo y el grupo del patrón
// tiene experiencia. Respeta el orden de prioridad del slot y comprueba
// cada serie con la misma estimación del recorte, parejas incluidas.
export function sumarSeriesConExperiencia(
	itemsEntrada: readonly ItemPlanConPrioridad[],
	perfil: Perfil,
	presupuesto_seg: number,
	segPorRepeticion: number,
	calentamientoSeg: number,
	esPorTiempo: EsPorTiempo,
	transicionSeg: number,
): ItemPlanConPrioridad[] {
	const items = itemsEntrada.map((i) => ({ ...i, entry: { ...i.entry } }));
	const maxSeries = rules.presupuesto['RULE-PRESUPUESTO-MAX-SERIES-CON-EXPERIENCIA'];
	const p: PresupuestoRecorte = {
		presupuesto_seg,
		segPorRepeticion,
		calentamientoSeg,
		minSeries: rules.presupuesto['RULE-PRESUPUESTO-MIN-SERIES'],
		esPorTiempo,
		transicionSeg,
	};
	const evaluacion: Partial<Record<GrupoEvaluable, Nivel>> = perfil.evaluacion_por_patron;
	const nivelDe = (item: ItemPlanConPrioridad): Nivel => {
		const grupo = item.patron === undefined ? undefined : grupoDePatron(item.patron);
		return (grupo === undefined ? undefined : evaluacion[grupo]) ?? perfil.nivel_experiencia;
	};
	for (const prioridad of ['alta', 'media', 'baja'] as const) {
		for (const item of items) {
			if (item.prioridad !== prioridad) continue;
			while (nivelDe(item) !== 'principiante' && item.entry.series < maxSeries) {
				item.entry.series += 1;
				if (cabeEnPresupuesto(items, p)) continue;
				item.entry.series -= 1;
				break;
			}
		}
	}
	return items;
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

// Quita primero los lugares opcionales, del último al primero. Si todavía
// no entra, reduce series hasta entrar en presupuesto, o hasta el piso
// (solo ALTA en MIN_SERIES). En fuerza, las series de prioridad alta no bajan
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
	transicionSeg = 0,
): ItemPlanConPrioridad[] {
	const items = itemsEntrada.map((i) => ({ ...i, entry: { ...i.entry } }));
	const p: PresupuestoRecorte = {
		presupuesto_seg, segPorRepeticion, calentamientoSeg, minSeries, esPorTiempo, transicionSeg,
	};
	if (cabeEnPresupuesto(items, p)) return items;

	for (let indice = items.length - 1; indice >= 0; indice--) {
		if (!items[indice].opcional) continue;
		items.splice(indice, 1);
		if (cabeEnPresupuesto(items, p)) return items;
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
