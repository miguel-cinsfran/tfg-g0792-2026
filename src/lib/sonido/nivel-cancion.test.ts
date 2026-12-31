// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { volumenCancion } from './nivel-cancion';

beforeEach(() => {
	localStorage.clear();
});

describe('ganancia de la canción', () => {
	it('con el volumen de fábrica escala la ganancia', () => {
		localStorage.setItem('volumen-musica', '0.2');

		expect(volumenCancion(false)).toBeCloseTo(0.234, 5);
	});

	it('con otro volumen guardado escala solo la ganancia', () => {
		localStorage.setItem('volumen-musica', '0.6');

		expect(volumenCancion(false)).toBeCloseTo(0.702, 5);
	});

	it('atenuada suena a la mitad', () => {
		localStorage.setItem('volumen-musica', '0.2');

		expect(volumenCancion(true)).toBeCloseTo(0.117, 5);
	});

	it('la propiedad: atenuar nunca sube el volumen', () => {
		for (const volumen of ['0.2', '0.6']) {
			localStorage.setItem('volumen-musica', volumen);
			for (const atenuada of [true, false]) {
				expect(volumenCancion(atenuada)).toBeLessThanOrEqual(volumenCancion(false));
			}
		}
	});
});
