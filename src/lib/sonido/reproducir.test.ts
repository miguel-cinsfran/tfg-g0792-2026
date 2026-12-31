// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
	sonar,
	sonidosActivados,
	establecerSonidos,
	precargar,
	volumenEfectos,
	establecerVolumenEfectos
} from './reproducir';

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
	currentTime = 0;
	destination = {};
	fuentes: FuenteFalsa[] = [];
	ganancias: GananciaFalso[] = [];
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
		this.state = 'running';
		return Promise.resolve();
	}

	suspend(): Promise<void> {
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

async function modulos() {
	vi.resetModules();
	return {
		reproducir: await import('./reproducir'),
		catalogo: await import('./catalogo')
	};
}

async function cargarListo(): Promise<void> {
	await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('ajuste de sonidos', () => {
	it('activados por defecto', () => {
		expect(sonidosActivados()).toBe(true);
	});

	it('apagar y prender persiste en localStorage', () => {
		establecerSonidos(false);
		expect(sonidosActivados()).toBe(false);
		establecerSonidos(true);
		expect(sonidosActivados()).toBe(true);
	});
});

describe('volumen de efectos', () => {
	it('default 1 sin storage', () => {
		expect(volumenEfectos()).toBe(1);
	});

	it('lee un valor persistido', () => {
		establecerVolumenEfectos(0.42);
		expect(volumenEfectos()).toBeCloseTo(0.42, 5);
	});

	it('clampa fuera de rango al persistir y al leer', () => {
		establecerVolumenEfectos(-1);
		expect(volumenEfectos()).toBe(0);
		establecerVolumenEfectos(2);
		expect(volumenEfectos()).toBe(1);
	});

	it('clampa basura persistida por una version vieja', () => {
		localStorage.setItem('volumen-efectos', 'no-es-un-numero');
		expect(volumenEfectos()).toBe(1);
		localStorage.setItem('volumen-efectos', '5');
		expect(volumenEfectos()).toBe(1);
		localStorage.setItem('volumen-efectos', '-0.5');
		expect(volumenEfectos()).toBe(0);
	});

	it('establecerVolumenEfectos(0) no es lo mismo que sonidos desactivados', () => {
		establecerSonidos(true);
		establecerVolumenEfectos(0);
		expect(sonidosActivados()).toBe(true);
		expect(volumenEfectos()).toBe(0);
	});
});

describe('sonar', () => {
	it('no lanza sin archivo de audio (contrato no-op)', () => {
		expect(() => sonar('inicio-app')).not.toThrow();
	});

	it('no lanza con sonidos desactivados', () => {
		establecerSonidos(false);
		expect(() => sonar('cambio-pestania')).not.toThrow();
	});
});

describe('sonar - eventos del reloj tic-tac', () => {
	it(`sonar('tic') no lanza (contrato no-op)`, () => {
		expect(() => sonar('tic')).not.toThrow();
	});

	it(`sonar('tac') no lanza (contrato no-op)`, () => {
		expect(() => sonar('tac')).not.toThrow();
	});

	it(`sonar('tic') y sonar('tac') no lanzan con sonidos desactivados`, () => {
		establecerSonidos(false);
		expect(() => sonar('tic')).not.toThrow();
		expect(() => sonar('tac')).not.toThrow();
	});

	it(`sonar('tic') y sonar('tac') son eventos distintos y se pueden llamar en secuencia sin error`, () => {
		expect(() => {
			sonar('tic');
			sonar('tac');
			sonar('tic');
		}).not.toThrow();
	});
});

describe('sonar - volumen del momento del disparo', () => {
	it('la ganancia refleja volumenEfectos() al sonar', async () => {
		localStorage.setItem('volumen-efectos', '0.37');
		const { reproducir } = await modulos();
		reproducir.sonar('sesion-completada');
		await cargarListo();
		expect(contexto.ganancias).toHaveLength(1);
		expect(contexto.ganancias[0].gain.value).toBeCloseTo(0.37, 5);
	});

	it('un cambio de volumen aplica al proximo disparo', async () => {
		const { reproducir } = await modulos();
		reproducir.establecerVolumenEfectos(0.5);
		reproducir.sonar('inicio-serie');
		await cargarListo();
		reproducir.establecerVolumenEfectos(0.2);
		reproducir.sonar('inicio-serie');
		await cargarListo();
		expect(contexto.ganancias).toHaveLength(2);
		expect(contexto.ganancias[0].gain.value).toBeCloseTo(0.5, 5);
		expect(contexto.ganancias[1].gain.value).toBeCloseTo(0.2, 5);
	});
});

describe('sonar - fuentes por ruta', () => {
	it('dos efectos distintos suenan a la vez', async () => {
		const { reproducir } = await modulos();
		reproducir.sonar('inicio-serie');
		reproducir.sonar('aviso-descanso');
		await cargarListo();
		expect(contexto.fuentes).toHaveLength(2);
		expect(contexto.fuentes.every((fuente) => fuente.inicios.length === 1)).toBe(true);
		expect(contexto.fuentes.every((fuente) => fuente.paradas.length === 0)).toBe(true);
	});

	it('el mismo efecto disparado de nuevo corta al anterior', async () => {
		const { reproducir } = await modulos();
		reproducir.sonar('listo');
		await cargarListo();
		reproducir.sonar('listo');
		await cargarListo();
		expect(contexto.fuentes).toHaveLength(2);
		expect(contexto.fuentes[0].paradas).toHaveLength(1);
		expect(contexto.fuentes[1].paradas).toHaveLength(0);
		expect(peticiones).toHaveLength(1);
	});

	it('un archivo que falla queda en silencio y no se vuelve a pedir', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async (url: string) => {
				peticiones.push(String(url));
				return { ok: false, arrayBuffer: async () => new DatosFalso('') };
			})
		);
		const { reproducir } = await modulos();
		reproducir.sonar('racha');
		await cargarListo();
		reproducir.sonar('racha');
		await cargarListo();
		expect(peticiones).toHaveLength(1);
		expect(contexto.fuentes).toHaveLength(0);
	});

	it('un archivo que no decodifica queda en silencio y no se vuelve a pedir', async () => {
		contexto.fallaDecodificacion = true;
		const { reproducir } = await modulos();
		reproducir.sonar('logro');
		await cargarListo();
		reproducir.sonar('logro');
		await cargarListo();
		expect(peticiones).toHaveLength(1);
		expect(contexto.fuentes).toHaveLength(0);
	});
});

