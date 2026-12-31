// @vitest-environment jsdom
//
// La musica de la pantalla de sesion: pista de sesion al entrar, fondo
// al salir y el control de atenuar como ultimo boton cuando esta activada.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { ejercicioBase } from '$lib/../../tests/fixtures/ejercicio-base';
import { aplicarSerieCompletada } from '$lib/motor/serie';
import { establecerCatalogo } from '$lib/catalogo/estado';
import type { SesionEnCurso } from '$lib/motor/schema';

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	sesionActual: null as SesionEnCurso | null,
	musicaActivada: false,
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	vibrarMock: vi.fn(),
	callarFondoMock: vi.fn(),
	reproducirFondoMock: vi.fn(),
	ponerCancionMock: vi.fn(),
	establecerMusicaActivadaMock: vi.fn(),
	obtenerSesionEnCursoMock: vi.fn(),
	obtenerHistorialMock: vi.fn()
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args)
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
	base: ''
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args),
	anunciarAssertive: (...args: unknown[]) => estadoMock.anunciarAssertiveMock(...args)
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args),
	precargar: () => {}, sonidosActivados: () => false
}));

vi.mock('$lib/sonido/musica', async (importOriginal) => {
	const mod = await importOriginal<typeof import('$lib/sonido/musica')>();
	return {
		...mod,
		callarFondo: (...args: unknown[]) => estadoMock.callarFondoMock(...args),
		reproducirFondo: (...args: unknown[]) => estadoMock.reproducirFondoMock(...args),
		musicaActivada: () => estadoMock.musicaActivada,
		establecerMusicaActivada: (...args: unknown[]) => {
			estadoMock.establecerMusicaActivadaMock(...args);
			estadoMock.musicaActivada = args[0] === true;
			localStorage.setItem('musica-activada', estadoMock.musicaActivada ? '1' : '0');
		}
	};
});

vi.mock('$lib/sonido/mesa', () => ({
	mesa: {
		encender: async () => {},
		apagar: () => {},
		dormir: () => {},
		despertar: () => {},
		golpe: () => {},
		cancelarGolpes: () => {},
		cargarCancion: async () => true,
		ponerCancion: (...args: unknown[]) => {
			estadoMock.ponerCancionMock(...args);
			return true;
		},
		segundoDeCancion: () => null,
		atenuarCancion: () => {},
		quitarCancion: () => {}
	}
}));

vi.mock('$lib/haptica/vibrar', () => ({
	vibrar: (...args: unknown[]) => estadoMock.vibrarMock(...args)
}));

vi.mock('$lib/errores/anunciar', () => ({ anunciarError: vi.fn() }));

vi.mock('$lib/db/perfil', () => ({
	obtenerPerfil: () => Promise.resolve(estadoMock.perfil)
}));

vi.mock('$lib/db/estado', () => ({
	obtenerEstadosTodos: () => Promise.resolve([]),
	bloquearEjercicio: () => Promise.resolve(),
	ampliarBloqueo: () => Promise.resolve(),
	guardarEstado: () => Promise.resolve()
}));

vi.mock('$lib/motor/progresion', () => ({
	progresar: () => ({ tipo: 'extremo' }),
	retroceder: () => ({ tipo: 'extremo' })
}));

vi.mock('$lib/motor/progresion-sugerida', () => ({
	evaluarProgresionesSugeridas: () => [],
	evaluarSugerenciasDeCierre: () => []
}));

vi.mock('$lib/db/sesiones', () => ({
	obtenerHistorial: (...args: unknown[]) => estadoMock.obtenerHistorialMock(...args),
}));

vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: (...args: unknown[]) => estadoMock.obtenerSesionEnCursoMock(...args),
	borrarSesionEnCurso: () => Promise.resolve()
}));

vi.mock('$lib/stores/sesion.svelte', () => ({
	obtenerSesion: () => estadoMock.sesionActual,
	comenzar: () => {},
	restaurar: () => {},
	completarSerie: (...a: unknown[]) => {
		if (estadoMock.sesionActual) {
			Object.assign(estadoMock.sesionActual, aplicarSerieCompletada(
				estadoMock.sesionActual, a[0] as number, a[1] as number | null, a[2] as number,
			));
		}
	},
	corregirUltimaSerie: () => {},
	siguienteEjercicio: () => {},
	omitirEjercicio: () => {},
	registrarDolor: () => Promise.resolve(),
	corregirDolor: () => Promise.resolve(),
	sustituir: () => {},
	cancelar: () => {},
	descartar: () => {},
	cerrar: async () => ({})
}));

