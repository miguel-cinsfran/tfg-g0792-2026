// Geometría pura del bastón y de la hoja de braille de Kin.

import { describe, it, expect } from 'vitest';
import {
	bastonAcostado, bastonDe, CELDAS_BRAILLE, COL_BRAILLE, dedoEnHoja, direccionBaston,
	esquinasHoja, FIL_BRAILLE, LARGO_BASTON, LARGO_DEDO, manoEnHoja, MANO_HOJA,
	puntosBraille, RADIO_PUNTA, unionesBaston,
} from './objetos-kin';
import { BASE_BASTON, BASE_LECTURA } from './bases-kin';
import { FICHAS } from './gestos-kin';
import { esqueleto } from './esqueleto';
import type { Punto } from './figuras';

function norma(v: Punto): number {
	return Math.hypot(v[0], v[1]);
}

function dentroDeHoja(mano: Punto, p: Punto): boolean {
	const esquinas = esquinasHoja(mano);
	const signos: number[] = [];
	for (let i = 0; i < 4; i += 1) {
		const a = esquinas[i]!, b = esquinas[(i + 1) % 4]!;
		signos.push((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
	}
	return signos.every((s) => s >= -0.01) || signos.every((s) => s <= 0.01);
}

describe('el bastón de Kin', () => {
	it('mide 60, sobresale 7 por detrás de la mano y lleva tres uniones y punta', () => {
		const mano: Punto = [61, 45];
		const [a, b] = bastonDe(mano, 67);
		expect(norma([b[0] - a[0], b[1] - a[1]])).toBeCloseTo(LARGO_BASTON, 8);
		expect(norma([mano[0] - a[0], mano[1] - a[1]])).toBeCloseTo(7, 8);
		expect(norma([b[0] - mano[0], b[1] - mano[1]])).toBeCloseTo(53, 8);
		expect(direccionBaston(67)[1]).toBeGreaterThan(0);
		expect(RADIO_PUNTA).toBe(1.9);
		const uniones = unionesBaston([a, b]);
		expect(uniones).toHaveLength(3);
		for (const [i, f] of [0.28, 0.52, 0.76].entries()) {
			const centro: Punto = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
			const union = uniones[i]!;
			expect(union[0][0] + union[1][0]).toBeCloseTo(2 * centro[0], 8);
			expect(union[0][1] + union[1][1]).toBeCloseTo(2 * centro[1], 8);
			expect(norma([union[0][0] - union[1][0], union[0][1] - union[1][1]])).toBeCloseTo(1.4, 8);
		}
	});

	it('la punta queda en el piso en la espera y sube en toques, sin cambiar el largo', () => {
		const mano = BASE_BASTON.inicio.manos[1]!;
		const espera = bastonDe(mano, BASE_BASTON.inicio.baston!, 91)[1];
		const toques = FICHAS.baston.toques;
		const subida = bastonDe([61, 41], toques.medio!.baston!, 91)[1];
		const vuelta = bastonDe(mano, toques.llegada.baston!, 91)[1];
		expect(espera[1]).toBeCloseTo(87.29, 1);
		expect(subida[1]).toBeLessThan(espera[1] - 2);
		expect(vuelta[1]).toBeCloseTo(espera[1], 6);
		expect(toques.llegada.cuello).toBe(84);
	});

	it('acostado detrás en la demostración va del mango en x 77.5 a la punta en x 17.5', () => {
		const [a, b] = bastonAcostado(91, 'detras');
		expect(a).toEqual([77.5, 89]);
		expect(b).toEqual([17.5, 89]);
		expect(norma([b[0] - a[0], b[1] - a[1]])).toBe(LARGO_BASTON);
	});
});

describe('la hoja de braille de Kin', () => {
	it('tiene los puntos de las seis letras del boceto en dos renglones de tres', () => {
		const mano = MANO_HOJA;
		const puntos = puntosBraille(mano);
		expect(CELDAS_BRAILLE).toHaveLength(6);
		expect(puntos).toHaveLength(16);
		const esperados: Punto[] = [];
		for (let f = 0; f < 2; f += 1) {
			for (let c = 0; c < 3; c += 1) {
				for (const n of CELDAS_BRAILLE[f * 3 + c]!) {
					// Fórmula del boceto, con la esquina de abajo a la izquierda en [60.5, 52.5].
					const x = 2.8 + c * COL_BRAILLE + (n > 3 ? 2.2 : 0);
					const y = 16 - f * FIL_BRAILLE - ((n - 1) % 3) * 2.2;
					esperados.push([60.5 + 0.98 * x + 0.24 * y, 52.5 - 0.2 * x - 0.97 * y]);
				}
			}
		}
		for (const [i, esperado] of esperados.entries()) {
			expect(puntos[i]![0], `punto ${i} x`).toBeCloseTo(esperado[0], 6);
			expect(puntos[i]![1], `punto ${i} y`).toBeCloseTo(esperado[1], 6);
			expect(dentroDeHoja(mano, puntos[i]!), `punto ${i} dentro de la hoja`).toBe(true);
		}
	});

	it('el dedo cae sobre la hoja en la espera y recorre el primer renglón y baja al segundo', () => {
		const manoLejana = BASE_LECTURA.inicio.manos[1]!;
		const u: Punto = [1 / Math.hypot(1, -0.35), -0.35 / Math.hypot(1, -0.35)];
		const momentos = [
			{ nombre: 'espera', mano: BASE_LECTURA.inicio.manos[0]!, fila: 0, columna: 0 },
			{ nombre: 'medio', mano: FICHAS.lectura.recorrer.medio!.manos[0]!, fila: 0, columna: 2 },
			{ nombre: 'llegada', mano: FICHAS.lectura.recorrer.llegada.manos[0]!, fila: 1, columna: 1 },
		];
		for (const { nombre, mano, fila, columna } of momentos) {
			const punta: Punto = [mano[0] + u[0] * LARGO_DEDO, mano[1] + u[1] * LARGO_DEDO];
			const esperada = dedoEnHoja(manoLejana, fila, columna);
			expect(punta[0], `${nombre} x`).toBeCloseTo(esperada[0], 1);
			expect(punta[1], `${nombre} y`).toBeCloseTo(esperada[1], 1);
			expect(dentroDeHoja(manoLejana, punta), `${nombre} dentro de la hoja`).toBe(true);
		}
		expect(dedoEnHoja(manoLejana, 0, 0)[1]).toBeLessThan(dedoEnHoja(manoLejana, 1, 1)[1]);
		const recorrer = FICHAS.lectura.recorrer;
		const a = esqueleto(recorrer, 0).brazos[0]![2]!;
		const b = esqueleto(recorrer, 0.25).brazos[0]![2]!;
		const c = recorrer.medio!.manos[0];
		const cruz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
		expect(Math.abs(cruz)).toBeLessThanOrEqual(0.01);
	});

	it('las manos de recorrer salen de la posición del dedo sobre cada renglón', () => {
		const manoLejana = MANO_HOJA;
		expect(FICHAS.lectura.recorrer.inicio.manos[0].map((v) => +v.toFixed(2)))
			.toEqual(manoEnHoja(manoLejana, 0, 0).map((v) => +v.toFixed(2)));
		expect(FICHAS.lectura.recorrer.medio!.manos[0].map((v) => +v.toFixed(2)))
			.toEqual(manoEnHoja(manoLejana, 0, 2).map((v) => +v.toFixed(2)));
		expect(FICHAS.lectura.recorrer.llegada.manos[0].map((v) => +v.toFixed(2)))
			.toEqual(manoEnHoja(manoLejana, 1, 1).map((v) => +v.toFixed(2)));
	});
});
