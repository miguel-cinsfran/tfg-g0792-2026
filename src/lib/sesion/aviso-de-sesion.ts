// Canal único de los avisos que cambian de fase en la sesión. Se piden al
// sistema para que corten la lectura en curso, con la demora que deja al
// foco decir primero dónde está. Con turno 'espera' el aviso va a la región
// viva, para oírse detrás del título sin cortarlo.

import { anunciarYa } from '$lib/a11y/anunciar-ya';
import { anunciarPolite } from '$lib/a11y/live-region';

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
	const decir = opciones.turno === 'espera' ? anunciarPolite : anunciarYa;
	if (demora <= 0) {
		decir(texto);
		return;
	}
	pendiente = setTimeout(() => {
		pendiente = null;
		decir(texto);
	}, demora);
}
