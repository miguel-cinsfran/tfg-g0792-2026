// @vitest-environment jsdom
import { existsSync } from 'node:fs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
	sonar,
	sonidosActivados,
	establecerSonidos,
	establecerTemaSonidos,
	precargar,
	sonarMuestra,
	temaSonidos,
	volumenEfectos,
	establecerVolumenEfectos
} from './reproducir';
import { fijarSonido } from './catalogo';

beforeEach(() => {
	localStorage.clear();
});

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
		// Volumen 0 + on: el módulo sigue intentando reproducir a
		// volumen cero (contrato: on/off es el interruptor maestro;
		// el volumen es solo el nivel).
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

describe('sonar - asigna el volumen antes de reproducir', () => {
	// El módulo cachea un Audio por evento. Cada test usa un evento
	// distinto (y no usado por el resto del archivo) para que el spy
	// capture un Audio recién creado y no uno cacheado de un test previo.

	it('audio.volume refleja volumenEfectos() en el play', () => {
		establecerVolumenEfectos(0.37);
		const original = globalThis.Audio;
		let volumenVisto: number | null = null;
		class AudioMock {
			preload = '';
			currentTime = 0;
			volume = 0;
			play = vi.fn(() => {
				volumenVisto = this.volume;
				return Promise.resolve();
			});
			addEventListener = vi.fn();
			load = vi.fn();
		}
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		(globalThis as any).Audio = AudioMock;
		try {
			// 'sesion-completada' no aparece en otros tests de este archivo:
			// el caché lo crea de cero y captura el spy de play.
			sonar('sesion-completada');
			expect(volumenVisto).toBeCloseTo(0.37, 5);
		} finally {
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			(globalThis as any).Audio = original;
		}
	});

	it('un cambio de volumen aplica al proximo disparo', () => {
		const original = globalThis.Audio;
		const volumenesVistos: number[] = [];
		class AudioMock {
			preload = '';
			currentTime = 0;
			volume = 0;
			play = vi.fn(() => {
				volumenesVistos.push(this.volume);
				return Promise.resolve();
			});
			addEventListener = vi.fn();
			load = vi.fn();
		}
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		(globalThis as any).Audio = AudioMock;
		try {
			// 'inicio-serie' no aparece en otros tests de este archivo.
			establecerVolumenEfectos(0.5);
			sonar('inicio-serie');
			establecerVolumenEfectos(0.2);
			sonar('inicio-serie');
			expect(volumenesVistos[0]).toBeCloseTo(0.5, 5);
			expect(volumenesVistos[1]).toBeCloseTo(0.2, 5);
		} finally {
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			(globalThis as any).Audio = original;
		}
	});
});

describe('eventos nuevos del tipo EventoSonido', () => {
	// 'seleccion' y 'papelera' deben compilar como
	// EventoSonido y sonar() no debe lanzar al dispararlos (los .mp3
	// llegaron después; mientras tanto, no-op silencioso).
	it('seleccion / papelera son disparables sin lanzar', () => {
		expect(() => sonar('seleccion')).not.toThrow();
		expect(() => sonar('papelera')).not.toThrow();
	});

	it('los dos nuevos son precargables sin lanzar', () => {
		expect(() => precargar('seleccion')).not.toThrow();
		expect(() => precargar('papelera')).not.toThrow();
	});
});

describe('precargar', () => {	// El fin-descanso no suena porque es la primera reproducción de un
	// Audio "frío" en la WebView. precargar() debe
	// crear el Audio y pedir la carga sin reproducir, para que cuando
	// termine el descanso (segundos después) ya esté caliente.

	it('no lanza sin archivo de audio (contrato no-op)', () => {
		expect(() => precargar('fin-descanso')).not.toThrow();
	});

	it('no lanza con sonidos desactivados', () => {
		establecerSonidos(false);
		expect(() => precargar('fin-descanso')).not.toThrow();
	});

	it('llama a Audio() y a load() del elemento cacheado', () => {
		const loadSpy = vi.fn();
		// Forzamos al spy: el módulo cachea un Audio por evento. Al
		// pedir precargar de un evento NUEVO (no tocado por tests previos),
		// debe crear el Audio y llamar a load().
		const original = globalThis.Audio;
		class AudioMock {
			preload = '';
			currentTime = 0;
			play = vi.fn(() => Promise.resolve());
			addEventListener = vi.fn();
			load = loadSpy;
		}
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		(globalThis as any).Audio = AudioMock;
		try {
			// 'logro' no aparece en otros tests de este archivo: el caché
			// lo crea de cero y debe llamar a .load() como parte de la
			// precarga.
			precargar('logro');
			expect(loadSpy).toHaveBeenCalled();
		} finally {
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			(globalThis as any).Audio = original;
		}
	});
});

