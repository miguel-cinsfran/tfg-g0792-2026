// De qué habla Kin en Inicio. Puro: recibe la hora y los datos, sin leer
// Dexie, el DOM ni el reloj por su cuenta.

import { SALUDOS_KIN } from '$lib/mensajes/saludos-kin';
import { inicioDia } from '$lib/motor/racha';
import type { SesionCompletada } from '$lib/motor/schema';
import { contarProgresoSemana } from '$lib/ui/progreso-semanal';
import { DIA_MS } from '$lib/motor/dias';

export type SituacionKin =
	| 'aMedias'
	| 'trasDolor'
	| 'primera'
	| 'completoHoy'
	| 'entrenoHoy'
	| 'semanaCompleta'
	| 'volvio'
	| 'faltaUna'
	| 'semanaNueva'
	| 'normal';

const SIETE_DIAS_MS = 7 * DIA_MS;

/** Entrenó hoy: una sesión completada del día local de `ahora`. */
export function entrenoHoy(historial: readonly SesionCompletada[], ahora: number): boolean {
	const hoy = inicioDia(ahora);
	return historial.some(
		(s) => !s.cancelada_por_dolor && inicioDia(s.fecha) === hoy,
	);
}

export function situacionDeKin({
	aMedias,
	historial,
	diasSemana,
	ahora,
}: {
	aMedias: boolean;
	historial: SesionCompletada[];
	diasSemana: number;
	ahora: number;
}): SituacionKin {
	if (aMedias) return 'aMedias';
	if (historial[0]?.cancelada_por_dolor === true) return 'trasDolor';

	const completadas = historial.filter((s) => !s.cancelada_por_dolor);
	if (completadas.length === 0) return 'primera';

	const { hechas, meta } = contarProgresoSemana(historial, diasSemana, ahora);
	const hoy = entrenoHoy(historial, ahora);
	if (hoy && hechas >= meta) return 'completoHoy';
	if (hoy) return 'entrenoHoy';
	if (hechas >= meta) return 'semanaCompleta';
	if (ahora - completadas[0]!.fecha > SIETE_DIAS_MS) return 'volvio';
	if (hechas > 0 && hechas === meta - 1) return 'faltaUna';
	if (hechas === 0) return 'semanaNueva';
	return 'normal';
}

export function fraseDeKin(
	situacion: SituacionKin,
	{ racha, ahora }: { racha: number; ahora: number },
): string {
	const frases = situacion === 'faltaUna' && racha === 0
		? SALUDOS_KIN.faltaUna.slice(0, 1)
		: SALUDOS_KIN[situacion];
	return frases[new Date(ahora).getDate() % frases.length]!;
}
