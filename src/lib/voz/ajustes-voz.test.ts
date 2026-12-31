// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
	VELOCIDADES_VOZ,
	establecerVelocidadVoz,
	establecerVozActivada,
	establecerVolumenVoz,
	velocidadVoz,
	vozActivada,
	volumenVoz
} from './ajustes-voz';

beforeEach(() => {
	localStorage.clear();
});

describe('ajustes de la voz', () => {
	it('de fábrica está activada, a velocidad normal y a volumen pleno', () => {
		expect(vozActivada()).toBe(true);
		expect(velocidadVoz()).toBe(1);
		expect(volumenVoz()).toBe(1);
	});

	it('guarda el estado, la velocidad y el volumen', () => {
		establecerVozActivada(false);
		establecerVelocidadVoz(1.6);
		establecerVolumenVoz(0.35);

		expect(localStorage.getItem('voz-activada')).toBe('0');
		expect(localStorage.getItem('voz-velocidad')).toBe('1.6');
		expect(localStorage.getItem('voz-volumen')).toBe('0.35');
		expect(vozActivada()).toBe(false);
		expect(velocidadVoz()).toBe(1.6);
		expect(volumenVoz()).toBe(0.35);
	});

	it('no acepta velocidades por debajo de la normal ni valores guardados extraños', () => {
		establecerVelocidadVoz(0.5);
		expect(velocidadVoz()).toBe(1);

		localStorage.setItem('voz-velocidad', '2');
		expect(velocidadVoz()).toBe(1);
		expect(VELOCIDADES_VOZ).toEqual([1, 1.3, 1.6]);
	});
});