vi.mock('$lib/motor/generador', () => ({
	generarSesion: () => ({ plan: [], patrones_sin_pool: [] })
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

function sesionReps(series: number): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: Date.now(),
		plan: [{ ejercicio_id: 'ej-a', series, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 }],
		indice_ejercicio: 0,
		indice_serie: 0,
		ejecutados: [],
		cancelada_por_dolor: false,
	};
}

describe('musica en la pantalla de sesion', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
		vi.useFakeTimers();
		localStorage.clear();
		estadoMock.perfil = perfilBase();
		estadoMock.sesionActual = null;
		estadoMock.musicaActivada = false;
		for (const mock of [
			estadoMock.gotoMock,
			estadoMock.sonarMock,
			estadoMock.anunciarPoliteMock,
			estadoMock.anunciarAssertiveMock,
			estadoMock.vibrarMock,
			estadoMock.callarFondoMock,
			estadoMock.reproducirFondoMock,
			estadoMock.ponerCancionMock,
			estadoMock.establecerMusicaActivadaMock,
		]) {
			mock.mockReset();
		}
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
		localStorage.clear();
		vi.useRealTimers();
	});

	async function montar(modo: string, series: number): Promise<void> {
		localStorage.setItem('modo-sesion', modo);
		establecerCatalogo([ejercicioBase({ id: 'ej-a', nombre: 'Sentadilla de prueba' })]);
		estadoMock.sesionActual = sesionReps(series);
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.advanceTimersByTimeAsync(0);
		flushSync();
	}

	function ultimoBoton(): HTMLButtonElement {
		const botones = Array.from(document.body.querySelectorAll('button'));
		expect(botones.length).toBeGreaterThan(0);
		return botones[botones.length - 1] as HTMLButtonElement;
	}

	it('en manual y EJERCICIO con música activada, Atenuar música es el último botón y no está Música', async () => {
		estadoMock.musicaActivada = true;
		await montar('manual', 3);

		expect(ultimoBoton().getAttribute('role')).toBe('switch');
		expect(ultimoBoton().getAttribute('aria-checked')).toBe('false');
		expect(ultimoBoton().textContent).toContain(M.sesion.atenuarMusica);
		expect(document.body.textContent).not.toContain(M.configuracion.audio.musica);
	});

	it('en automático y DESCANSO con música activada, Atenuar música sigue siendo el último botón', async () => {
		estadoMock.musicaActivada = true;
		await montar('automatico', 2);
		await vi.advanceTimersByTimeAsync(15_000);
		flushSync();
		await vi.advanceTimersByTimeAsync(30_000);
		flushSync();

		expect(document.body.textContent).toContain(M.sesion.descansoTitulo);
		expect(ultimoBoton().getAttribute('role')).toBe('switch');
		expect(ultimoBoton().getAttribute('aria-checked')).toBe('false');
		expect(ultimoBoton().textContent).toContain(M.sesion.atenuarMusica);
		expect(document.body.textContent).not.toContain(M.configuracion.audio.musica);
	});

	it('al entrar se calla el fondo y al salir vuelve a sonar', async () => {
		await montar('manual', 3);

		expect(estadoMock.callarFondoMock).toHaveBeenCalledTimes(1);
		expect(estadoMock.reproducirFondoMock).not.toHaveBeenCalled();

		if (instancia) unmount(instancia);
		instancia = undefined;

		expect(estadoMock.reproducirFondoMock).toHaveBeenCalledTimes(1);
	});

	it('con el dialogo de terminar abierto, el ultimo boton es del dialogo', async () => {
		await montar('manual', 3);

		const terminar = Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === M.sesion.botonTerminarSesion
		);
		expect(terminar, 'existe el boton de terminar sesion').toBeDefined();
		terminar?.click();
		flushSync();

		expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();
		expect(ultimoBoton().textContent?.trim()).toBe(M.sesion.botonSeguirEntrenando);
	});

	it('con la música desactivada no queda ningún control de música en la sesión', async () => {
		estadoMock.musicaActivada = false;
		await montar('manual', 3);

		expect(document.body.querySelectorAll('[role="switch"]')).toHaveLength(0);
		expect(document.body.textContent).not.toContain(M.sesion.atenuarMusica);
		expect(document.body.textContent).not.toContain(M.configuracion.audio.musica);
	});

	it('en la pantalla de dolor no hay Atenuar música ni Música aunque la música esté activada', async () => {
		estadoMock.musicaActivada = true;
		await montar('manual', 3);

		const reportar = Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === M.sesion.botonReportarDolor
		);
		reportar?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.dolorZonasLeyenda);
		});

		expect(document.body.querySelectorAll('[role="switch"]')).toHaveLength(0);
		expect(document.body.textContent).not.toContain(M.sesion.atenuarMusica);
		expect(document.body.textContent).not.toContain(M.configuracion.audio.musica);
	});

	it('al entrar con una sesion empezada y musica activada se pide poner la cancion', async () => {
		estadoMock.musicaActivada = true;
		await montar('manual', 3);
		await vi.advanceTimersByTimeAsync(0);
		flushSync();

		expect(estadoMock.ponerCancionMock).toHaveBeenCalled();
	});
});
