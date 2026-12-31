// @vitest-environment node
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import tomas from './tomas-kin.json' with { type: 'json' };
import type { EventoVozKin } from './voces-kin';

const RESERVA: Partial<Record<EventoVozKin, readonly string[]>> = {
	'kin-perfil': ['inicio'],
	'kin-ejercicios': ['doble-toque-1', 'doble-toque-2'],
	'kin-progreso': ['feliz'],
	'kin-triste': ['inicio', 'descanso'],
};

const EVENTOS: EventoVozKin[] = [
	'kin-inicio',
	'kin-doble-toque-1',
	'kin-doble-toque-2',
	'kin-descanso',
	'kin-celebra-serie',
	'kin-celebra-sesion',
	'kin-feliz',
	'kin-baston',
	'kin-perfil',
	'kin-ejercicios',
	'kin-progreso',
	'kin-triste',
];

function clavesDe(evento: EventoVozKin): readonly string[] {
	const nombre = evento.slice(4);
	return (tomas as Record<string, number[]>)[nombre]
		? [nombre]
		: RESERVA[evento] ?? [nombre];
}

function opcionesDe(evento: EventoVozKin): { ruta: string; duracion: number }[] {
	return clavesDe(evento).flatMap((clave) =>
		(tomas as Record<string, number[]>)[clave]?.map((duracion, i) => ({
			ruta: `kin/${clave}-${i + 1}.ogg`, duracion,
		})) ?? []);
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
	it('cada toma existe en el json, con su ruta y su duración, propia o de reserva', async () => {
		const { elegirToma } = await modulo();
		for (const evento of EVENTOS) {
			const opciones = opcionesDe(evento);
			expect(opciones.length, evento).toBeGreaterThan(0);
			for (let i = 0; i < opciones.length; i += 1) {
				const toma = elegirToma(evento, () => (i + 0.5) / opciones.length);
				expect(toma, `${evento} con ${i}`).toEqual(opciones[i]);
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
			const opciones = opcionesDe(evento);
			if (opciones.length < 2) continue;
			let anterior: string | null = null;
			for (let paso = 0; paso < 300; paso += 1) {
				const toma = elegirToma(evento, azar);
				expect(toma.ruta, `${evento} en el paso ${paso}`).not.toBe(anterior);
				anterior = toma.ruta;
			}
		}
	});

	it('kin-ejercicios y kin-triste sortean entre todas las tomas de sus listas', async () => {
		const { elegirToma, rutasDe } = await modulo();
		expect(rutasDe('kin-ejercicios')).toEqual([
			'kin/doble-toque-1-1.ogg', 'kin/doble-toque-1-2.ogg',
			'kin/doble-toque-2-1.ogg', 'kin/doble-toque-2-2.ogg',
		]);
		expect(rutasDe('kin-triste')).toEqual([
			...rutasDe('kin-inicio'), ...rutasDe('kin-descanso'),
		]);
		expect(rutasDe('kin-triste')).toHaveLength(9);
		expect(rutasDe('kin-perfil')).toEqual(rutasDe('kin-inicio'));
		expect(rutasDe('kin-progreso')).toEqual(rutasDe('kin-feliz'));
		const elegidas = new Set<string>();
		for (let i = 0; i < 4; i += 1) {
			elegidas.add(elegirToma('kin-ejercicios', () => (i + 0.5) / 4).ruta);
		}
		expect([...elegidas].sort()).toEqual(rutasDe('kin-ejercicios').sort());
	});

	it('dos eventos sin tomas propias seguidos no repiten la grabación que acaba de sonar', async () => {
		const { elegirToma, rutasDe } = await modulo();
		const inicio = elegirToma('kin-inicio', () => 0.3);
		expect(inicio.ruta).toBe('kin/inicio-2.ogg');
		const triste = elegirToma('kin-triste', () => 0.3);
		expect(triste.ruta).not.toBe(inicio.ruta);
		expect(elegirToma('kin-perfil', () => 0.3).ruta).not.toBe(triste.ruta);

		const doble = elegirToma('kin-doble-toque-1', () => 0.9);
		expect(doble.ruta).toBe('kin/doble-toque-1-2.ogg');
		expect(elegirToma('kin-ejercicios', () => 0.4).ruta).not.toBe(doble.ruta);

		const descanso = elegirToma('kin-descanso', () => 0.5);
		expect(descanso.ruta).toBe('kin/descanso-3.ogg');
		expect(elegirToma('kin-triste', () => 7.5 / 9).ruta).not.toBe(descanso.ruta);
		for (let i = 0; i < 9; i += 1) {
			expect(rutasDe('kin-triste')).toContain(
				elegirToma('kin-triste', () => (i + 0.5) / 9).ruta,
			);
		}
	});

	it('kin-baston tiene una sola toma con los dos golpes del archivo', async () => {
		const { elegirToma, rutasDe } = await modulo();
		expect(rutasDe('kin-baston')).toEqual(['kin/baston-1.ogg']);
		expect(elegirToma('kin-baston', () => 0)).toEqual({ ruta: 'kin/baston-1.ogg', duracion: 0.86 });
	});

	it('ningún evento devuelve una ruta vacía con el json de verdad', async () => {
		const { elegirToma, rutasDe } = await modulo();
		for (const evento of EVENTOS) {
			const toma = elegirToma(evento, () => 0);
			expect(toma.ruta, evento).not.toBe('');
			expect(toma.duracion, evento).toBeGreaterThan(0);
			const rutas = rutasDe(evento);
			expect(rutas, evento).toEqual(opcionesDe(evento).map((o) => o.ruta));
			expect(rutas, evento).toContain(toma.ruta);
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
