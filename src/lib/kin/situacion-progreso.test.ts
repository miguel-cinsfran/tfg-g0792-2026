import { describe, it, expect } from 'vitest';
import { situacionProgreso } from './situacion-progreso';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import { AHORA, DIA_MS } from '../../../tests/fixtures/ahora';
import { inicioSemana } from '$lib/motor/racha';

function lunes(antesDeSemanas: number): number {
	return new Date(inicioSemana(AHORA)).setDate(
		new Date(inicioSemana(AHORA)).getDate() - antesDeSemanas * 7,
	);
}

describe('la situación de Kin en Progreso', () => {
	it('sin sesiones es sinSesiones', () => {
		expect(situacionProgreso([], 3, AHORA)).toBe('sinSesiones');
	});

	it('con una semana completa hay conRacha', () => {
		expect(situacionProgreso([sesionBase({ fecha: lunes(0) })], 1, AHORA))
			.toBe('conRacha');
	});

	it('el dolor de hace 13 días como última sesión sin racha da trasDolor', () => {
		expect(situacionProgreso(
			[sesionBase({ fecha: AHORA - 13 * DIA_MS, cancelada_por_dolor: true })],
			3,
			AHORA,
		)).toBe('trasDolor');
	});

	it('un dolor reciente en la penúltima con una completa después no da trasDolor', () => {
		expect(situacionProgreso([
			sesionBase({ id: 'completa', fecha: AHORA - 2 * DIA_MS }),
			sesionBase({ id: 'dolor', fecha: AHORA - 4 * DIA_MS, cancelada_por_dolor: true }),
		], 3, AHORA)).toBe('sinRachaAun');
	});

	it('el dolor de hace 15 días sin racha ni mejor racha da sinRachaAun', () => {
		expect(situacionProgreso(
			[sesionBase({ fecha: AHORA - 15 * DIA_MS, cancelada_por_dolor: true })],
			3,
			AHORA,
		)).toBe('sinRachaAun');
	});

	it('con racha vigente manda conRacha aunque haya dolor reciente', () => {
		expect(situacionProgreso([
			sesionBase({ fecha: lunes(0) }),
			sesionBase({ fecha: AHORA - DIA_MS, cancelada_por_dolor: true }),
		], 1, AHORA)).toBe('conRacha');
	});

	it('haber tenido una mejor racha y perderla da rachaPerdida', () => {
		expect(situacionProgreso([sesionBase({ fecha: lunes(3) })], 1, AHORA))
			.toBe('rachaPerdida');
	});

	it('una primera semana a medias da sinRachaAun, sin suspirar por nada perdido', () => {
		expect(situacionProgreso([sesionBase({ fecha: lunes(0) })], 3, AHORA))
			.toBe('sinRachaAun');
	});

	const semanaCompletaPasada = [0, 1, 2].map((d) =>
		sesionBase({ fecha: new Date(new Date(lunes(3)).setDate(new Date(lunes(3)).getDate() + d)).setHours(12, 0, 0, 0) }));

	it('racha cortada sin días esta semana da rachaPerdida', () => {
		expect(situacionProgreso(semanaCompletaPasada, 3, AHORA))
			.toBe('rachaPerdida');
	});

	it('racha cortada con un día entrenado esta semana da retomando', () => {
		expect(situacionProgreso([
			sesionBase({ fecha: lunes(0) }),
			...semanaCompletaPasada,
		], 3, AHORA)).toBe('retomando');
	});

	it('un dolor reciente manda antes que la semana en curso', () => {
		expect(situacionProgreso([
			sesionBase({ fecha: AHORA - DIA_MS, cancelada_por_dolor: true }),
			sesionBase({ fecha: lunes(0) }),
			...semanaCompletaPasada,
		], 3, AHORA)).toBe('trasDolor');
	});
});