describe('sonar respeta el catálogo y el tema', () => {
	// Cada test usa eventos que no tocan otros tests del archivo: el
	// módulo cachea un Audio por tema y evento.
	function instalarAudio() {
		const vistos: { src: string; plays: number }[] = [];
		const original = globalThis.Audio;
		class AudioMock {
			preload = '';
			currentTime = 0;
			volume = 0;
			src: string;
			play = vi.fn(() => {
				const propio = vistos.find((v) => v.src === this.src);
				if (propio) propio.plays++;
				return Promise.resolve();
			});
			addEventListener = vi.fn();
			load = vi.fn();
			constructor(src: string) {
				this.src = src;
				vistos.push({ src, plays: 0 });
			}
		}
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		(globalThis as any).Audio = AudioMock;
		return {
			vistos,
			restaurar: () => {
				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				(globalThis as any).Audio = original;
			}
		};
	}

	it('no suena con la entrada apagada aunque el interruptor esté encendido', () => {
		fijarSonido('inicio-serie', false);
		const { vistos, restaurar } = instalarAudio();
		try {
			sonar('inicio-serie');
			expect(vistos.every((v) => v.plays === 0)).toBe(true);
		} finally {
			restaurar();
		}
	});

	it('suena con la entrada encendida y arma la ruta con efectos de fábrica', () => {
		const { vistos, restaurar } = instalarAudio();
		try {
			sonar('aviso-descanso');
			expect(vistos.length).toBe(1);
			expect(vistos[0].plays).toBe(1);
			expect(vistos[0].src).toContain('/sonidos/efectos/aviso-descanso.mp3');
		} finally {
			restaurar();
		}
	});

	it('arma la ruta con el tema elegido', () => {
		establecerTemaSonidos('tonos');
		expect(temaSonidos()).toBe('tonos');
		const { vistos, restaurar } = instalarAudio();
		try {
			sonar('mitad-tiempo');
			expect(vistos.length).toBe(1);
			expect(vistos[0].src).toContain('/sonidos/tonos/mitad-tiempo.mp3');
		} finally {
			restaurar();
		}
	});

	it('tic y tac callan cuando reloj está apagado', () => {
		fijarSonido('tic', false);
		const { vistos, restaurar } = instalarAudio();
		try {
			sonar('tic');
			sonar('tac');
			expect(vistos.every((v) => v.plays === 0)).toBe(true);
		} finally {
			restaurar();
		}
	});

	it('sonarMuestra suena con el interruptor general apagado', () => {
		establecerSonidos(false);
		const { vistos, restaurar } = instalarAudio();
		try {
			sonarMuestra('listo');
			expect(vistos.length).toBe(1);
			expect(vistos[0].plays).toBe(1);
			expect(vistos[0].src).toContain('/sonidos/efectos/listo.mp3');
		} finally {
			restaurar();
		}
	});

	it('sonarMuestra suena con la entrada apagada', () => {
		fijarSonido('dolor-registrado', false);
		const { vistos, restaurar } = instalarAudio();
		try {
			sonarMuestra('dolor-registrado');
			expect(vistos.length).toBe(1);
			expect(vistos[0].plays).toBe(1);
		} finally {
			restaurar();
		}
	});
});

describe('la muestra de los golpes de entrenamiento', () => {
	function instalarAudio() {
		const reproducidos: string[] = [];
		const creados: string[] = [];
		const original = globalThis.Audio;
		class AudioMock {
			src: string;
			play = vi.fn(() => {
				reproducidos.push(this.src);
				return Promise.resolve();
			});
			addEventListener = vi.fn();
			load = vi.fn();
			constructor(src: string) {
				this.src = src;
				creados.push(src);
			}
		}
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		(globalThis as any).Audio = AudioMock;
		return {
			reproducidos,
			creados,
			restaurar: () => {
				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				(globalThis as any).Audio = original;
			}
		};
	}

	it.each([
		['largada', 'golpes/empezar.mp3'],
		['repeticion', 'golpes/bombo.ogg'],
		['serie-completada', 'golpes/terminar.ogg']
	] as const)('%s suena %s con ambos temas, se carga una sola vez y el archivo existe', (evento, archivo) => {
		const { reproducidos, creados, restaurar } = instalarAudio();
		try {
			sonarMuestra(evento, 'efectos');
			sonarMuestra(evento, 'tonos');
			expect(reproducidos).toHaveLength(2);
			for (const src of reproducidos) {
				expect(src).toContain(`/sonidos/${archivo}`);
			}
			expect(creados).toHaveLength(1);
			expect(existsSync(`static/sonidos/${archivo}`)).toBe(true);
		} finally {
			restaurar();
		}
	});

	it('listo con tonos sale de la carpeta del tema elegido', () => {
		const { reproducidos, restaurar } = instalarAudio();
		try {
			sonarMuestra('listo', 'tonos');
			expect(reproducidos).toHaveLength(1);
			expect(reproducidos[0]).toContain('/sonidos/tonos/listo.mp3');
		} finally {
			restaurar();
		}
	});
});