describe('eventos nuevos del tipo EventoSonido', () => {
	it('seleccion / papelera son disparables sin lanzar', async () => {
		const { reproducir } = await modulos();
		expect(() => reproducir.sonar('seleccion')).not.toThrow();
		expect(() => reproducir.sonar('papelera')).not.toThrow();
	});

	it('los dos nuevos son precargables sin lanzar', async () => {
		const { reproducir } = await modulos();
		expect(() => reproducir.precargar('seleccion')).not.toThrow();
		expect(() => reproducir.precargar('papelera')).not.toThrow();
	});
});

describe('precargar', () => {
	it('decodifica y guarda en caché sin sonar', async () => {
		const { reproducir } = await modulos();
		reproducir.precargar('fin-descanso');
		await cargarListo();
		expect(peticiones).toHaveLength(1);
		expect(peticiones[0]).toContain('/sonidos/efectos/fin-descanso.mp3');
		expect(contexto.fuentes).toHaveLength(0);
		reproducir.precargar('fin-descanso');
		await cargarListo();
		expect(peticiones).toHaveLength(1);
	});

	it('no lanza con sonidos desactivados', () => {
		establecerSonidos(false);
		expect(() => precargar('fin-descanso')).not.toThrow();
	});
});

describe('sonar respeta el catálogo y el tema', () => {
	it('no suena con la entrada apagada aunque el interruptor esté encendido', async () => {
		const { reproducir, catalogo } = await modulos();
		catalogo.fijarSonido('inicio-serie', false);
		reproducir.sonar('inicio-serie');
		await cargarListo();
		expect(peticiones).toHaveLength(0);
	});

	it('suena con la entrada encendida y arma la ruta con efectos de fábrica', async () => {
		const { reproducir } = await modulos();
		reproducir.sonar('aviso-descanso');
		await cargarListo();
		expect(peticiones).toHaveLength(1);
		expect(peticiones[0]).toContain('/sonidos/efectos/aviso-descanso.mp3');
		expect(contexto.fuentes[0].inicios).toHaveLength(1);
	});

	it('arma la ruta con el tema elegido', async () => {
		const { reproducir } = await modulos();
		reproducir.establecerTemaSonidos('tonos');
		expect(reproducir.temaSonidos()).toBe('tonos');
		reproducir.sonar('mitad-tiempo');
		await cargarListo();
		expect(peticiones[0]).toContain('/sonidos/tonos/mitad-tiempo.mp3');
	});

	it('tic y tac callan cuando reloj está apagado', async () => {
		const { reproducir, catalogo } = await modulos();
		catalogo.fijarSonido('tic', false);
		reproducir.sonar('tic');
		reproducir.sonar('tac');
		await cargarListo();
		expect(peticiones).toHaveLength(0);
	});

	it('sonarMuestra suena con el interruptor general apagado', async () => {
		const { reproducir } = await modulos();
		reproducir.establecerSonidos(false);
		reproducir.sonarMuestra('listo');
		await cargarListo();
		expect(peticiones).toHaveLength(1);
		expect(peticiones[0]).toContain('/sonidos/efectos/listo.mp3');
		expect(contexto.fuentes[0].inicios).toHaveLength(1);
	});

	it('sonarMuestra suena con la entrada apagada', async () => {
		const { reproducir, catalogo } = await modulos();
		catalogo.fijarSonido('dolor-registrado', false);
		reproducir.sonarMuestra('dolor-registrado');
		await cargarListo();
		expect(contexto.fuentes[0].inicios).toHaveLength(1);
	});
});

