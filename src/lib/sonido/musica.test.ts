// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
	musicaActivada,
	establecerMusicaActivada,
	volumenMusica,
	establecerVolumenMusica,
	reproducirFondo,
	reproducirSesion,
	pausar
} from './musica';

beforeEach(() => {
	localStorage.clear();
	vi.restoreAllMocks();
});

// En jsdom `Audio` existe como constructor pero `play()` no hace nada
// útil. El módulo reusa UN Audio entre tests; lo reseteamos
// reseteando el flag de "Audio no definido" simulando. Como no
// podemos resetear la variable de módulo `audio` desde afuera sin
// exportarla, cada test usa un evento que no se cacheó antes o un
// spy sobre `play()` del Audio que el módulo va a crear.
//
// Para que el spy funcione, el módulo debe CREAR un Audio nuevo
// (caché interno vacío). Como `audio` es module-scoped, la primera
// vez que cualquier consumidor llame `audioLazy()` se crea. Los
// tests con spy activan la música antes (`establecerMusicaActivada(true)`):
// por defecto está apagada y `reproducirFondo()` sola no crea el
// Audio. Reinstalamos el mock antes de cada uno.

describe('ajuste de musica', () => {
	it('apagada por defecto', () => {
		expect(musicaActivada()).toBe(false);
	});

	it('apagar y prender persiste en localStorage', () => {
		establecerMusicaActivada(false);
		expect(musicaActivada()).toBe(false);
		establecerMusicaActivada(true);
		expect(musicaActivada()).toBe(true);
	});
});

describe('REQ-FS-9: la música arranca apagada', () => {
	it('sin preferencia guardada devuelve false', () => {
		expect(musicaActivada()).toBe(false);
	});

	it('con "1" guardado devuelve true', () => {
		localStorage.setItem('musica-activada', '1');
		expect(musicaActivada()).toBe(true);
	});

	it('con "0" guardado devuelve false', () => {
		localStorage.setItem('musica-activada', '0');
		expect(musicaActivada()).toBe(false);
	});

	it('error de lectura devuelve false sin lanzar', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('storage no disponible');
		});
		expect(() => musicaActivada()).not.toThrow();
		expect(musicaActivada()).toBe(false);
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
		// Las claves de música (musica-activada, volumen-musica) no
		// deben pisar las de efectos (sonidos-activados, volumen-efectos).
		localStorage.setItem('sonidos-activados', '0');
		localStorage.setItem('volumen-efectos', '0.3');
		expect(musicaActivada()).toBe(false);
		expect(volumenMusica()).toBe(0.15);
		establecerMusicaActivada(false);
		establecerVolumenMusica(0.8);
		expect(localStorage.getItem('sonidos-activados')).toBe('0');
		expect(localStorage.getItem('volumen-efectos')).toBe('0.3');
	});
});

describe('contrato "nunca lanza"', () => {
	// jsdom tiene Audio pero los .mp3 no existen: la cadena crear
	// Audio + asignar src + play() debe no romper. Es el mismo
	// contrato que `sonar()` en reproducir.ts.

	it('reproducirFondo no lanza', () => {
		expect(() => reproducirFondo()).not.toThrow();
	});

	it('reproducirSesion no lanza', () => {
		expect(() => reproducirSesion()).not.toThrow();
	});

	it('reproducir* no lanza con musica desactivada', () => {
		establecerMusicaActivada(false);
		expect(() => reproducirFondo()).not.toThrow();
		expect(() => reproducirSesion()).not.toThrow();
	});

	it('pausar no lanza', () => {
		expect(() => pausar()).not.toThrow();
	});

	it('establecerMusicaActivada no lanza aunque el Audio falle', () => {
		// No hay forma fácil de hacer que `new Audio()` tire en jsdom
		// sin redefinir la global. El test cubre el camino común:
		// tras un reproducir fallido, el toggle sigue funcionando.
		reproducirFondo();
		expect(() => establecerMusicaActivada(false)).not.toThrow();
		expect(() => establecerMusicaActivada(true)).not.toThrow();
	});
});

describe('volumen en vivo al elemento', () => {
	// Cuando ya hay un Audio creado, un cambio de volumen debe
	// aplicarse al `audio.volume` del elemento (para que el
	// deslizador de UI tenga feedback inmediato). jsdom no nos da
	// una API limpia para acceder al `audio` interno del módulo
	// (no lo exportamos a propósito: la abstracción es la API, no
	// el elemento). Probamos el efecto observable: tras cambiar el
	// volumen, una nueva llamada que use el Audio (reproducirFondo
	// con música activada) no rompe, y el volumen persiste.

	it('cambiar el volumen tras haber reproducido no rompe', () => {
		establecerMusicaActivada(true);
		reproducirFondo();
		expect(() => establecerVolumenMusica(0.8)).not.toThrow();
		expect(volumenMusica()).toBeCloseTo(0.8, 5);
		expect(() => reproducirFondo()).not.toThrow();
	});

	it('volumen 0 es valido (no es lo mismo que musica desactivada)', () => {
		// Volumen 0 + on: el módulo sigue intentando reproducir a
		// volumen cero. Es la diferencia entre "nivel" y "on/off",
		// mismo criterio que `volumenEfectos`.
		establecerMusicaActivada(true);
		establecerVolumenMusica(0);
		expect(musicaActivada()).toBe(true);
		expect(volumenMusica()).toBe(0);
		expect(() => reproducirFondo()).not.toThrow();
	});
});

