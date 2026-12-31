// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';
import { avance, respuesta, suave } from './curvas';

describe('las curvas compartidas de la figura', () => {
	it('suave va de cero a uno sin bajar', () => {
		expect(suave(0)).toBe(0);
		expect(suave(1)).toBe(1);
		let anterior = 0;
		for (let u = 0.05; u <= 1; u += 0.05) {
			const actual = suave(u);
			expect(actual).toBeGreaterThanOrEqual(anterior);
			expect(actual).toBeLessThanOrEqual(1);
			anterior = actual;
		}
	});

	it('respuesta va de cero a uno sin bajar y por encima de la recta', () => {
		expect(respuesta(0)).toBe(0);
		expect(respuesta(1)).toBe(1);
		let anterior = 0;
		for (let u = 0.05; u <= 1; u += 0.05) {
			const actual = respuesta(u);
			expect(actual).toBeGreaterThanOrEqual(anterior);
			expect(actual).toBeLessThanOrEqual(1);
			anterior = actual;
		}
		expect(respuesta(0.5)).toBeGreaterThan(0.5);
	});

	it('avance queda entre cero y uno incluso antes del comienzo y después del final', () => {
		expect(avance(100, 200, 400)).toBe(0);
		expect(avance(200, 200, 400)).toBe(0);
		expect(avance(300, 200, 400)).toBeCloseTo(0.5, 6);
		expect(avance(400, 200, 400)).toBe(1);
		expect(avance(500, 200, 400)).toBe(1);
	});

	it('avance crece sin bajar mientras el reloj avanza', () => {
		let anterior = 0;
		for (const ahora of [200, 250, 300, 350, 400]) {
			const actual = avance(ahora, 200, 400);
			expect(actual).toBeGreaterThanOrEqual(anterior);
			anterior = actual;
		}
	});
});
