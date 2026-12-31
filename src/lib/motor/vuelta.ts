// Vuelta tras una pausa larga: qué porcentaje toca según el calendario
// local y cómo se aplica sobre un plan ya armado.

import type { EjercicioPlanificado, SesionCompletada, VueltaAplicada } from './schema.js';
import { inicioDia } from './racha.js';
import { rules } from './reglas.js';

export interface VueltaTrasPausa {
	porcentaje: number;
	dias: number;
	semana: 1 | 2;
	ultimaAntes: number;
}

function diasCalendario(antes: number, despues: number): number {
	const a = new Date(inicioDia(antes));
	const b = new Date(inicioDia(despues));
	return Math.round(
		(Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) -
			Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86_400_000,
	);
}

export function vueltaTrasPausa(
	historial: readonly SesionCompletada[],
	ahora: number,
): VueltaTrasPausa | null {
	const completadas = historial
		.filter((s) => !s.cancelada_por_dolor)
		.sort((a, b) => a.fecha - b.fecha);
	if (completadas.length === 0) return null;

	const pausaDias = rules.vuelta['RULE-VUELTA-PAUSA-DIAS'];
	const semana1 = rules.vuelta['RULE-VUELTA-PORCENTAJE-SEMANA-1'];
	const semana2 = rules.vuelta['RULE-VUELTA-PORCENTAJE-SEMANA-2'];

	const ultima = completadas[completadas.length - 1];
	const desdeUltima = diasCalendario(ultima.fecha, ahora);
	if (desdeUltima >= pausaDias) {
		return { porcentaje: semana1, dias: desdeUltima, semana: 1, ultimaAntes: ultima.fecha };
	}

	for (let i = completadas.length - 2; i >= 0; i--) {
		const antes = completadas[i];
		const despues = completadas[i + 1];
		const separacion = diasCalendario(antes.fecha, despues.fecha);
		if (separacion < pausaDias) continue;
		const desdeVuelta = diasCalendario(despues.fecha, ahora);
		if (desdeVuelta < 7) {
			return { porcentaje: semana1, dias: separacion, semana: 1, ultimaAntes: antes.fecha };
		}
		if (desdeVuelta < 14) {
			return { porcentaje: semana2, dias: separacion, semana: 2, ultimaAntes: antes.fecha };
		}
		return null;
	}
	return null;
}

export function aplicarVuelta(
	plan: readonly EjercicioPlanificado[],
	porcentaje: number,
): { plan: EjercicioPlanificado[]; cantidades: VueltaAplicada['cantidades'] } {
	const cantidades: VueltaAplicada['cantidades'] = {};
	const reducido = plan.map((entry) => {
		const completa = entry.reps_objetivo;
		cantidades[entry.ejercicio_id] = completa;
		const motivos = entry.motivos ?? [];
		if (motivos.includes('R-CAN-05')) return { ...entry };
		return {
			...entry,
			reps_objetivo: Math.max(1, Math.floor((completa * porcentaje) / 100)),
			motivos: [...motivos, 'R-CAN-08' as const],
		};
	});
	return { plan: reducido, cantidades };
}
