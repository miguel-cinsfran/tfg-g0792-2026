// Trazos de las chispas de los estallidos. Recibe centros y radios en el
// mismo espacio del dibujo; no mide relojes ni toca el DOM.

import type { Punto } from './figuras';

export const CHISPAS = 12;

export function corona(
	centro: Punto, inicio: number, fin: number, cantidad: number, giro: number,
): string {
	let trazo = '';
	for (let i = 0; i < cantidad; i += 1) {
		const angulo = (i * 2 * Math.PI) / cantidad + giro;
		const cos = Math.cos(angulo);
		const sin = Math.sin(angulo);
		const cerca = [centro[0] + inicio * cos, centro[1] + inicio * sin];
		const lejos = [centro[0] + fin * cos, centro[1] + fin * sin];
		trazo += `M${cerca[0].toFixed(1)} ${cerca[1].toFixed(1)}L${lejos[0].toFixed(1)} ${lejos[1].toFixed(1)}`;
	}
	return trazo;
}
