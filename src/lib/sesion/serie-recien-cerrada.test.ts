// @vitest-environment jsdom

import { afterEach, describe, expect, it } from 'vitest';
import { marcarSerieCerrada, tomarSerieCerrada } from './serie-recien-cerrada';

describe('la marca de serie recién cerrada', () => {
	afterEach(() => {
		tomarSerieCerrada(performance.now());
	});

	it('sin marca no dice que se cerró una serie', () => {
		expect(tomarSerieCerrada(1000)).toBe(false);
	});

	it('devuelve verdadero una sola vez y solo dentro del milisegundo 1500', () => {
		marcarSerieCerrada(1000);
		expect(tomarSerieCerrada(2499)).toBe(true);
		expect(tomarSerieCerrada(2500)).toBe(false);
		expect(tomarSerieCerrada(2600)).toBe(false);
	});

	it('una marca vencida no se presta y una nueva sí', () => {
		marcarSerieCerrada(1000);
		expect(tomarSerieCerrada(2500)).toBe(false);
		marcarSerieCerrada(3000);
		expect(tomarSerieCerrada(4499)).toBe(true);
	});

	it('la última marca gana sobre las anteriores', () => {
		marcarSerieCerrada(1000);
		marcarSerieCerrada(3000);
		expect(tomarSerieCerrada(3200)).toBe(true);
		expect(tomarSerieCerrada(3300)).toBe(false);
	});
});
