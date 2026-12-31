// Chequeo semanal de esfuerzo: la pregunta sale en la primera sesión de
// la semana calendario, en la última serie de cada ejercicio. Una lectura
// por ejercicio por semana alcanza para los algoritmos de progresión
// (el motor del MVP solo registra el dato).

import type { SesionCompletada } from './schema.js';
import { inicioSemana } from './racha.js';

// Las canceladas por dolor no cuentan: si la de chequeo se cortó por
// dolor, la siguiente de la semana vuelve a preguntar.
function hayOtraDeLaSemana(sesiones: SesionCompletada[], semana: number): boolean {
	return sesiones.some((s) => !s.cancelada_por_dolor && inicioSemana(s.fecha) === semana);
}

// Sin sesiones previas no-canceladas, no es chequeo (caso del primer
// arranque post-onboarding): la regla aplica desde la segunda sesión real.
export function esSesionDeChequeo(sesiones: SesionCompletada[], ahora: number): boolean {
	if (!sesiones.some((s) => !s.cancelada_por_dolor)) return false;
	return !hayOtraDeLaSemana(sesiones, inicioSemana(ahora));
}

// Sesión de chequeo histórica: primera no cancelada de su semana,
// evaluada contra el historial previo (no se incluye a sí misma).
export function esPrimeraDeLaSemana(
	sesion: SesionCompletada,
	previas: SesionCompletada[],
): boolean {
	if (sesion.cancelada_por_dolor) return false;
	return !hayOtraDeLaSemana(previas, inicioSemana(sesion.fecha));
}
