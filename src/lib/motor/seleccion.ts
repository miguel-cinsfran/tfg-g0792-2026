// Selección determinista de los sustitutos por dolor: ordena por
// fecha_ultimo_uso (sin estado o con fecha null cuenta como más antiguo)
// y desempata por id. El objetivo ya no elige variante: la variante de
// cada cadena la fija el perfil (R-SEL-08 y R-SEL-09).

import type { Ejercicio, EstadoEjercicio, IdRegla, Objetivo } from './schema.js';

type FechasPorId = Map<string, number | null>;

const SIN_DIFICULTADES = new Map<string, number>();

function fechasDe(estados: readonly EstadoEjercicio[]): FechasPorId {
	return new Map(estados.map((e) => [e.ejercicio_id, e.fecha_ultimo_uso]));
}

export interface ComparacionCandidatos {
	orden: number;
	regla: IdRegla | null;
}

// Devuelve el orden y la primera regla que distingue a los dos. Así el
// motivo del elegido no se deduce mirando el resultado desde afuera.
export function compararCandidatos(
	a: Ejercicio,
	b: Ejercicio,
	fechas: FechasPorId,
	_dificultades: Map<string, number>,
	_objetivo: Objetivo,
): ComparacionCandidatos {
	const fechaA = fechas.get(a.id) ?? null;
	const fechaB = fechas.get(b.id) ?? null;
	if (fechaA !== fechaB) {
		const orden = fechaA === null ? -1 : fechaB === null ? 1 : fechaA - fechaB;
		return { orden, regla: 'R-SEL-05' };
	}
	return {
		orden: a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
		regla: a.id === b.id ? null : 'R-SEL-06',
	};
}

// Los estados llegan aparte porque fecha_ultimo_uso vive en EstadoEjercicio,
// no en Ejercicio (catálogo inmutable). Sin entrada -> nunca usado.
export function ordenarParaSeleccion(
	candidatos: Ejercicio[],
	estados: EstadoEjercicio[],
	_objetivo: Objetivo = 'hipertrofia',
	_catalogo: Ejercicio[] = [],
): Ejercicio[] {
	const fechas = fechasDe(estados);
	return [...candidatos].sort((a, b) => compararCandidatos(a, b, fechas, SIN_DIFICULTADES, 'hipertrofia').orden);
}

// Criterio que hizo ganar al primero de la lista ordenada sobre el
// segundo. Usa el mismo comparador, sin reescribir otro.
export function criterioDecisivo(
	candidatos: Ejercicio[],
	estados: EstadoEjercicio[],
	objetivo: Objetivo,
	_catalogo: Ejercicio[],
): IdRegla | null {
	const fechas = fechasDe(estados);
	const ordenados = [...candidatos].sort(
		(a, b) => compararCandidatos(a, b, fechas, SIN_DIFICULTADES, objetivo).orden,
	);
	if (ordenados.length < 2) return null;
	return compararCandidatos(
		ordenados[0], ordenados[1], fechas, SIN_DIFICULTADES, objetivo,
	).regla;
}
