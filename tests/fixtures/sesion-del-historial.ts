// Una sesión del historial con las tres formas de serie que muestra el
// detalle: repeticiones, segundos con una serie sin completar y un
// ejercicio retirado del catálogo con zonas de dolor.

import type { EjercicioEjecutado, SesionCompletada, Zona } from '$lib/motor/schema';
import { sesionBase } from './sesion-base';

export const FECHA_SESION_HISTORIAL = new Date(2025, 11, 18, 12).getTime();

function ejecutado(
	ejercicio_id: string,
	series_planificadas: number,
	series_completadas: number,
	reps_reales: number[],
	zonas_dolor_reportadas: Zona[] = [],
): EjercicioEjecutado {
	return {
		ejercicio_id,
		series_planificadas,
		series_completadas,
		reps_planificadas: reps_reales[0] ?? 0,
		reps_reales,
		rir_declarado: reps_reales.map(() => null),
		zonas_dolor_reportadas,
	};
}

export function sesionDelHistorial(overrides: Partial<SesionCompletada> = {}): SesionCompletada {
	return sesionBase({
		id: 'sesion-historial-001',
		fecha: FECHA_SESION_HISTORIAL,
		tipo: 'LOWER',
		duracion_minutos: 24,
		ejercicios: [
			ejecutado('ej-001-push-h-flexion-pared', 3, 3, [12, 12, 12]),
			ejecutado('ej-070-core-plancha', 3, 2, [30, 30]),
			ejecutado('ej-999-ejercicio-retirado', 2, 2, [8, 8], ['rodillas', 'tobillos']),
		],
		...overrides,
	});
}
