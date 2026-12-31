// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
	leerActivados,
	guardarActivados,
	leerAvisarRacha,
	guardarAvisarRacha,
	leerDias,
	guardarDias,
	leerHora,
	guardarHora,
	leerUltimaRacha,
	guardarUltimaRacha,
	DIAS_PROPUESTOS,
} from './ajustes-recordatorios';
import { AJUSTES } from '$lib/preferencias/ajustes';

describe('ajustes de recordatorios: valores de fábrica', () => {
	beforeEach(() => localStorage.clear());

	it('desactivados de fábrica con aviso de racha activado y las 18:00', () => {
		expect(leerActivados()).toBe(false);
		expect(leerAvisarRacha()).toBe(true);
		expect(leerHora()).toBe('18:00');
		expect(leerUltimaRacha()).toBeNull();
	});

	it('sin nada guardado propone los días según el plan', () => {
		expect(DIAS_PROPUESTOS[2]).toEqual([1, 4]);
		expect(leerDias(2)).toEqual([1, 4]);
		expect(leerDias(3)).toEqual([1, 3, 5]);
		expect(leerDias(4)).toEqual([1, 2, 4, 5]);
		expect(leerDias(5)).toEqual([1, 2, 3, 4, 5]);
	});

	it('guarda y lee cada ajuste con su clave', () => {
		guardarActivados(true);
		guardarAvisarRacha(false);
		guardarDias([2, 4, 6]);
		guardarHora('07:30');
		guardarUltimaRacha(100);

		expect(localStorage.getItem('recordatorios-activados')).toBe('1');
		expect(localStorage.getItem('recordatorios-avisar-racha')).toBe('0');
		expect(localStorage.getItem('recordatorios-dias')).toBe('2,4,6');
		expect(localStorage.getItem('recordatorios-hora')).toBe('07:30');
		expect(localStorage.getItem('recordatorios-ultima-racha')).toBe('100');
		expect(leerActivados()).toBe(true);
		expect(leerAvisarRacha()).toBe(false);
		expect(leerDias(2)).toEqual([2, 4, 6]);
		expect(leerHora()).toBe('07:30');
		expect(leerUltimaRacha()).toBe(100);
	});
});

describe('ajustes de recordatorios: entradas ilegibles y elección vacía', () => {
	beforeEach(() => localStorage.clear());

	it('días guardados como lista vacía es una elección y se respeta', () => {
		AJUSTES.recordatorios.dias.guardar('');
		expect(leerDias(3)).toEqual([]);
	});

	it('descarta números fuera de 1 a 7, repetidos y basura, y ordena', () => {
		AJUSTES.recordatorios.dias.guardar('5,0,8,x,2,5, 3 ,');
		expect(leerDias(3)).toEqual([2, 3, 5]);
		AJUSTES.recordatorios.dias.guardar('basura');
		expect(leerDias(3)).toEqual([1, 3, 5]);
	});

	it('una hora que no sea HH:MM válida vuelve a 18:00', () => {
		for (const hora of ['', '9:00', '24:00', '18:60', 'mediodía']) {
			AJUSTES.recordatorios.hora.guardar(hora);
			expect(leerHora(), hora).toBe('18:00');
		}
		AJUSTES.recordatorios.hora.guardar('00:00');
		expect(leerHora()).toBe('00:00');
		AJUSTES.recordatorios.hora.guardar('23:59');
		expect(leerHora()).toBe('23:59');
	});

	it('un día de racha ilegible se lee como ninguno', () => {
		AJUSTES.recordatorios.ultimaRacha.guardar('no-es-un-dia');
		expect(leerUltimaRacha()).toBeNull();
	});
});
