// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fc from 'fast-check';
import {
	leerModoSesion,
	guardarModoSesion,
	leerVelocidad,
	guardarVelocidad,
	SEGUNDOS_POR_VELOCIDAD,
	leerSegundosPorRepeticion,
	segundosParaEstimar,
	leerSegundosDePreparacion,
	guardarSegundosDePreparacion,
	subirSegundosDePreparacion,
	bajarSegundosDePreparacion,
	type Velocidad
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
	it('de fábrica es automático', () => {
		expect(leerModoSesion()).toBe('automatico');
	});

	it('guarda y lee cada modo', () => {
		guardarModoSesion('manual');
		expect(leerModoSesion()).toBe('manual');
		guardarModoSesion('automatico');
		expect(leerModoSesion()).toBe('automatico');
	});

	it('un semiautomático guardado por otra versión se lee como el de fábrica', () => {
		localStorage.setItem('modo-sesion', 'semiautomatico');
		expect(leerModoSesion()).toBe('automatico');
	});

	it('un valor ajeno se lee como el de fábrica', () => {
		localStorage.setItem('modo-sesion', 'turbo');
		expect(leerModoSesion()).toBe('automatico');
	});

	it('sin localStorage se lee el de fábrica sin lanzar', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('sin storage');
		});
		expect(() => leerModoSesion()).not.toThrow();
		expect(leerModoSesion()).toBe('automatico');
	});

	it('guardar sin storage no lanza', () => {
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('sin storage');
		});
		expect(() => guardarModoSesion('manual')).not.toThrow();
	});
});

describe('velocidad de las repeticiones', () => {
	it('sin valor guardado es normal', () => {
		expect(leerVelocidad()).toBe('normal');
		expect(leerSegundosPorRepeticion()).toBe(3);
	});

	it('cada opción se guarda como sus segundos en la clave anterior', () => {
		guardarVelocidad('rapido');
		expect(localStorage.getItem('sesion-seg-por-rep')).toBe('2');
		expect(leerSegundosPorRepeticion()).toBe(SEGUNDOS_POR_VELOCIDAD.rapido);
		guardarVelocidad('normal');
		expect(localStorage.getItem('sesion-seg-por-rep')).toBe('3');
		expect(leerSegundosPorRepeticion()).toBe(SEGUNDOS_POR_VELOCIDAD.normal);
		guardarVelocidad('lento');
		expect(localStorage.getItem('sesion-seg-por-rep')).toBe('4');
		expect(leerSegundosPorRepeticion()).toBe(SEGUNDOS_POR_VELOCIDAD.lento);
	});

	it('un número viejo cae en la opción más cercana sin reescribir el almacén', () => {
		const casos: [string | null, Velocidad][] = [
			['1', 'rapido'],
			['1.5', 'rapido'],
			['2', 'rapido'],
			['2.5', 'normal'],
			['3', 'normal'],
			['3.5', 'normal'],
			['4', 'lento'],
			['8', 'lento'],
			['0', 'normal'],
			['-1', 'normal'],
			['', 'normal'],
			['hola', 'normal'],
			[null, 'normal'],
		];
		for (const [guardado, esperado] of casos) {
			localStorage.clear();
			if (guardado !== null) localStorage.setItem('sesion-seg-por-rep', guardado);
			expect(leerVelocidad(), `con ${guardado ?? 'sin almacén'}`).toBe(esperado);
			expect(localStorage.getItem('sesion-seg-por-rep')).toBe(guardado);
		}
	});

	it('para cualquier número positivo la opción leída es la más cercana', () => {
		fc.assert(
			fc.property(
				fc.double({ min: 1e-6, max: 1e6, noNaN: true, noDefaultInfinity: true }),
				(valor) => {
					localStorage.setItem('sesion-seg-por-rep', String(valor));
					const segundos = leerSegundosPorRepeticion();
					expect([2, 3, 4]).toContain(segundos);
					for (const otra of [2, 3, 4]) {
						expect(Math.abs(segundos - valor)).toBeLessThanOrEqual(Math.abs(otra - valor));
					}
				}
			)
		);
	});

	it('sin localStorage se lee normal y guardar no lanza', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('sin storage');
		});
		expect(leerVelocidad()).toBe('normal');
		vi.restoreAllMocks();
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('sin storage');
		});
		expect(() => guardarVelocidad('lento')).not.toThrow();
	});
});

describe('segundos para estimar la duración', () => {
	it('en automático usa la velocidad elegida', () => {
		for (const [velocidad, segundos] of [['rapido', 2], ['normal', 3], ['lento', 4]] as const) {
			guardarVelocidad(velocidad);
			expect(segundosParaEstimar(), velocidad).toBe(segundos);
		}
	});

	it('en manual usa la regla aunque haya una velocidad guardada', () => {
		guardarModoSesion('manual');
		for (const velocidad of ['rapido', 'normal', 'lento'] as const) {
			guardarVelocidad(velocidad);
			expect(segundosParaEstimar(), velocidad).toBe(
				rules.presupuesto['RULE-PRESUPUESTO-SEG-POR-REPETICION'],
			);
		}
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
