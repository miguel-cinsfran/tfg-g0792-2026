import { describe, it, expect } from 'vitest';
import { semanasDelHistorial } from './semanas-del-historial';
import { sesionBase } from '../../../tests/fixtures/sesion-base';

function sesionEl(anio: number, mesIndice: number, dia: number, hora = 10, id?: string) {
	return sesionBase({
		id: id ?? `sesion-${anio}-${mesIndice}-${dia}-${hora}`,
		fecha: new Date(anio, mesIndice, dia, hora).getTime(),
	});
}

describe('semanasDelHistorial', () => {
	it('devuelve las semanas de la más reciente a la más vieja y omite las vacías', () => {
		const sesiones = [
			sesionEl(2026, 11, 8, 10, 'antigua'),
			sesionEl(2026, 11, 22, 10, 'reciente'),
		];
		const semanas = semanasDelHistorial(sesiones, 2);
		expect(semanas.map((s) => s.inicio)).toEqual([
			new Date(2026, 11, 21).getTime(),
			new Date(2026, 11, 7).getTime(),
		]);
		expect(semanas[0]!.sesiones.map((s) => s.id)).toEqual(['reciente']);
		expect(semanas[1]!.sesiones.map((s) => s.id)).toEqual(['antigua']);
	});

	it('marca completa la semana con los días del plan y no completa la que no llega', () => {
		const semanas = semanasDelHistorial([
			sesionEl(2026, 11, 21),
			sesionEl(2026, 11, 22),
			sesionEl(2026, 11, 14),
		], 2);
		expect(semanas.map((s) => [s.completa, s.dias])).toEqual([
			[true, 2],
			[false, 1],
		]);
	});

	it('pone hora en todas las filas del día con dos sesiones y no en los demás', () => {
		const semanas = semanasDelHistorial([
			sesionEl(2026, 11, 22, 9, 'martes-manana'),
			sesionEl(2026, 11, 21, 10, 'lunes'),
			sesionEl(2026, 11, 22, 21, 'martes-noche'),
		], 2);
		expect(semanas).toHaveLength(1);
		expect(semanas[0]!.sesiones.map((s) => [s.id, s.conHora])).toEqual([
			['martes-manana', true],
			['lunes', false],
			['martes-noche', true],
		]);
	});

	it('las filas interrumpidas por dolor siguen en el historial y cuentan para la hora, pero no para los días', () => {
		const cancelada = sesionBase({
			id: 'martes-dolor',
			fecha: new Date(2026, 11, 22, 18).getTime(),
			cancelada_por_dolor: true,
		});
		const semanas = semanasDelHistorial([sesionEl(2026, 11, 22, 9), cancelada], 2);
		expect(semanas[0]!.dias).toBe(1);
		expect(semanas[0]!.completa).toBe(false);
		expect(semanas[0]!.sesiones.map((s) => [s.id, s.conHora])).toEqual([
			['sesion-2026-11-22-9', true],
			['martes-dolor', true],
		]);
	});

	it('un tercer día solo interrumpido por dolor no completa la semana de meta 3, pero sigue en la lista', () => {
		const cancelada = sesionBase({
			id: 'jueves-dolor',
			fecha: new Date(2026, 11, 24, 18).getTime(),
			cancelada_por_dolor: true,
		});
		const semanas = semanasDelHistorial([
			sesionEl(2026, 11, 21),
			sesionEl(2026, 11, 22),
			cancelada,
		], 3);
		expect(semanas).toHaveLength(1);
		expect(semanas[0]!.dias).toBe(2);
		expect(semanas[0]!.completa).toBe(false);
		expect(semanas[0]!.sesiones.map((s) => [s.id, s.cancelada_por_dolor])).toEqual([
			['sesion-2026-11-21-10', false],
			['sesion-2026-11-22-10', false],
			['jueves-dolor', true],
		]);
	});

	it('cruza de año con el lunes de cada semana en su año', () => {
		const semanas = semanasDelHistorial([
			sesionEl(2026, 11, 28),
			sesionEl(2027, 0, 4),
		], 1);
		expect(semanas.map((s) => s.inicio)).toEqual([
			new Date(2027, 0, 4).getTime(),
			new Date(2026, 11, 28).getTime(),
		]);
		expect(semanas.every((s) => s.completa)).toBe(true);
	});
});
