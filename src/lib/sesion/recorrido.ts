// Avance de la sesión: una serie por barra, agrupada por ejercicio del plan.
// Lo hecho sale de ejecutados, nunca del índice en curso, para no dar por
// hecha una serie que se omitió.

import type { SesionEnCurso } from '$lib/motor/schema';

export type EstadoSerie = 'hecha' | 'actual' | 'falta';

export function recorrido(sesion: SesionEnCurso, haciendoSerie: boolean): EstadoSerie[][] {
	return sesion.plan.map((slot, indiceEjercicio) => {
		const ejecutado = sesion.ejecutados.find((e) => e.ejercicio_id === slot.ejercicio_id);
		const hechas = Math.min(ejecutado?.series_completadas ?? 0, slot.series);
		return Array.from({ length: slot.series }, (_, indiceSerie): EstadoSerie => {
			if (indiceSerie < hechas) return 'hecha';
			if (
				haciendoSerie &&
				indiceEjercicio === sesion.indice_ejercicio &&
				indiceSerie === hechas
			) {
				return 'actual';
			}
			return 'falta';
		});
	});
}
