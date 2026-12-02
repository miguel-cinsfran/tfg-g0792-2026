// Qué se dice al terminar una serie. La página hace el registro y la
// transición; este módulo cuenta el avance y arma los textos.
import { M } from '$lib/mensajes/ui';
import type { SesionEnCurso } from '$lib/motor/schema';

export interface CuentaDeSeries {
	hechas: number;
	total: number;
}

// Series ya hechas y totales de la sesión tras registrar la serie. Las
// hechas suman los ejercicios previos completos más el índice actual.
export function contarSeriesDeSesion(sesion: SesionEnCurso): CuentaDeSeries {
	const total = sesion.plan.reduce((acc, p) => acc + p.series, 0);
	const hechas =
		sesion.plan.slice(0, sesion.indice_ejercicio).reduce((acc, p) => acc + p.series, 0) +
		sesion.indice_serie;
	return { hechas, total };
}

// Al terminar un ejercicio con otros por delante: nombra el que sigue.
export function textoEjercicioCompletado(
	nombre: string,
	hechas: number,
	total: number,
	siguiente: string,
): string {
	return M.sesion.anuncioEjercicioCompletado(nombre, hechas, total, siguiente);
}

// Al cerrar una serie con descanso por delante: la serie y el descanso.
export function textoSerieConDescanso(
	serieCompletada: number,
	totalSeries: number,
	hechas: number,
	total: number,
	descansoSegundos: number,
): string {
	return M.sesion.anuncioSerieConDescanso(
		serieCompletada,
		totalSeries,
		hechas,
		total,
		descansoSegundos,
	);
}
