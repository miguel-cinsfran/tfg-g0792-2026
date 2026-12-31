// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { preferenciaAnunciosGestos, anunciosDeGestosHabilitados } from '$lib/kin/gestos';
import { establecerKinSeMuestra } from '$lib/kin/presencia';

class ParametroFalso {
	value = 1;
	setValueAtTime(valor: number): this {
		this.value = valor;
		return this;
	}
}

class NodoFalso {
	connect(): this {
		return this;
	}
	disconnect(): void {}
}

class FuenteFalsa extends NodoFalso {
	buffer: AudioBuffer | null = null;
	playbackRate = new ParametroFalso();
	start(): void {}
	stop(): void {}
}

class GananciaFalso extends NodoFalso {
	gain = new ParametroFalso();
}

class DatosFalso {
	constructor(readonly archivo: string) {}
}

class BufferFalso {
	constructor(readonly archivo: string) {}
}

class ContextoFalso {
	state: AudioContextState = 'running';
	currentTime = 0;
	destination = {};
	fuentes: FuenteFalsa[] = [];
	ganancias: GananciaFalso[] = [];

	createBufferSource(): FuenteFalsa {
		const fuente = new FuenteFalsa();
		this.fuentes.push(fuente);
		return fuente;
	}

	createGain(): GananciaFalso {
		const ganancia = new GananciaFalso();
		this.ganancias.push(ganancia);
		return ganancia;
	}

	resume(): Promise<void> {
		this.state = 'running';
		return Promise.resolve();
	}

	decodeAudioData(datos: unknown): Promise<AudioBuffer> {
		const archivo = (datos as DatosFalso).archivo;
		return Promise.resolve(new BufferFalso(archivo) as unknown as AudioBuffer);
	}
}

let contexto: ContextoFalso;
let peticiones: string[];

async function cargarListo(): Promise<void> {
	await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('sin Kin, las voces y los anuncios de gestos', () => {
	beforeEach(() => {
		localStorage.clear();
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
					arrayBuffer: async () => new DatosFalso(String(url).split('/').pop() ?? '')
				};
			})
		);
		localStorage.setItem('voz-kin-activada', '1');
		localStorage.setItem('kin-anunciar-gestos', '1');
		localStorage.setItem('mostrar-kin', '0');
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
		vi.resetModules();
	});

	it('con mostrar-kin en 0 y voz de Kin activada, sonar calla y la muestra y el efecto suenan', async () => {
		const { sonar: reproducirSonar, sonarMuestra: reproducirMuestra } = await import('$lib/sonido/reproducir');
		expect(preferenciaAnunciosGestos()).toBe('algunos');
		expect(anunciosDeGestosHabilitados()).toBe(false);

		reproducirSonar('kin-feliz');
		reproducirSonar('listo');
		await cargarListo();
		expect(peticiones).toHaveLength(1);
		expect(peticiones[0]).toContain('/sonidos/efectos/listo.mp3');

		reproducirMuestra('kin-feliz');
		await cargarListo();
		expect(peticiones).toHaveLength(2);
		expect(peticiones[1]).toContain('/sonidos/kin/feliz-1.ogg');
	});

	it('al reactivar Kin vuelven las voces y los anuncios sin tocar las otras claves', async () => {
		const { sonar: reproducirSonar } = await import('$lib/sonido/reproducir');
		reproducirSonar('kin-feliz');
		await cargarListo();
		expect(peticiones).toHaveLength(0);

		establecerKinSeMuestra(true);
		expect(localStorage.getItem('voz-kin-activada')).toBe('1');
		expect(localStorage.getItem('kin-anunciar-gestos')).toBe('1');
		expect(anunciosDeGestosHabilitados()).toBe(true);

		reproducirSonar('kin-feliz');
		await cargarListo();
		expect(peticiones).toHaveLength(1);
		expect(peticiones[0]).toContain('/sonidos/kin/feliz');
	});
});
