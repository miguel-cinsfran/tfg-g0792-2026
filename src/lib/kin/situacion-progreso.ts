// Qué le pasa a Kin en Progreso según el historial, sin tocar el DOM ni el reloj.

import { calcularMejorRacha, calcularRacha } from '$lib/motor/racha';
import type { SesionCompletada } from '$lib/motor/schema';
import { contarProgresoSemana } from '$lib/ui/progreso-semanal';

export type SituacionProgreso =
	| 'sinSesiones'
	| 'conRacha'
	| 'trasDolor'
	| 'retomando'
	| 'rachaPerdida'
	| 'sinRachaAun';

const CATORCE_DIAS_MS = 14 * 24 * 60 * 60 * 1000;

export function situacionProgreso(
	historial: readonly SesionCompletada[],
	diasSemana: number,
	ahora: number,
): SituacionProgreso {
	if (historial.length === 0) return 'sinSesiones';
	if (calcularRacha([...historial], diasSemana, ahora) >= 1) return 'conRacha';
	if (historial[0]?.cancelada_por_dolor === true && ahora - historial[0].fecha <= CATORCE_DIAS_MS) {
		return 'trasDolor';
	}
	if (calcularMejorRacha([...historial], diasSemana, ahora) >= 1) {
		const { hechas } = contarProgresoSemana([...historial], diasSemana, ahora);
		return hechas >= 1 ? 'retomando' : 'rachaPerdida';
	}
	return 'sinRachaAun';
}
