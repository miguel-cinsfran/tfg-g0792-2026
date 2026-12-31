// Geometría del bastón y de la hoja de braille de Kin, sin DOM.

import type { Punto } from './figuras';

export const LARGO_BASTON = 60;
export const DETRAS_MANO = 7;
const DESPEGUE_PISO = 2;
export const RADIO_PUNTA = 1.9;
export const BASE_HOJA: Punto = [60.5, 52.5];
export const MANO_HOJA: Punto = [61.83, 52.78];
export const DIRECCION_DEDO: Punto = [1, -0.35];
export const LARGO_DEDO = 5.6;
export const COL_BRAILLE = 5.7;
export const FIL_BRAILLE = 8.3;
export const RADIO_PUNTO = 0.85;
export const CELDAS_BRAILLE = [
	[1, 3], [2, 4], [1, 3, 4, 5], [1, 2, 3], [1, 5], [1, 2, 4],
] as const;

const HOJA_EX: Punto = [0.98, -0.2];
const HOJA_EY: Punto = [0.24, -0.97];

const radianes = (grados: number): number => (grados * Math.PI) / 180;

export function direccionBaston(angulo: number): Punto {
	return [Math.cos(radianes(angulo)), Math.sin(radianes(angulo))];
}

export function bastonDe(mano: Punto, angulo: number, piso = Infinity): [Punto, Punto] {
	const u = direccionBaston(angulo);
	const entero = LARGO_BASTON - DETRAS_MANO;
	const punta: Punto = [mano[0] + entero * u[0], Math.min(mano[1] + entero * u[1], piso - DESPEGUE_PISO)];
	const dx = punta[0] - mano[0], dy = punta[1] - mano[1];
	const largo = LARGO_BASTON / (Math.hypot(dx, dy) || 1);
	return [[punta[0] - dx * largo, punta[1] - dy * largo], punta];
}

export function bastonAcostado(piso: number, lugar: 'detras' | 'delante'): [Punto, Punto] {
	const y = piso - DESPEGUE_PISO;
	return lugar === 'detras' ? [[77.5, y], [17.5, y]] : [[36, y], [96, y]];
}

export function unionesBaston([a, b]: [Punto, Punto]): [Punto, Punto][] {
	const dx = b[0] - a[0], dy = b[1] - a[1];
	const largo = Math.hypot(dx, dy) || 1;
	const n: Punto = [-dy / largo, dx / largo];
	return [0.28, 0.52, 0.76].map((f) => {
		const c: Punto = [a[0] + dx * f, a[1] + dy * f];
		return [
			[c[0] + n[0] * 0.7, c[1] + n[1] * 0.7],
			[c[0] - n[0] * 0.7, c[1] - n[1] * 0.7],
		];
	});
}

export function esquinaHoja(mano: Punto): Punto {
	return [BASE_HOJA[0] + mano[0] - MANO_HOJA[0], BASE_HOJA[1] + mano[1] - MANO_HOJA[1]];
}

export function puntoEnHoja(mano: Punto, x: number, y: number): Punto {
	const p = esquinaHoja(mano);
	return [p[0] + HOJA_EX[0] * x + HOJA_EY[0] * y, p[1] + HOJA_EX[1] * x + HOJA_EY[1] * y];
}

export function esquinasHoja(mano: Punto): [Punto, Punto, Punto, Punto] {
	return [
		puntoEnHoja(mano, 0, 0),
		puntoEnHoja(mano, 19, 0),
		puntoEnHoja(mano, 19, 19),
		puntoEnHoja(mano, 0, 19),
	];
}

export function puntosBraille(mano: Punto): Punto[] {
	return CELDAS_BRAILLE.flatMap((celda, i) => {
		const fila = Math.floor(i / 3), columna = i % 3;
		return celda.map((n) => puntoEnHoja(
			mano,
			2.8 + columna * COL_BRAILLE + (n > 3 ? 2.2 : 0),
			16 - fila * FIL_BRAILLE - ((n - 1) % 3) * 2.2,
		));
	});
}

export function dedoEnHoja(mano: Punto, fila: number, columna: number): Punto {
	return puntoEnHoja(mano, 3.4 + columna * COL_BRAILLE, 13 - fila * FIL_BRAILLE);
}

export function manoEnHoja(mano: Punto, fila: number, columna: number): Punto {
	const punta = dedoEnHoja(mano, fila, columna);
	const largo = Math.hypot(...DIRECCION_DEDO);
	return [
		punta[0] - (DIRECCION_DEDO[0] / largo) * LARGO_DEDO,
		punta[1] - (DIRECCION_DEDO[1] / largo) * LARGO_DEDO,
	];
}
