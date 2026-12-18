import { describe, it, expect } from 'vitest';
import { formatearDuracionSesion, formatearReloj } from './formato';

describe('formatearDuracionSesion', () => {
	it('menos de un minuto se dice con palabras, sin segundos', () => {
		expect(formatearDuracionSesion(0)).toBe('menos de 1 minuto');
	});

	it('desde un minuto usa el formato de los relojes', () => {
		expect(formatearDuracionSesion(1)).toBe('1 minuto');
		expect(formatearDuracionSesion(24)).toBe('24 minutos');
		expect(formatearDuracionSesion(61)).toBe('61 minutos');
	});
});

describe('formatearReloj', () => {
	it('muestra minutos y segundos con dos cifras en los segundos', () => {
		expect(formatearReloj(149)).toBe('2:29');
		expect(formatearReloj(60)).toBe('1:00');
		expect(formatearReloj(45)).toBe('0:45');
		expect(formatearReloj(5)).toBe('0:05');
	});

	it('un valor negativo muestra cero', () => {
		expect(formatearReloj(-1)).toBe('0:00');
	});
});
