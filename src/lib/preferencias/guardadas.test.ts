// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
	leerTexto,
	guardarTexto,
	leerInterruptor,
	guardarInterruptor,
	leerNivel,
	guardarNivel
} from './guardadas';

beforeEach(() => {
	localStorage.clear();
	vi.restoreAllMocks();
});

describe('texto', () => {
	it('sin clave devuelve null', () => {
		expect(leerTexto('clave')).toBeNull();
	});

	it('guardarTexto persiste el valor y leerTexto lo recupera', () => {
		guardarTexto('clave', 'oscuro');
		expect(leerTexto('clave')).toBe('oscuro');
		expect(localStorage.getItem('clave')).toBe('oscuro');
	});
});

describe('interruptor con fabrica encendida', () => {
	it('sin clave devuelve true', () => {
		expect(leerInterruptor('clave', true)).toBe(true);
	});

	it('solo el cero guardado lo apaga', () => {
		localStorage.setItem('clave', '0');
		expect(leerInterruptor('clave', true)).toBe(false);
		localStorage.setItem('clave', '1');
		expect(leerInterruptor('clave', true)).toBe(true);
		localStorage.setItem('clave', 'otro');
		expect(leerInterruptor('clave', true)).toBe(true);
	});
});

describe('interruptor con fabrica apagada', () => {
	it('sin clave devuelve false', () => {
		expect(leerInterruptor('clave', false)).toBe(false);
	});

	it('solo el uno guardado lo enciende', () => {
		localStorage.setItem('clave', '1');
		expect(leerInterruptor('clave', false)).toBe(true);
		localStorage.setItem('clave', '0');
		expect(leerInterruptor('clave', false)).toBe(false);
		localStorage.setItem('clave', 'otro');
		expect(leerInterruptor('clave', false)).toBe(false);
	});
});

describe('guardarInterruptor', () => {
	it('escribe uno o cero y la lectura lo respeta', () => {
		guardarInterruptor('clave', true);
		expect(localStorage.getItem('clave')).toBe('1');
		expect(leerInterruptor('clave', false)).toBe(true);
		guardarInterruptor('clave', false);
		expect(localStorage.getItem('clave')).toBe('0');
		expect(leerInterruptor('clave', true)).toBe(false);
	});
});

describe('nivel', () => {
	it('sin clave devuelve el valor de fabrica', () => {
		expect(leerNivel('clave', 0.15)).toBe(0.15);
	});

	it('con texto que no es numero devuelve el valor de fabrica', () => {
		localStorage.setItem('clave', 'no-es-un-numero');
		expect(leerNivel('clave', 0.15)).toBe(0.15);
	});

	it('acota el valor guardado entre cero y uno', () => {
		localStorage.setItem('clave', '5');
		expect(leerNivel('clave', 0.15)).toBe(1);
		localStorage.setItem('clave', '-0.5');
		expect(leerNivel('clave', 0.15)).toBe(0);
		localStorage.setItem('clave', '0.42');
		expect(leerNivel('clave', 0.15)).toBeCloseTo(0.42, 10);
	});

	it('guardarNivel acota, guarda y devuelve lo guardado', () => {
		expect(guardarNivel('clave', 2)).toBe(1);
		expect(localStorage.getItem('clave')).toBe('1');
		expect(guardarNivel('clave', -1)).toBe(0);
		expect(leerNivel('clave', 1)).toBe(0);
	});
});

describe('sin almacenamiento ninguna funcion lanza', () => {
	it('al leer devuelve texto nulo, interruptores de fabrica y nivel de fabrica', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('sin storage');
		});
		expect(leerTexto('clave')).toBeNull();
		expect(leerInterruptor('clave', true)).toBe(true);
		expect(leerInterruptor('clave', false)).toBe(false);
		expect(leerNivel('clave', 0.42)).toBe(0.42);
	});

	it('al escribir no hace nada y devuelve el nivel acotado', () => {
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('sin storage');
		});
		expect(() => guardarTexto('clave', 'valor')).not.toThrow();
		expect(() => guardarInterruptor('clave', true)).not.toThrow();
		expect(guardarNivel('clave', 5)).toBe(1);
	});
});
