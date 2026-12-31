// @vitest-environment node
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import tomas from './tomas-kin.json' with { type: 'json' };

type Evento =
	| 'kin-inicio'
	| 'kin-doble-toque-1'
	| 'kin-doble-toque-2'
	| 'kin-descanso'
	| 'kin-celebra-serie'
	| 'kin-celebra-sesion'
	| 'kin-feliz';

const EVENTOS: Evento[] = [
	'kin-inicio',
	'kin-doble-toque-1',
	'kin-doble-toque-2',
	'kin-descanso',
	'kin-celebra-serie',
	'kin-celebra-sesion',
	'kin-feliz',
];

function duracionesDe(evento: Evento): number[] {
	return tomas[evento.slice(4) as keyof typeof tomas] as number[];
}

async function modulo() {
	vi.resetModules();
	return import('./voces-kin');
}

beforeEach(() => {
	vi.restoreAllMocks();
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe('elegirToma', () => {
	it('cada toma existe en el json, con su ruta y su duración', async () => {
		const { elegirToma } = await modulo();
		for (const evento of EVENTOS) {
			const duraciones = duracionesDe(evento);
			for (let i = 0; i < duraciones.length; i += 1) {
				const toma = elegirToma(evento, () => (i + 0.5) / duraciones.length);
				expect(duraciones).toContain(toma.duracion);
				expect(toma.ruta).toMatch(new RegExp(`^kin/${evento.slice(4)}-\\d+\\.ogg$`));
			}
		}
	});

	it.each([
		['azar real', Math.random],
		['azar fijo en cero', () => 0],
		['azar fijo en 0,999', () => 0.999],
	])('nunca repite la toma anterior con %s', async (_nombre, azar) => {
		const { elegirToma } = await modulo();
		for (const evento of EVENTOS) {
			const duraciones = duracionesDe(evento);
			if (duraciones.length < 2) continue;
			let anterior: string | null = null;
			for (let paso = 0; paso < 300; paso += 1) {
				const toma = elegirToma(evento, azar);
				expect(toma.ruta, `${evento} en el paso ${paso}`).not.toBe(anterior);
				anterior = toma.ruta;
			}
		}
	});
});

describe('tocaVozAmbiente', () => {
	it.each([
		['azar real', Math.random],
		['azar fijo en cero', () => 0],
		['azar fijo en 0,999', () => 0.999],
	])('suena entre dos y tres gestos después del anterior con %s', async (_nombre, azar) => {
		const { tocaVozAmbiente } = await modulo();
		const sonidos: number[] = [];
		for (let paso = 1; paso <= 300; paso += 1) {
			if (tocaVozAmbiente(azar)) sonidos.push(paso);
		}
		expect(sonidos.length).toBeGreaterThan(90);
		for (let i = 0; i < sonidos.length; i += 1) {
			const distancia = i === 0 ? sonidos[0]! : sonidos[i]! - sonidos[i - 1]!;
			expect(distancia, `sonido ${i}`).toBeGreaterThanOrEqual(2);
			expect(distancia, `sonido ${i}`).toBeLessThanOrEqual(3);
		}
	});

	it('con azar fijo elige siempre el mismo momento del ciclo', async () => {
		const { tocaVozAmbiente } = await modulo();
		const temprano = Array.from({ length: 12 }, (_, i) => tocaVozAmbiente(() => 0) && i + 1).filter(
			(valor): valor is number => valor !== false,
		);
		expect(temprano.every((paso) => paso % 2 === 0)).toBe(true);
		const { tocaVozAmbiente: otro } = await modulo();
		const tardio = Array.from({ length: 12 }, (_, i) => otro(() => 0.999) && i + 1).filter(
			(valor): valor is number => valor !== false,
		);
		expect(tardio.every((paso) => paso % 3 === 0)).toBe(true);
	});
});

describe('tocaVozMitad', () => {
	it('cae en la mitad redondeada hacia abajo con una ventana de un segundo', async () => {
		const { tocaVozMitad } = await modulo();
		for (const total of [45, 60, 90, 180]) {
			const mitad = Math.floor(total / 2);
			for (let restantes = 0; restantes <= total; restantes += 1) {
				expect(tocaVozMitad(total, restantes), `${total} con ${restantes}`).toBe(
					Math.abs(restantes - mitad) <= 1,
				);
			}
		}
	});

	it('calla en descansos cortos', async () => {
		const { tocaVozMitad } = await modulo();
		for (const total of [0, 10, 19]) {
			expect(tocaVozMitad(total, Math.floor(total / 2))).toBe(false);
		}
	});
});
