// Orden determinista de los candidatos a sustituto por dolor: fecha de
// último uso (sin estado o con fecha null cuenta como más antiguo) y
// desempate por id.

import type { Ejercicio, EstadoEjercicio } from './schema.js';

type FechasPorId = Map<string, number | null>;

function fechasDe(estados: readonly EstadoEjercicio[]): FechasPorId {
	return new Map(estados.map((e) => [e.ejercicio_id, e.fecha_ultimo_uso]));
}

// Los estados llegan aparte porque fecha_ultimo_uso vive en EstadoEjercicio,
// no en Ejercicio (catálogo inmutable). Sin entrada -> nunca usado.
export function ordenarParaSeleccion(
	candidatos: Ejercicio[],
	estados: EstadoEjercicio[],
): Ejercicio[] {
	const fechas = fechasDe(estados);
	return [...candidatos].sort((a, b) => {
		const fechaA = fechas.get(a.id) ?? null;
		const fechaB = fechas.get(b.id) ?? null;
		if (fechaA !== fechaB) {
			return fechaA === null ? -1 : fechaB === null ? 1 : fechaA - fechaB;
		}
		return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
	});
}
