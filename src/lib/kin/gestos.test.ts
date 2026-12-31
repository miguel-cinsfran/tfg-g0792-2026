// @vitest-environment jsdom

import { describe, it, expect, beforeEach } from 'vitest';
import {
	CLAVE_ANUNCIAR_GESTOS, ESPERA_ENTRE_ANUNCIOS_MS, anunciosDeGestosActivados,
	establecerAnunciosDeGestos, gestoDeId, puedeAnunciarGesto,
} from './gestos';
import {
	CALI_DE_PIE_ID, CALI_PIE_SALUDAR_ID, CALI_SENTADO_ESTIRAR_ID,
} from '$lib/figuras/poses-cali';

beforeEach(() => {
	localStorage.clear();
});

describe('la preferencia de anunciar los gestos de Kin', () => {
	it('está activada de fábrica y se apaga y enciende con la clave acordada', () => {
		expect(CLAVE_ANUNCIAR_GESTOS).toBe('kin-anunciar-gestos');
		expect(anunciosDeGestosActivados()).toBe(true);

		establecerAnunciosDeGestos(false);
		expect(localStorage.getItem(CLAVE_ANUNCIAR_GESTOS)).toBe('0');
		expect(anunciosDeGestosActivados()).toBe(false);

		establecerAnunciosDeGestos(true);
		expect(localStorage.getItem(CLAVE_ANUNCIAR_GESTOS)).toBe('1');
		expect(anunciosDeGestosActivados()).toBe(true);
	});
});

describe('el tiempo entre anuncios', () => {
	it('deja pasar treinta segundos entre un gesto y el siguiente', () => {
		expect(ESPERA_ENTRE_ANUNCIOS_MS).toBe(30_000);
		expect(puedeAnunciarGesto(1_000, null)).toBe(true);
		expect(puedeAnunciarGesto(30_999, 1_000)).toBe(false);
		expect(puedeAnunciarGesto(31_000, 1_000)).toBe(true);
	});
});

describe('cómo se reconoce cada gesto', () => {
	it('reconoce el gesto de cada pose, sentado inclusive, y no el reposo', () => {
		expect(gestoDeId(CALI_PIE_SALUDAR_ID)).toBe('saludar');
		expect(gestoDeId(CALI_SENTADO_ESTIRAR_ID)).toBe('estirar');
		expect(gestoDeId(CALI_DE_PIE_ID)).toBeNull();
	});
});