describe('la muestra de los golpes de entrenamiento', () => {
	it.each([
		['largada', 'golpes/empezar.mp3'],
		['repeticion', 'golpes/bombo.ogg'],
		['serie-completada', 'golpes/terminar.ogg']
	] as const)('%s suena %s con ambos temas y se carga una sola vez', async (evento, archivo) => {
		const { reproducir } = await modulos();
		reproducir.sonarMuestra(evento, 'efectos');
		await cargarListo();
		reproducir.sonarMuestra(evento, 'tonos');
		await cargarListo();
		expect(peticiones).toHaveLength(1);
		expect(peticiones[0]).toContain(`/sonidos/${archivo}`);
		expect(contexto.fuentes).toHaveLength(2);
	});

	it('listo con tonos sale de la carpeta del tema elegido', async () => {
		const { reproducir } = await modulos();
		reproducir.sonarMuestra('listo', 'tonos');
		await cargarListo();
		expect(peticiones[0]).toContain('/sonidos/tonos/listo.mp3');
	});
});

describe('voz de Kin e independencia de los efectos', () => {
	it('con efectos apagados y voz de Kin activada suena kin-inicio y no listo', async () => {
		localStorage.setItem('sonidos-activados', '0');
		localStorage.setItem('voz-kin-activada', '1');
		const { reproducir } = await modulos();
		reproducir.sonar('kin-inicio');
		reproducir.sonar('listo');
		await cargarListo();

		expect(peticiones).toHaveLength(1);
		expect(peticiones[0]).toContain('/sonidos/kin/inicio');
		expect(contexto.fuentes).toHaveLength(1);
	});

	it('con voz de Kin apagada y efectos encendidos suena listo y no kin-inicio', async () => {
		localStorage.setItem('sonidos-activados', '1');
		localStorage.setItem('voz-kin-activada', '0');
		const { reproducir } = await modulos();
		reproducir.sonar('kin-inicio');
		reproducir.sonar('listo');
		await cargarListo();

		expect(peticiones).toHaveLength(1);
		expect(peticiones[0]).toContain('/sonidos/efectos/listo.mp3');
		expect(contexto.fuentes).toHaveLength(1);
	});

	it('cada evento suena con su propio volumen, distintos entre sí', async () => {
		localStorage.setItem('volumen-efectos', '0.35');
		localStorage.setItem('volumen-voz-kin', '0.8');
		const { reproducir } = await modulos();
		reproducir.sonar('listo');
		await cargarListo();
		reproducir.sonar('kin-inicio');
		await cargarListo();

		expect(contexto.ganancias).toHaveLength(2);
		expect(contexto.ganancias[0].gain.value).toBeCloseTo(0.35, 5);
		expect(contexto.ganancias[1].gain.value).toBeCloseTo(0.8, 5);
	});

	it('sonarMuestra de una voz suena con el volumen de Kin y el interruptor apagado', async () => {
		localStorage.setItem('sonidos-activados', '0');
		localStorage.setItem('voz-kin-activada', '0');
		localStorage.setItem('volumen-voz-kin', '0.6');
		const { reproducir } = await modulos();
		reproducir.sonarMuestra('kin-feliz');
		await cargarListo();

		expect(contexto.ganancias).toHaveLength(1);
		expect(contexto.ganancias[0].gain.value).toBeCloseTo(0.6, 5);
	});
});

describe('una sola voz de Kin', () => {
	it('dos voces distintas de Kin: la segunda corta a la primera', async () => {
		const { reproducir } = await modulos();
		reproducir.sonar('kin-inicio');
		await cargarListo();
		reproducir.sonar('kin-feliz');
		await cargarListo();

		expect(contexto.fuentes).toHaveLength(2);
		expect(contexto.fuentes[0].paradas).toHaveLength(1);
		expect(contexto.fuentes[1].paradas).toHaveLength(0);
	});

	it('el bastón no corta una voz de Kin', async () => {
		const { reproducir } = await modulos();
		reproducir.sonar('kin-inicio');
		await cargarListo();
		reproducir.sonar('kin-baston');
		await cargarListo();

		expect(contexto.fuentes).toHaveLength(2);
		expect(contexto.fuentes.every((fuente) => fuente.inicios.length === 1)).toBe(true);
		expect(contexto.fuentes.every((fuente) => fuente.paradas.length === 0)).toBe(true);
	});

	it('una voz de Kin no corta el bastón', async () => {
		const { reproducir } = await modulos();
		reproducir.sonar('kin-baston');
		await cargarListo();
		reproducir.sonar('kin-inicio');
		await cargarListo();

		expect(contexto.fuentes).toHaveLength(2);
		expect(contexto.fuentes.every((fuente) => fuente.inicios.length === 1)).toBe(true);
		expect(contexto.fuentes.every((fuente) => fuente.paradas.length === 0)).toBe(true);
	});

	it('sonarMuestra de una voz comparte el canal de las voces de Kin', async () => {
		const { reproducir } = await modulos();
		reproducir.sonarMuestra('kin-feliz');
		await cargarListo();
		reproducir.sonar('kin-inicio');
		await cargarListo();

		expect(contexto.fuentes).toHaveLength(2);
		expect(contexto.fuentes[0].paradas).toHaveLength(1);
		expect(contexto.fuentes[1].paradas).toHaveLength(0);
	});
});
