// @vitest-environment jsdom
import { existsSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class GananciaFalsa {
	gain = { value: 1 };
	connect(): this {
		return this;
	}
}

class FuenteFalsa {
	buffer: AudioBuffer | null = null;
	inicios: number[] = [];
	connect(): this {
		return this;
	}
	start(): void {
		this.inicios.push(1);
	}
	stop(): void {}
}

class ContextoFalso {
	destination = {};
	fuentes: FuenteFalsa[] = [];
	state: AudioContextState = 'running';

	createBufferSource(): FuenteFalsa {
		const fuente = new FuenteFalsa();
		this.fuentes.push(fuente);
		return fuente;
	}

	createGain(): GananciaFalsa {
		return new GananciaFalsa();
	}

	resume(): Promise<void> {
		return Promise.resolve();
	}

	decodeAudioData(datos: unknown): Promise<AudioBuffer> {
		const archivo = (datos as { archivo: string }).archivo;
		return Promise.resolve({ archivo } as unknown as AudioBuffer);
	}
}

let contexto: ContextoFalso;
let peticiones: string[];

beforeEach(() => {
	localStorage.clear();
	vi.restoreAllMocks();
	vi.resetModules();
	contexto = new ContextoFalso();
	peticiones = [];
	vi.stubGlobal('AudioContext', function () {
		return contexto;
	});
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string) => {
			peticiones.push(String(url));
			return {
				ok: true,
				arrayBuffer: async () => ({ archivo: String(url).split('/').pop() ?? '' })
			};
		})
	);
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

async function listo(): Promise<void> {
	await new Promise((resolver) => setTimeout(resolver, 0));
}

async function reproducir() {
	vi.resetModules();
	return import('./reproducir');
}

describe('muestras de los golpes en la Ayuda', () => {
	it('Escuchar la caja pide el archivo de la caja y suena', async () => {
		const { sonarGolpe } = await reproducir();
		sonarGolpe('caja');
		await listo();

		expect(peticiones).toHaveLength(1);
		expect(peticiones[0]).toContain('/sonidos/golpes/caja.ogg');
		expect(contexto.fuentes[0].inicios).toHaveLength(1);
		expect(existsSync('static/sonidos/golpes/caja.ogg')).toBe(true);
	});

	it('Escuchar el bombo pide el archivo del bombo, distinto del de la caja', async () => {
		const { sonarGolpe } = await reproducir();
		sonarGolpe('caja');
		await listo();
		sonarGolpe('bombo');
		await listo();

		expect(peticiones).toEqual([
			expect.stringContaining('/sonidos/golpes/caja.ogg'),
			expect.stringContaining('/sonidos/golpes/bombo.ogg')
		]);
		expect(existsSync('static/sonidos/golpes/bombo.ogg')).toBe(true);
	});

	it('suena aunque los efectos estén apagados, porque la persona lo pidió', async () => {
		const modulo = await reproducir();
		modulo.establecerSonidos(false);
		modulo.sonarGolpe('bombo');
		await listo();

		expect(peticiones).toHaveLength(1);
		expect(contexto.fuentes[0].inicios).toHaveLength(1);
	});

	it('precargar la caja y el bombo pide los archivos sin hacerlos sonar', async () => {
		const { precargar } = await reproducir();
		precargar('caja');
		precargar('bombo');
		await listo();

		expect(peticiones).toEqual([
			expect.stringContaining('/sonidos/golpes/caja.ogg'),
			expect.stringContaining('/sonidos/golpes/bombo.ogg')
		]);
		expect(contexto.fuentes).toHaveLength(0);
	});
});