describe('fallback sesion -> fondo', () => {
	// Cuando el .mp3 de sesión no existe, el Audio emite 'error' y
	// el módulo revierte a fondo. No podemos disparar el evento
	// 'error' del Audio real de jsdom con un mock simple sin tocar
	// la abstracción; lo que SÍ probamos es que reproducirSesion
	// con música activada no rompe, y que llamar reproducirFondo
	// inmediatamente después tampoco.

	it('reproducirSesion seguido de reproducirFondo no rompe', () => {
		establecerMusicaActivada(true);
		expect(() => reproducirSesion()).not.toThrow();
		expect(() => reproducirFondo()).not.toThrow();
		expect(() => reproducirSesion()).not.toThrow();
		expect(() => reproducirFondo()).not.toThrow();
	});
});

// jsdom no implementa la política de autoplay, así que `play()` no
// rechaza por gesto del usuario: el listener de desbloqueo queda
// sin dispararse nunca en estos tests. Lo que SÍ cubrimos es que
// el módulo no registra listeners espurios cuando el play funciona
// (no se dispara el catch). El escenario real de "autoplay
// bloqueado" requiere un navegador headless o un mock del
// play() que rechace: lo dejamos como documentado y fuera de los
// tests unitarios por fragilidad (jsdom + WebView no son
// representativos del comportamiento de producción del autoplay).

afterEach(() => {
	// Limpiar el Audio module-scoped para que cada test empiece
	// desde un estado conocido. Como `audio` no se exporta, usamos
	// el único efecto observable: el listener de desbloqueo nunca
	// se registró (porque play() no rechazó en jsdom). Si en algún
	// test futuro se mockea Audio para que rechace, se deberá
	// exportar un reset de prueba o usar un evento único por test.
	// Documentado en el módulo.
	vi.restoreAllMocks();
});

describe('pistas y src del elemento Audio', () => {
	let creados: { src: string }[] = [];

	class AudioFalso {
		src = '';
		loop = false;
		preload = '';
		volume = 1;

		constructor() {
			creados.push(this);
		}

		addEventListener(): void {}

		play(): Promise<void> {
			return Promise.resolve();
		}

		pause(): void {}
	}

	beforeEach(() => {
		creados = [];
		vi.stubGlobal('Audio', AudioFalso);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	async function moduloNuevo() {
		vi.resetModules();
		return import('./musica');
	}

	it('reproducirSesion con random en 0 pone la primera pista de sesion', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		const modulo = await moduloNuevo();
		modulo.establecerMusicaActivada(true);
		modulo.reproducirSesion();

		expect(creados).toHaveLength(1);
		expect(creados[0].src).toContain('sesion-lofi.ogg');
	});

	it('reproducirSesion con random en 0,99 pone la ultima pista de sesion', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0.99);
		const modulo = await moduloNuevo();
		modulo.establecerMusicaActivada(true);
		modulo.reproducirSesion();

		expect(creados[0].src).toContain('sesion-prog-house.ogg');
	});

	it('dos llamadas con valores distintos cambian el src', async () => {
		vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0.99);
		const modulo = await moduloNuevo();
		modulo.establecerMusicaActivada(true);
		modulo.reproducirSesion();
		const primero = creados[0].src;

		modulo.reproducirSesion();

		expect(creados[0].src).not.toBe(primero);
		expect(creados[0].src).toContain('sesion-prog-house.ogg');
	});

	it('pistaFondo vale guitarra sin nada guardado y con un valor desconocido', async () => {
		const modulo = await moduloNuevo();
		expect(modulo.pistaFondo()).toBe('fondo-guitarra.ogg');

		localStorage.setItem('pista-fondo', 'no-existe.ogg');
		expect(modulo.pistaFondo()).toBe('fondo-guitarra.ogg');
	});

	it('establecerPistaFondo cambia el src con el fondo sonando', async () => {
		const modulo = await moduloNuevo();
		modulo.establecerMusicaActivada(true);
		modulo.reproducirFondo();
		expect(creados[0].src).toContain('fondo-guitarra.ogg');

		modulo.establecerPistaFondo('fondo-electronica.ogg');

		expect(creados[0].src).toContain('fondo-electronica.ogg');
		expect(modulo.pistaFondo()).toBe('fondo-electronica.ogg');
	});

	it('establecerPistaFondo no toca la pista de sesion', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		const modulo = await moduloNuevo();
		modulo.establecerMusicaActivada(true);
		modulo.reproducirSesion();
		const antes = creados[0].src;

		modulo.establecerPistaFondo('fondo-electronica.ogg');

		expect(creados[0].src).toBe(antes);
		expect(modulo.pistaFondo()).toBe('fondo-electronica.ogg');
	});

	it('prender la musica durante la sesion suena la pista de sesion al instante', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		const modulo = await moduloNuevo();
		modulo.reproducirSesion();
		expect(creados).toHaveLength(0);

		modulo.establecerMusicaActivada(true);

		expect(creados).toHaveLength(1);
		expect(creados[0].src).toContain('sesion-lofi.ogg');
	});
});
