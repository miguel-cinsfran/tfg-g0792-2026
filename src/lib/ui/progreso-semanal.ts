// Progreso de la semana en curso. Pura: no toca Dexie, DOM ni red.
// Cuenta días DISTINTOS con sesión (no cancelada por dolor), misma
// semántica que la racha. Devuelve `meta` para que la UI muestre "X de N"
// sin recalcular.

import { inicioSemana, inicioDia } from '$lib/motor/racha';
import type { SesionCompletada } from '$lib/motor/schema';

export interface ProgresoSemanal {
	hechas: number;
	meta: number;
}

export type EstadoSemana = 'completa' | 'en-curso' | 'perdida';

export type EstadoDeLaSemana = ProgresoSemanal & {
	faltan: number;
	estado: EstadoSemana;
	diaRepetido: boolean;
};

/** Días que quedan de hoy al domingo, sin hoy si ya se entrenó. */
export function diasRestantes(ahora: number, entrenoHoy: boolean): number {
	const diaDeLaSemana = (new Date(ahora).getDay() + 6) % 7;
	return 7 - diaDeLaSemana - (entrenoHoy ? 1 : 0);
}

/** Cuenta días distintos con sesión (no cancelada por dolor) en la semana de `ahora`. */
export function contarProgresoSemana(
	sesiones: SesionCompletada[],
	dias_semana: number,
	ahora: number,
): ProgresoSemanal {
	const { hechas, meta } = estadoDeLaSemana(sesiones, dias_semana, ahora);
	return { hechas, meta };
}

/** Estado completo de la semana en curso: días hechos, falta y si hay día repetido. */
export function estadoDeLaSemana(
	sesiones: SesionCompletada[],
	dias_semana: number,
	ahora: number,
): EstadoDeLaSemana {
	const semanaActual = inicioSemana(ahora);
	const hoy = inicioDia(ahora);
	const dias = new Set<number>();
	const filasPorDia = new Map<number, number>();
	let entrenoHoy = false;
	let diaRepetido = false;

	for (const sesion of sesiones) {
		if (inicioSemana(sesion.fecha) !== semanaActual) continue;
		const dia = inicioDia(sesion.fecha);
		if (sesion.cancelada_por_dolor) continue;
		filasPorDia.set(dia, (filasPorDia.get(dia) ?? 0) + 1);
		dias.add(dia);
		if (dia === hoy) entrenoHoy = true;
	}

	for (const filas of filasPorDia.values()) {
		if (filas > 1) diaRepetido = true;
	}

	const hechas = dias.size;
	const faltan = Math.max(0, dias_semana - hechas);
	const estado: EstadoSemana = faltan === 0
		? 'completa'
		: faltan > diasRestantes(ahora, entrenoHoy) ? 'perdida' : 'en-curso';
	return { hechas, meta: dias_semana, faltan, estado, diaRepetido };
}
