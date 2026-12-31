// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
	musicaActivada,
	establecerMusicaActivada,
	volumenMusica,
	establecerVolumenMusica,
	reproducirFondo,
	pausar
} from './musica';

class ParametroFalso {
	value = 1;
	setValueAtTime(valor: number): this {
		this.value = valor;
		return this;
	}
}

class NodoFalso {
	conexiones: unknown[] = [];
	desconectado = false;

	connect(destino: unknown): this {
		this.conexiones.push(destino);
		return this;
	}

	disconnect(): void {
		this.conexiones.length = 0;
		this.desconectado = true;
	}
}

class FuenteFalsa extends NodoFalso {
	buffer: AudioBuffer | null = null;
	loop = false;
	playbackRate = new ParametroFalso();
	inicios: number[] = [];
	paradas: number[] = [];

	start(): void {
		this.inicios.push(1);
	}

	stop(): void {
		this.paradas.push(1);
	}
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
	bloqueado = false;
	currentTime = 0;
	destination = {};
	fuentes: FuenteFalsa[] = [];
	ganancias: GananciaFalso[] = [];
	reanudaciones = 0;
	suspensiones = 0;
	fallaDecodificacion = false;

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
		this.reanudaciones += 1;
		if (!this.bloqueado) this.state = 'running';
		return Promise.resolve();
	}

	suspend(): Promise<void> {
		this.suspensiones += 1;
		this.state = 'suspended';
		return Promise.resolve();
	}

	decodeAudioData(datos: unknown): Promise<AudioBuffer> {
		if (this.fallaDecodificacion) return Promise.reject(new Error('archivo roto'));
		const archivo = (datos as DatosFalso).archivo;
		return Promise.resolve(new BufferFalso(archivo) as unknown as AudioBuffer);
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
				arrayBuffer: async () => new DatosFalso(String(url).split('/').pop() ?? '')
			};
		})
	);
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

async function moduloNuevo() {
	return import('./musica');
}

async function cargarListo(): Promise<void> {
	await new Promise((resolve) => setTimeout(resolve, 0));
}

async function conFondoSonando(modulo: typeof import('./musica')): Promise<void> {
	localStorage.setItem('musica-activada', '1');
	modulo.reproducirFondo();
	await cargarListo();
}

describe('ajuste de musica', () => {
	it('activada por defecto', () => {
		expect(musicaActivada()).toBe(true);
	});

	it('apagar y prender persiste en localStorage', () => {
		establecerMusicaActivada(false);
		expect(musicaActivada()).toBe(false);
		establecerMusicaActivada(true);
		expect(musicaActivada()).toBe(true);
	});
});

describe('REQ-FS-9: la música arranca activada', () => {
	it('sin preferencia guardada devuelve true', () => {
		expect(musicaActivada()).toBe(true);
	});

	it('con "1" guardado devuelve true', () => {
		localStorage.setItem('musica-activada', '1');
		expect(musicaActivada()).toBe(true);
	});

	it('con "0" guardado devuelve false', () => {
		localStorage.setItem('musica-activada', '0');
		expect(musicaActivada()).toBe(false);
	});

	it('error de lectura devuelve el valor de fábrica sin lanzar', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('storage no disponible');
		});
		expect(() => musicaActivada()).not.toThrow();
		expect(musicaActivada()).toBe(true);
	});
});

describe('volumen de musica', () => {
	it('default 0.15 sin storage', () => {
		expect(volumenMusica()).toBe(0.15);
	});

	it('lee un valor persistido', () => {
		establecerVolumenMusica(0.42);
		expect(volumenMusica()).toBeCloseTo(0.42, 5);
	});

	it('clampa fuera de rango al persistir y al leer', () => {
		establecerVolumenMusica(-1);
		expect(volumenMusica()).toBe(0);
		establecerVolumenMusica(2);
		expect(volumenMusica()).toBe(1);
	});

	it('clampa basura persistida por una version vieja', () => {
		localStorage.setItem('volumen-musica', 'no-es-un-numero');
		expect(volumenMusica()).toBe(0.15);
		localStorage.setItem('volumen-musica', '5');
		expect(volumenMusica()).toBe(1);
		localStorage.setItem('volumen-musica', '-0.5');
		expect(volumenMusica()).toBe(0);
	});

	it('claves son independientes de las de efectos', () => {
		localStorage.setItem('sonidos-activados', '0');
		localStorage.setItem('volumen-efectos', '0.3');
		expect(musicaActivada()).toBe(true);
		expect(volumenMusica()).toBe(0.15);
		establecerMusicaActivada(false);
		establecerVolumenMusica(0.8);
		expect(localStorage.getItem('sonidos-activados')).toBe('0');
		expect(localStorage.getItem('volumen-efectos')).toBe('0.3');
	});
});

