// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LLEGADA_MS } from '$lib/figuras/celebracion';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import { sonidoDeCierre } from './sonido-de-cierre';

const señales = vi.hoisted(() => ({
	vozActiva: true,
	duracionVoz: 1.2,
	llamadas: [] as { evento: string; toma: unknown; ms: number }[],
}));

vi.mock('$lib/sonido/catalogo', () => ({
	sonidoEncendido: () => señales.vozActiva,
}));

vi.mock('$lib/sonido/voces-kin', () => ({
	elegirToma: () => ({ ruta: 'kin/celebra.ogg', duracion: señales.duracionVoz }),
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (evento: string, toma?: unknown) => {
		señales.llamadas.push({ evento, toma, ms: Date.now() });
	},
}));

function programar(
	programador: ReturnType<typeof sonidoDeCierre>,
	celebra: boolean,
	completo = true,
): void {
	programador.programar({
		completada: sesionBase(),
		completo,
		celebra,
		cierre: 'sesion-completada',
	});
}

describe('el momento en que suena el cierre', () => {
	beforeEach(() => {
		localStorage.clear();
		vi.useFakeTimers();
		vi.setSystemTime(0);
		señales.vozActiva = true;
		señales.llamadas.length = 0;
	});

	afterEach(() => {
		vi.clearAllTimers();
		vi.useRealTimers();
	});

	it('con celebración la voz termina al llegar y el acorde suena en ese instante', async () => {
		const programador = sonidoDeCierre();
		programar(programador, true);
		await vi.advanceTimersByTimeAsync(LLEGADA_MS);

		expect(señales.llamadas.map((c) => [c.evento, c.ms])).toEqual([
			['kin-celebra-sesion', LLEGADA_MS - señales.duracionVoz * 1000],
			['sesion-completada', LLEGADA_MS],
		]);
	});

	it('sin movimiento la voz sigue sonando y el cierre espera a la llegada', async () => {
		const programador = sonidoDeCierre();
		programar(programador, false);
		await vi.advanceTimersByTimeAsync(LLEGADA_MS);

		expect(señales.llamadas.map((c) => [c.evento, c.ms])).toEqual([
			['kin-celebra-sesion', LLEGADA_MS - señales.duracionVoz * 1000],
			['sesion-completada', LLEGADA_MS],
		]);
	});

	it('sin voz el cierre suena al instante y la voz no se oye', async () => {
		señales.vozActiva = false;
		const programador = sonidoDeCierre();
		programar(programador, false);
		await vi.advanceTimersByTimeAsync(0);

		expect(señales.llamadas.map((c) => c.evento)).toEqual(['sesion-completada']);
	});

	it('sin Kin el cierre suena al instante y no elige la voz de celebración', async () => {
		localStorage.setItem('mostrar-kin', '0');
		const programador = sonidoDeCierre();
		programar(programador, false);
		await vi.advanceTimersByTimeAsync(0);

		expect(señales.llamadas.map((c) => [c.evento, c.ms])).toEqual([
			['sesion-completada', 0],
		]);
	});

	it('cada sonido se programa una sola vez aunque vuelva la actualización', async () => {
		const programador = sonidoDeCierre();
		programar(programador, true);
		programar(programador, true);
		await vi.advanceTimersByTimeAsync(LLEGADA_MS);

		expect(señales.llamadas.filter((c) => c.evento === 'kin-celebra-sesion')).toHaveLength(1);
		expect(señales.llamadas.filter((c) => c.evento === 'sesion-completada')).toHaveLength(1);
	});

	it('soltar antes de tiempo calla la voz y el cierre', async () => {
		const programador = sonidoDeCierre();
		programar(programador, true);
		programador.soltar();
		await vi.advanceTimersByTimeAsync(LLEGADA_MS + 500);

		expect(señales.llamadas).toEqual([]);
	});
});
