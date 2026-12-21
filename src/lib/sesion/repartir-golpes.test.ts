// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClaveCatalogo } from '$lib/sonido/catalogo';
import type { Mesa, NombreGolpe } from '$lib/sonido/mesa';
import type { Golpe } from '$lib/sonido/partitura';
import { crearRepartidorGolpes } from './repartir-golpes';

type Registro = { nombre: NombreGolpe; enMs: number; semitonos?: number };

function mesaFalsa() {
	const golpes: Registro[] = [];
	let cancelaciones = 0;
	const mesa: Mesa = {
		encender: async () => {},
		apagar: () => {},
		dormir: () => {},
		despertar: () => {},
		golpe: (nombre, enMs, semitonos) => { golpes.push({ nombre, enMs, semitonos }); },
		cancelarGolpes: () => { cancelaciones += 1; },
		cargarCancion: async () => false,
		ponerCancion: () => false,
		segundoDeCancion: () => null,
		nivelCancion: () => {},
		atenuarCancion: () => {},
		quitarCancion: () => {}
	};
	return { mesa, golpes, cancelaciones: () => cancelaciones };
}

const HABILITADO = (): boolean => true;
const ANTES = (): number | undefined => undefined;

function repartidorDe(falsa: ReturnType<typeof mesaFalsa>) {
	return crearRepartidorGolpes({
		mesa: falsa.mesa,
		ahora: () => Date.now(),
		habilitado: HABILITADO,
		antesDeBombo: ANTES
	});
}

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(0);
});

afterEach(() => {
	vi.clearAllTimers();
	vi.useRealTimers();
});

describe('el reparto de golpes', () => {
	it('reserva dentro de la ventana y lleva al bombo los semitonos que recibe', () => {
		const falso = mesaFalsa();
		const antes = vi.fn((grado: number | null, ahora: number) =>
			grado === null ? undefined : 7 + grado + ahora / 1000
		);
		const repartidor = crearRepartidorGolpes({
			mesa: falso.mesa,
			ahora: () => Date.now(),
			habilitado: HABILITADO,
			antesDeBombo: antes
		});
		const partitura: Golpe[] = [
			{ ms: 0, tipo: 'empezar', grado: null },
			{ ms: 200, tipo: 'bombo', grado: 2 },
			{ ms: 650, tipo: 'bombo', grado: null }
		];

		repartidor.empezar(0, partitura);
		expect(falso.golpes).toEqual([
			{ nombre: 'empezar', enMs: 0, semitonos: undefined },
			{ nombre: 'bombo', enMs: 200, semitonos: 9 },
			{ nombre: 'bombo', enMs: 650, semitonos: undefined }
		]);
		expect(antes).toHaveBeenCalledTimes(2);
		expect(antes).toHaveBeenCalledWith(2, 0);
		expect(antes).toHaveBeenLastCalledWith(null, 0);

		vi.advanceTimersByTime(400);

		expect(falso.golpes).toHaveLength(3);
	});

	it('detener para el reparto y cancelar también calla los golpes de la mesa', () => {
		const falso = mesaFalsa();
		const repartidor = repartidorDe(falso);
		repartidor.empezar(0, [
			{ ms: 0, tipo: 'empezar', grado: null },
			{ ms: 5000, tipo: 'bombo', grado: null }
		]);
		expect(repartidor.hayPendientes()).toBe(true);
		vi.advanceTimersByTime(200);
		const anteriores = falso.golpes.length;

		repartidor.detener();
		vi.advanceTimersByTime(1000);

		expect(falso.golpes).toHaveLength(anteriores);
		expect(falso.cancelaciones()).toBe(0);

		repartidor.cancelar();
		vi.advanceTimersByTime(1000);

		expect(falso.cancelaciones()).toBe(1);
		expect(falso.golpes).toHaveLength(anteriores);
	});

	it('hayPendientes distingue la serie repartida de la que aún continúa', () => {
		const falso = mesaFalsa();
		const repartidor = repartidorDe(falso);

		repartidor.empezar(0, [{ ms: 0, tipo: 'empezar', grado: null }]);
		expect(repartidor.hayPendientes()).toBe(false);

		repartidor.empezar(0, [{ ms: 5000, tipo: 'bombo', grado: null }]);
		expect(repartidor.hayPendientes()).toBe(true);
	});

	it('los interruptores callan la largada y la repetición por separado', () => {
		const falso = mesaFalsa();
		let largada = false;
		let repeticion = false;
		const repartidor = crearRepartidorGolpes({
			mesa: falso.mesa,
			ahora: () => Date.now(),
			habilitado: (evento: ClaveCatalogo) => evento === 'largada' ? largada : repeticion,
			antesDeBombo: () => 4
		});
		const partitura: Golpe[] = [
			{ ms: 0, tipo: 'empezar', grado: null },
			{ ms: 100, tipo: 'bombo', grado: 1 },
			{ ms: 150, tipo: 'caja', grado: null }
		];

		repartidor.empezar(0, partitura);
		expect(falso.golpes).toEqual([]);

		largada = true;
		repartidor.empezar(0, partitura);
		expect(falso.golpes.map((g) => g.nombre)).toEqual(['empezar']);

		repeticion = true;
		repartidor.empezar(0, partitura);
		expect(falso.golpes.map((g) => g.nombre)).toEqual([
			'empezar', 'empezar', 'bombo', 'caja'
		]);
		expect(falso.golpes.at(-2)?.semitonos).toBe(4);
	});

	it('reserva con un segundo de anticipación aunque el hilo se trabe medio segundo', () => {
		const falso = mesaFalsa();
		const repartidor = repartidorDe(falso);
		repartidor.empezar(0, [
			{ ms: 0, tipo: 'empezar', grado: null },
			{ ms: 600, tipo: 'bombo', grado: null }
		]);

		expect(falso.golpes.find((g) => g.nombre === 'bombo')?.enMs).toBe(600);
		vi.setSystemTime(500);
		vi.advanceTimersByTime(100);
		expect(falso.golpes.filter((g) => g.nombre === 'bombo')).toHaveLength(1);
		expect(falso.golpes.map((g) => g.enMs)).toEqual([0, 600]);
	});

	it('un golpe pasado hace más de 150 ms se saltea', () => {
		const falso = mesaFalsa();
		const repartidor = repartidorDe(falso);
		repartidor.empezar(0, [
			{ ms: 0, tipo: 'empezar', grado: null },
			{ ms: 2000, tipo: 'bombo', grado: null }
		]);

		vi.setSystemTime(2200);
		vi.advanceTimersByTime(100);

		expect(falso.golpes.map((g) => g.nombre)).toEqual(['empezar']);
		expect(repartidor.hayPendientes()).toBe(false);
	});
});