describe('contrato "nunca lanza"', () => {
	it('reproducirFondo no lanza', () => {
		expect(() => reproducirFondo()).not.toThrow();
	});

	it('reproducirFondo no lanza con musica desactivada', () => {
		establecerMusicaActivada(false);
		expect(() => reproducirFondo()).not.toThrow();
	});

	it('pausar no lanza', () => {
		expect(() => pausar()).not.toThrow();
	});

	it('establecerMusicaActivada no lanza aunque la pista falle', async () => {
		contexto.fallaDecodificacion = true;
		const modulo = await moduloNuevo();
		await conFondoSonando(modulo);
		expect(() => establecerMusicaActivada(false)).not.toThrow();
		expect(() => establecerMusicaActivada(true)).not.toThrow();
	});
});

describe('sin pedido de foco de audio', () => {
	it('el fondo y los efectos nunca crean un Audio', async () => {
		const creados = vi.fn();
		class AudioEspia {
			src = '';
			loop = false;
			preload = '';
			volume = 1;
			currentTime = 0;
			constructor() {
				creados();
			}
			addEventListener(): void {}
			play(): Promise<void> {
				return Promise.resolve();
			}
			pause(): void {}
			load(): void {}
		}
		vi.stubGlobal('Audio', AudioEspia);
		vi.resetModules();
		const musicaNueva = await import('./musica');
		const reproducirNuevo = await import('./reproducir');
		musicaNueva.establecerMusicaActivada(true);
		musicaNueva.reproducirFondo();
		musicaNueva.establecerVolumenMusica(0.5);
		reproducirNuevo.sonar('listo');
		reproducirNuevo.sonar('papelera');
		musicaNueva.callarFondo();
		musicaNueva.reproducirFondo();
		await cargarListo();
		expect(creados).not.toHaveBeenCalled();
	});
});

describe('la pista de fondo en Web Audio', () => {
	it('suena en bucle con el volumen elegido', async () => {
		localStorage.setItem('volumen-musica', '0.4');
		const modulo = await moduloNuevo();
		await conFondoSonando(modulo);
		expect(contexto.fuentes).toHaveLength(1);
		expect(contexto.fuentes[0].loop).toBe(true);
		expect(contexto.fuentes[0].buffer).not.toBeNull();
		expect(contexto.fuentes[0].inicios).toHaveLength(1);
		expect(contexto.ganancias[0].gain.value).toBeCloseTo(0.4, 5);
	});

	it('mover el volumen lo aplica en vivo a la pista que suena', async () => {
		const modulo = await moduloNuevo();
		await conFondoSonando(modulo);
		modulo.establecerVolumenMusica(0.7);
		expect(contexto.ganancias[0].gain.value).toBeCloseTo(0.7, 5);
		expect(contexto.fuentes).toHaveLength(1);
	});

	it('apagar calla y volver a encender suena sin volver a pedir el archivo', async () => {
		const modulo = await moduloNuevo();
		await conFondoSonando(modulo);
		const peticionesAntes = peticiones.length;
		modulo.establecerMusicaActivada(false);
		expect(contexto.fuentes[0].paradas).toHaveLength(1);
		modulo.establecerMusicaActivada(true);
		expect(contexto.fuentes).toHaveLength(2);
		expect(peticiones).toHaveLength(peticionesAntes);
	});

	it('cambiar de pista suelta la anterior y pide la nueva', async () => {
		const modulo = await moduloNuevo();
		await conFondoSonando(modulo);
		expect(peticiones[0]).toContain('fondo-guitarra.ogg');
		modulo.establecerPistaFondo('fondo-electronica.ogg');
		await cargarListo();
		expect(peticiones.at(-1)).toContain('fondo-electronica.ogg');
		expect(contexto.fuentes[0].paradas).toHaveLength(1);
		expect(contexto.fuentes).toHaveLength(2);
	});

	it('pistaFondo vale guitarra sin nada guardado y con un valor desconocido', async () => {
		const modulo = await moduloNuevo();
		expect(modulo.pistaFondo()).toBe('fondo-guitarra.ogg');
		localStorage.setItem('pista-fondo', 'no-existe.ogg');
		expect(modulo.pistaFondo()).toBe('fondo-guitarra.ogg');
	});

	it('un archivo que falla queda en silencio sin lanzar', async () => {
		contexto.fallaDecodificacion = true;
		const modulo = await moduloNuevo();
		await conFondoSonando(modulo);
		expect(contexto.fuentes).toHaveLength(0);
	});
});

