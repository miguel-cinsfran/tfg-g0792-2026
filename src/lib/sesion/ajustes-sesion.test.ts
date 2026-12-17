// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
	leerModoSesion,
	guardarModoSesion,
	leerSegundosPorRepeticion,
	guardarSegundosPorRepeticion,
	subirSegundosPorRepeticion,
	bajarSegundosPorRepeticion,
	leerSegundosDePreparacion,
	guardarSegundosDePreparacion,
	subirSegundosDePreparacion,
	bajarSegundosDePreparacion,
} from './ajustes-sesion';
import { rules } from '$lib/motor/reglas';

beforeEach(() => {
	localStorage.clear();
	vi.restoreAllMocks();
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe('modo de sesión', () => {
	it('de fábrica es manual', () => {
		expect(leerModoSesion()).toBe('manual');
	});

	it('guarda y lee cada modo', () => {
		guardarModoSesion('manual');
		expect(leerModoSesion()).toBe('manual');
		guardarModoSesion('automatico');
		expect(leerModoSesion()).toBe('automatico');
	});

	it('un semiautomático guardado por otra versión se lee como manual', () => {
		localStorage.setItem('modo-sesion', 'semiautomatico');
		expect(leerModoSesion()).toBe('manual');
	});

	it('un valor ajeno se lee como el de fábrica', () => {
		localStorage.setItem('modo-sesion', 'turbo');
		expect(leerModoSesion()).toBe('manual');
	});

	it('sin localStorage se lee el de fábrica sin lanzar', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('sin storage');
		});
		expect(() => leerModoSesion()).not.toThrow();
		expect(leerModoSesion()).toBe('manual');
	});

	it('guardar sin storage no lanza', () => {
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('sin storage');
		});
		expect(() => guardarModoSesion('manual')).not.toThrow();
	});
});

describe('segundos por repetición', () => {
	it('de fábrica es el valor de la regla, no una copia', () => {
		expect(leerSegundosPorRepeticion()).toBe(
			rules.presupuesto['RULE-PRESUPUESTO-SEG-POR-REPETICION'],
		);
	});

	it('guarda y lee un valor válido de medio en medio', () => {
		guardarSegundosPorRepeticion(2.5);
		expect(leerSegundosPorRepeticion()).toBe(2.5);
	});

	it('fuera de rango se lee como el de fábrica', () => {
		localStorage.setItem('sesion-seg-por-rep', '0.5');
		expect(leerSegundosPorRepeticion()).toBe(
			rules.presupuesto['RULE-PRESUPUESTO-SEG-POR-REPETICION'],
		);
		localStorage.setItem('sesion-seg-por-rep', '8.5');
		expect(leerSegundosPorRepeticion()).toBe(
			rules.presupuesto['RULE-PRESUPUESTO-SEG-POR-REPETICION'],
		);
	});

	it('si no es múltiplo de 0,5 se lee como el de fábrica', () => {
		localStorage.setItem('sesion-seg-por-rep', '2.3');
		expect(leerSegundosPorRepeticion()).toBe(
			rules.presupuesto['RULE-PRESUPUESTO-SEG-POR-REPETICION'],
		);
		localStorage.setItem('sesion-seg-por-rep', 'no-es-un-numero');
		expect(leerSegundosPorRepeticion()).toBe(
			rules.presupuesto['RULE-PRESUPUESTO-SEG-POR-REPETICION'],
		);
	});

	it('subir y bajar avanzan de medio en medio', () => {
		guardarSegundosPorRepeticion(3);
		expect(subirSegundosPorRepeticion()).toBe(3.5);
		expect(bajarSegundosPorRepeticion()).toBe(3);
	});

	it('subir y bajar no pasan los topes 1 y 8', () => {
		guardarSegundosPorRepeticion(8);
		expect(subirSegundosPorRepeticion()).toBe(8);
		guardarSegundosPorRepeticion(1);
		expect(bajarSegundosPorRepeticion()).toBe(1);
	});

	it('sin localStorage se lee el de fábrica sin lanzar', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('sin storage');
		});
		expect(leerSegundosPorRepeticion()).toBe(
			rules.presupuesto['RULE-PRESUPUESTO-SEG-POR-REPETICION'],
		);
	});
});

describe('segundos de preparación', () => {
	it('de fábrica es el valor de la regla nueva', () => {
		expect(leerSegundosDePreparacion()).toBe(rules.sesion['RULE-SESION-PREPARACION-SEG']);
	});

	it('guarda y lee un valor válido de cinco en cinco', () => {
		guardarSegundosDePreparacion(20);
		expect(leerSegundosDePreparacion()).toBe(20);
	});

	it('un 5 guardado por otra versión se lee como el mínimo actual', () => {
		localStorage.setItem('sesion-preparacion-seg', '5');
		expect(leerSegundosDePreparacion()).toBe(10);
	});

	it('fuera de rango o sin paso de cinco se lee como el de fábrica', () => {
		localStorage.setItem('sesion-preparacion-seg', '0');
		expect(leerSegundosDePreparacion()).toBe(rules.sesion['RULE-SESION-PREPARACION-SEG']);
		localStorage.setItem('sesion-preparacion-seg', '65');
		expect(leerSegundosDePreparacion()).toBe(rules.sesion['RULE-SESION-PREPARACION-SEG']);
		localStorage.setItem('sesion-preparacion-seg', '17');
		expect(leerSegundosDePreparacion()).toBe(rules.sesion['RULE-SESION-PREPARACION-SEG']);
	});

	it('subir y bajar avanzan de cinco en cinco sin pasar 10 y 60', () => {
		guardarSegundosDePreparacion(15);
		expect(subirSegundosDePreparacion()).toBe(20);
		expect(bajarSegundosDePreparacion()).toBe(15);
		guardarSegundosDePreparacion(60);
		expect(subirSegundosDePreparacion()).toBe(60);
		guardarSegundosDePreparacion(10);
		expect(bajarSegundosDePreparacion()).toBe(10);
	});

	it('sin localStorage se lee el de fábrica sin lanzar', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('sin storage');
		});
		expect(leerSegundosDePreparacion()).toBe(rules.sesion['RULE-SESION-PREPARACION-SEG']);
	});
});
