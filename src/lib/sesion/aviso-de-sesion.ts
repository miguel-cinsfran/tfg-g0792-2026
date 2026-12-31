// Canal único de los avisos que cambian de fase en la sesión. Se piden al
// sistema para que corten la lectura en curso, con la demora que deja al
// foco decir primero dónde está. Con turno 'espera' el sistema espera a que
// el lector termine el título, sin cortarlo.

import { anunciarEnTurno, anunciarYa } from '$lib/a11y/anunciar-ya';

// Los que esperan al lector sueltan la palabra al segundo; los que cortan
// dejan mil quinientos para que el foco diga primero dónde está.
export const DEMORA_EN_TURNO = 1000;
export const DEMORA_TRAS_FOCO = 1500;

type OpcionesAviso = { demora?: number; turno?: 'espera' };

let pendiente: ReturnType<typeof setTimeout> | null = null;

export function limpiarAvisoSesion(): void {
	if (pendiente !== null) clearTimeout(pendiente);
	pendiente = null;
}

export function avisarSesion(texto: string, opciones: OpcionesAviso = {}): void {
	if (pendiente !== null) clearTimeout(pendiente);
	pendiente = null;
	const demora = opciones.demora ?? 0;
	const decir = opciones.turno === 'espera' ? anunciarEnTurno : anunciarYa;
	if (demora <= 0) {
		decir(texto);
		return;
	}
	pendiente = setTimeout(() => {
		pendiente = null;
		decir(texto);
	}, demora);
}
