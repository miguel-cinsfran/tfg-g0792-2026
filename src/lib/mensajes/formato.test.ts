import { describe, it, expect } from 'vitest';
import {
	formatearCantidad, formatearDiaSemana, formatearDuracionSesion, formatearFechaCorta,
	formatearReloj, formatearTiempoTotal,
} from './formato';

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

describe('formatearTiempoTotal', () => {
	it('dice horas y minutos, con singular y menos de un minuto', () => {
		expect(formatearTiempoTotal(0)).toBe('menos de 1 minuto');
		expect(formatearTiempoTotal(45)).toBe('45 minutos');
		expect(formatearTiempoTotal(60)).toBe('1 hora');
		expect(formatearTiempoTotal(61)).toBe('1 hora y 1 minuto');
		expect(formatearTiempoTotal(200)).toBe('3 horas y 20 minutos');
	});
});

describe('formatearFechaCorta', () => {
	it('dice día y mes, y agrega el año solo si no es el actual', () => {
		const ahora = new Date(2026, 11, 23, 12).getTime();
		expect(formatearFechaCorta(new Date(2026, 11, 3, 12).getTime(), ahora)).toBe('3 de diciembre');
		expect(formatearFechaCorta(new Date(2025, 11, 3, 12).getTime(), ahora)).toBe('3 de diciembre de 2025');
	});
});

describe('formatearDiaSemana', () => {
	it('dice el día de la semana en minúscula, sin fecha', () => {
		expect(formatearDiaSemana(new Date(2026, 11, 22, 12).getTime())).toBe('martes');
		expect(formatearDiaSemana(new Date(2026, 11, 24, 12).getTime())).toBe('jueves');
	});
});

describe('formatearCantidad', () => {
	it('repeticiones y segundos con singular y plural', () => {
		expect(formatearCantidad(1, 'repeticiones')).toBe('1 repetición');
		expect(formatearCantidad(12, 'repeticiones')).toBe('12 repeticiones');
		expect(formatearCantidad(1, 'segundos')).toBe('1 segundo');
		expect(formatearCantidad(30, 'segundos')).toBe('30 segundos');
	});

	it('por lado añade el calificativo a la cantidad', () => {
		expect(formatearCantidad(8, 'repeticiones', true)).toBe('8 repeticiones por lado');
		expect(formatearCantidad(15, 'segundos', true)).toBe('15 segundos por lado');
		expect(formatearCantidad(8, 'repeticiones', false)).toBe('8 repeticiones');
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
