// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Cancion } from '$lib/sonido/canciones';
import type { Mesa, OpcionesCancion } from '$lib/sonido/mesa';
import { establecerMusicaActivada } from '$lib/sonido/musica';
import { crearCancionDeSesion } from './cancion-de-sesion';

function cancion(fase_ms?: number): Cancion {
	const base: Cancion = {
		archivo: 'cancion.ogg', tempo: 120, tonica: 0, modo: 'mayor', compases: 4
	};
	return fase_ms === undefined ? base : { ...base, fase_ms };
}

function mesaFalsa() {
	const puestas: OpcionesCancion[] = [];
	let segundo: number | null = null;
	const mesa: Mesa = {
		encender: async () => {},
		apagar: () => {},
		dormir: () => {},
		despertar: () => {},
		golpe: () => {},
		cancelarGolpes: () => {},
		cargarCancion: async () => true,
		ponerCancion: (opciones) => { puestas.push(opciones); return true; },
		segundoDeCancion: () => segundo,
		nivelCancion: () => {},
		atenuarCancion: () => {},
		quitarCancion: () => {}
	};
	return {
		mesa, puestas,
		fijarSegundo: (valor: number | null) => { segundo = valor; }
	};
}

async function dejarCargar(): Promise<void> {
	await new Promise<void>((resolver) => { setTimeout(resolver, 0); });
}

beforeEach(() => {
	localStorage.clear();
	establecerMusicaActivada(true);
});

afterEach(() => {
	localStorage.clear();
});

describe('fase del primer pulso de la canción', () => {
	it('el compás siguiente arranca donde cae el bombo', async () => {
		const falso = mesaFalsa();
		const sesion = crearCancionDeSesion({
			mesa: falso.mesa, canciones: [cancion(250)],
			ahora: () => 0, azar: () => 0, momento: () => 'serie'
		});

		sesion.entrar();
		sesion.cambiarMusica(true);
		await dejarCargar();

		expect(falso.puestas).toHaveLength(1);
		expect(falso.puestas[0]?.desde).toBeCloseTo(0.25, 6);
	});

	it('sin fase declarada el compás siguiente arranca desde cero', async () => {
		const falso = mesaFalsa();
		const sesion = crearCancionDeSesion({
			mesa: falso.mesa, canciones: [cancion()],
			ahora: () => 0, azar: () => 0, momento: () => 'serie'
		});

		sesion.entrar();
		sesion.cambiarMusica(true);
		await dejarCargar();

		expect(falso.puestas).toHaveLength(1);
		expect(falso.puestas[0]?.desde).toBe(0);
	});

	it('la canción que suena ya arranca donde cae el bombo', async () => {
		const falso = mesaFalsa();
		const sesion = crearCancionDeSesion({
			mesa: falso.mesa, canciones: [cancion(250)],
			ahora: () => 0, azar: () => 0, momento: () => 'quieto'
		});

		sesion.entrar();
		sesion.preparar({ tipo: 'libre' });
		await dejarCargar();

		expect(falso.puestas).toHaveLength(1);
		expect(falso.puestas[0]?.desde).toBeCloseTo(0.25, 6);
	});

	it('el reacomodar compara contra la posición esperada sin deshacer la fase', async () => {
		const falso = mesaFalsa();
		let ahora = 0;
		const sesion = crearCancionDeSesion({
			mesa: falso.mesa, canciones: [cancion(250)],
			ahora: () => ahora, azar: () => 0, momento: () => 'quieto'
		});

		sesion.entrar();
		sesion.preparar({ tipo: 'libre' });
		await dejarCargar();
		const desde = falso.puestas[0]?.desde ?? -1;

		ahora = 1000;
		falso.fijarSegundo(desde + 1);
		sesion.antesDeBombo(null, ahora);
		expect(falso.puestas).toHaveLength(1);

		falso.fijarSegundo(desde + 1.5);
		sesion.antesDeBombo(null, ahora);
		expect(falso.puestas).toHaveLength(2);
		expect(falso.puestas[1]?.desde).toBeCloseTo(desde + 1, 6);
	});
});
