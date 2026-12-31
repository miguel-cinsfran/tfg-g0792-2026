// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { escucharDosRepeticiones } from './muestra-de-ritmo';

const { sonarGolpeMock, segundosMock } = vi.hoisted(() => ({
	sonarGolpeMock: vi.fn(),
	segundosMock: vi.fn()
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonarGolpe: (...args: unknown[]) => sonarGolpeMock(...args)
}));

vi.mock('$lib/sesion/ajustes-sesion', () => ({
	leerSegundosPorRepeticion: () => segundosMock()
}));

const INICIO = new Date(2026, 11, 24, 12, 0, 0);
const REGISTRO: { ms: number; golpe: unknown }[] = [];

describe('muestra de dos repeticiones', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(INICIO);
		REGISTRO.length = 0;
		sonarGolpeMock.mockReset();
		sonarGolpeMock.mockImplementation((golpe: unknown) => {
			REGISTRO.push({ ms: Date.now() - INICIO.getTime(), golpe });
		});
		segundosMock.mockReset();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it.each([
		[2, [1000, 2000, 3000, 4000]],
		[3, [1500, 3000, 4500, 6000]],
		[4, [2000, 4000, 6000, 8000]]
	])('a %i segundos suena caja y bombo en los momentos de dos repeticiones', (segundos, esperados) => {
		segundosMock.mockReturnValue(segundos);
		escucharDosRepeticiones();
		vi.advanceTimersByTime(segundos * 2000 + 1);

		expect(REGISTRO).toEqual(esperados.map((ms, i) => ({
			ms,
			golpe: i % 2 === 0 ? 'caja' : 'bombo'
		})));
	});

	it('tocar otra vez corta la muestra anterior sin encimar golpes', () => {
		segundosMock.mockReturnValue(2);
		escucharDosRepeticiones();
		vi.advanceTimersByTime(1000);
		expect(sonarGolpeMock).toHaveBeenCalledTimes(1);

		escucharDosRepeticiones();
		vi.advanceTimersByTime(5000);

		expect(sonarGolpeMock.mock.calls.map(([golpe]) => golpe)).toEqual([
			'caja', 'caja', 'bombo', 'caja', 'bombo'
		]);
		expect(vi.getTimerCount()).toBe(0);
	});

	it('cancelar a mitad no deja ningún golpe pendiente', () => {
		segundosMock.mockReturnValue(3);
		const cancelar = escucharDosRepeticiones();
		vi.advanceTimersByTime(1500);
		expect(sonarGolpeMock).toHaveBeenCalledTimes(1);

		cancelar();
		vi.advanceTimersByTime(10_000);

		expect(sonarGolpeMock).toHaveBeenCalledTimes(1);
		expect(vi.getTimerCount()).toBe(0);
	});
});