describe('fondo callado mientras la sesion esta abierta', () => {
	let oyentes: Map<string, (evento: unknown) => void>;

	beforeEach(() => {
		oyentes = new Map();
		vi.spyOn(window, 'addEventListener').mockImplementation((tipo, fn) => {
			oyentes.set(tipo, fn as (evento: unknown) => void);
		});
	});

	it('callarFondo detiene la fuente y suelta el buffer decodificado', async () => {
		const modulo = await moduloNuevo();
		await conFondoSonando(modulo);
		const peticionesAntes = peticiones.length;
		expect(contexto.fuentes[0].buffer).not.toBeNull();

		modulo.callarFondo();
		expect(contexto.fuentes[0].paradas).toHaveLength(1);
		expect(contexto.fuentes[0].buffer).toBeNull();

		modulo.reproducirFondo();
		await cargarListo();
		expect(peticiones.length).toBe(peticionesAntes + 1);
		expect(contexto.fuentes).toHaveLength(2);
	});

	it('al volver del segundo plano sigue callado', async () => {
		const modulo = await moduloNuevo();
		await conFondoSonando(modulo);
		modulo.callarFondo();
		const fuentes = contexto.fuentes.length;

		modulo.reanudar();
		await cargarListo();
		expect(contexto.fuentes).toHaveLength(fuentes);
		expect(contexto.fuentes[0].paradas).toHaveLength(1);
	});

	it('encender la musica con el fondo callado no lo hace sonar', async () => {
		const modulo = await moduloNuevo();
		await conFondoSonando(modulo);
		modulo.callarFondo();
		const fuentes = contexto.fuentes.length;

		modulo.establecerMusicaActivada(false);
		modulo.establecerMusicaActivada(true);
		await cargarListo();
		expect(contexto.fuentes).toHaveLength(fuentes);
		expect(modulo.musicaActivada()).toBe(true);
	});

	it('cambiar la pista con el fondo callado no la hace sonar', async () => {
		const modulo = await moduloNuevo();
		await conFondoSonando(modulo);
		modulo.callarFondo();
		const fuentes = contexto.fuentes.length;

		modulo.establecerPistaFondo('fondo-electronica.ogg');
		await cargarListo();
		expect(contexto.fuentes).toHaveLength(fuentes);
		expect(modulo.pistaFondo()).toBe('fondo-electronica.ogg');
	});

	it('el primer toque con el fondo callado no lo hace sonar', async () => {
		contexto.state = 'suspended';
		contexto.bloqueado = true;
		const modulo = await moduloNuevo();
		await conFondoSonando(modulo);
		modulo.callarFondo();
		const fuentes = contexto.fuentes.length;
		expect(oyentes.size).toBeGreaterThan(0);

		contexto.bloqueado = false;
		oyentes.get('pointerdown')?.({});
		await cargarListo();
		expect(contexto.fuentes).toHaveLength(fuentes);
	});
});

describe('pausa y desbloqueo del contexto', () => {
	it('pausar suspende y reanudar reanuda sin reiniciar la pista', async () => {
		const modulo = await moduloNuevo();
		await conFondoSonando(modulo);
		const reanudaciones = contexto.reanudaciones;
		modulo.pausar();
		expect(contexto.suspensiones).toBe(1);
		modulo.reanudar();
		expect(contexto.reanudaciones).toBe(reanudaciones + 1);
		expect(contexto.fuentes).toHaveLength(1);
	});

	it('con el contexto suspendido el primer toque lo reanuda', async () => {
		contexto.state = 'suspended';
		contexto.bloqueado = true;
		const oyentes = new Map<string, (evento: unknown) => void>();
		vi.spyOn(window, 'addEventListener').mockImplementation((tipo, fn) => {
			oyentes.set(tipo, fn as (evento: unknown) => void);
		});
		const modulo = await moduloNuevo();
		await conFondoSonando(modulo);
		expect(oyentes.has('pointerdown')).toBe(true);
		expect(oyentes.has('keydown')).toBe(true);

		contexto.bloqueado = false;
		oyentes.get('pointerdown')?.({});
		expect(contexto.state).toBe('running');
		expect(contexto.reanudaciones).toBe(2);
	});
});
