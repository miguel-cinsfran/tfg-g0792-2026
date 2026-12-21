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

/** Cuenta días distintos con sesión (no cancelada por dolor) en la semana de `ahora`. */
export function contarProgresoSemana(
	sesiones: SesionCompletada[],
	dias_semana: number,
	ahora: number,
): ProgresoSemanal {
	const semanaActual = inicioSemana(ahora);
	const dias = new Set<number>();
	for (const sesion of sesiones) {
		if (sesion.cancelada_por_dolor) continue;
		if (inicioSemana(sesion.fecha) !== semanaActual) continue;
		dias.add(inicioDia(sesion.fecha));
	}
	return { hechas: dias.size, meta: dias_semana };
}
