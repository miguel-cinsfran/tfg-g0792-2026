// Selección determinista: ordena por preferencia de variante del
// objetivo, luego ascendente por fecha_ultimo_uso (sin estado o con
// fecha null cuenta como más antiguo), desempate por id.
// Toda elección del motor pasa por acá.

import type { Ejercicio, EstadoEjercicio, Objetivo } from './schema.js';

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
	const fechaPorId = new Map(estados.map((e) => [e.ejercicio_id, e.fecha_ultimo_uso]));
	const porId = new Map(catalogo.map((e) => [e.id, e]));
	const dificultadPorId = new Map(candidatos.map((e) => [e.id, dificultad(e, porId)]));
	return [...candidatos].sort((a, b) => {
		if (objetivo === 'fuerza' || objetivo === 'resistencia') {
			const dificultadA = dificultadPorId.get(a.id) ?? 0;
			const dificultadB = dificultadPorId.get(b.id) ?? 0;
			if (dificultadA !== dificultadB) {
				return objetivo === 'fuerza' ? dificultadB - dificultadA : dificultadA - dificultadB;
			}
		}
		const fechaA = fechaPorId.get(a.id) ?? null;
		const fechaB = fechaPorId.get(b.id) ?? null;
		if (fechaA !== fechaB) {
			if (fechaA === null) return -1;
			if (fechaB === null) return 1;
			return fechaA - fechaB;
		}
		return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
	});
}
