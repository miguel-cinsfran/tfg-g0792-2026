// Selección determinista: ordena por preferencia de variante del
// objetivo, luego ascendente por fecha_ultimo_uso (sin estado o con
// fecha null cuenta como más antiguo), desempate por id.
// Toda elección del motor pasa por acá, y el mismo comparador dice qué
// regla decidió el orden entre dos candidatos.

import type { Ejercicio, EstadoEjercicio, IdRegla, Objetivo } from './schema.js';

// Dificultad de un ejercicio: su posición en la cadena (cuántas
// regresiones hay hasta el primero). El primero vale 0. Un ciclo o
// una referencia colgada corta el conteo donde está.
function dificultad(ejercicio: Ejercicio, porId: Map<string, Ejercicio>): number {
	let pasos = 0;
	let actual: Ejercicio | undefined = ejercicio;
	const vistos = new Set<string>([ejercicio.id]);
	for (;;) {
		const anteriorId = actual?.regresion_id ?? null;
		if (anteriorId === null) return pasos;
		const anterior = porId.get(anteriorId);
		if (!anterior || vistos.has(anteriorId)) return pasos;
		vistos.add(anteriorId);
		pasos += 1;
		actual = anterior;
	}
}

type FechasPorId = Map<string, number | null>;
type DificultadesPorId = Map<string, number>;

function contextoCandidatos(
	candidatos: Ejercicio[],
	estados: EstadoEjercicio[],
	catalogo: Ejercicio[],
): { fechas: FechasPorId; dificultades: DificultadesPorId } {
	const fechas: FechasPorId = new Map(estados.map((e) => [e.ejercicio_id, e.fecha_ultimo_uso]));
	const porId = new Map(catalogo.map((e) => [e.id, e]));
	const dificultades: DificultadesPorId = new Map(
		candidatos.map((e) => [e.id, dificultad(e, porId)]),
	);
	return { fechas, dificultades };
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
	dificultades: DificultadesPorId,
	objetivo: Objetivo,
): ComparacionCandidatos {
	if (objetivo === 'fuerza' || objetivo === 'resistencia') {
		const dificultadA = dificultades.get(a.id) ?? 0;
		const dificultadB = dificultades.get(b.id) ?? 0;
		if (dificultadA !== dificultadB) {
			return {
				orden: objetivo === 'fuerza' ? dificultadB - dificultadA : dificultadA - dificultadB,
				regla: objetivo === 'fuerza' ? 'R-SEL-03' : 'R-SEL-04',
			};
		}
	}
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
// La preferencia de variante solo ordena lo ya permitido: fuerza prefiere
// la variante más exigente, resistencia la más accesible, hipertrofia
// mantiene el orden de uso. Sin catálogo no hay cadena que medir y el
// orden es el de uso, como antes.
export function ordenarParaSeleccion(
	candidatos: Ejercicio[],
	estados: EstadoEjercicio[],
	objetivo: Objetivo = 'hipertrofia',
	catalogo: Ejercicio[] = [],
): Ejercicio[] {
	const { fechas, dificultades } = contextoCandidatos(candidatos, estados, catalogo);
	return [...candidatos].sort(
		(a, b) => compararCandidatos(a, b, fechas, dificultades, objetivo).orden,
	);
}

// Criterio que hizo ganar al primero de la lista ordenada sobre el
// segundo. Usa el mismo comparador, sin reescribir otro.
export function criterioDecisivo(
	candidatos: Ejercicio[],
	estados: EstadoEjercicio[],
	objetivo: Objetivo,
	catalogo: Ejercicio[],
): IdRegla | null {
	const { fechas, dificultades } = contextoCandidatos(candidatos, estados, catalogo);
	const ordenados = [...candidatos].sort(
		(a, b) => compararCandidatos(a, b, fechas, dificultades, objetivo).orden,
	);
	if (ordenados.length < 2) return null;
	return compararCandidatos(
		ordenados[0], ordenados[1], fechas, dificultades, objetivo,
	).regla;
}
