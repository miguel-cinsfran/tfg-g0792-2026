// Agrupación del historial por semana natural (lunes a domingo local).
// Pura: no toca Dexie, DOM ni red. Una semana pasada se mide con los
// días del plan de hoy, igual que la racha.

import { inicioDia, inicioSemana } from '$lib/motor/racha';
import type { SesionCompletada } from '$lib/motor/schema';

export type FilaHistorial = SesionCompletada & { conHora: boolean };

export type SemanaHistorial = {
	inicio: number;
	dias: number;
	completa: boolean;
	sesiones: FilaHistorial[];
};

export function semanasDelHistorial(
	sesiones: SesionCompletada[],
	dias_semana: number,
): SemanaHistorial[] {
	const porSemana = new Map<number, SesionCompletada[]>();
	for (const sesion of sesiones) {
		const inicio = inicioSemana(sesion.fecha);
		const lista = porSemana.get(inicio);
		if (lista) lista.push(sesion);
		else porSemana.set(inicio, [sesion]);
	}

	return [...porSemana.keys()]
		.sort((a, b) => b - a)
		.map((inicio) => {
			const filas = porSemana.get(inicio)!;
			const dias = new Set<number>();
			const totalPorDia = new Map<number, number>();
			for (const sesion of filas) {
				const dia = inicioDia(sesion.fecha);
				totalPorDia.set(dia, (totalPorDia.get(dia) ?? 0) + 1);
				if (!sesion.cancelada_por_dolor) dias.add(dia);
			}
			return {
				inicio,
				dias: dias.size,
				completa: dias.size >= dias_semana,
				sesiones: filas.map((sesion) => ({
					...sesion,
					conHora: (totalPorDia.get(inicioDia(sesion.fecha)) ?? 0) > 1,
				})),
			};
		});
}
