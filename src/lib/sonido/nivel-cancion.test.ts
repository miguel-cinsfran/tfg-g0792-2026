// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { frecuenciaDe, volumenDe } from './nivel-cancion';

beforeEach(() => {
	localStorage.clear();
});

describe('nivel de la canción', () => {
	it('con el volumen de fábrica escala la ganancia y abre o cierra el filtro', () => {
		localStorage.setItem('volumen-musica', '0.15');

		expect(volumenDe('plena', false)).toBeCloseTo(0.1755, 5);
		expect(volumenDe('baja', false)).toBeCloseTo(0.135135, 5);
		expect(frecuenciaDe('plena')).toBe(20000);
		expect(frecuenciaDe('baja')).toBe(650);
	});

	it('con otro volumen guardado escala solo la ganancia', () => {
		localStorage.setItem('volumen-musica', '0.6');

		expect(volumenDe('plena', false)).toBeCloseTo(0.702, 5);
		expect(volumenDe('baja', false)).toBeCloseTo(0.54054, 5);
		expect(frecuenciaDe('plena')).toBe(20000);
		expect(frecuenciaDe('baja')).toBe(650);
	});

	it('atenuada suena a la mitad y baja y atenuada se queda en la mitad', () => {
		localStorage.setItem('volumen-musica', '0.15');

		expect(volumenDe('plena', true)).toBeCloseTo(0.08775, 5);
		expect(volumenDe('baja', true)).toBeCloseTo(0.08775, 5);
		expect(frecuenciaDe('plena')).toBe(20000);
		expect(frecuenciaDe('baja')).toBe(650);
	});

	it('la propiedad: atenuar y bajar nunca suben el volumen', () => {
		for (const volumen of ['0.15', '0.6']) {
			localStorage.setItem('volumen-musica', volumen);
			for (const nivel of ['plena', 'baja'] as const) {
				for (const atenuada of [true, false]) {
					expect(volumenDe(nivel, atenuada)).toBeLessThanOrEqual(volumenDe(nivel, false));
					expect(volumenDe('baja', atenuada)).toBeLessThanOrEqual(volumenDe('plena', atenuada));
				}
			}
		}
	});
});
