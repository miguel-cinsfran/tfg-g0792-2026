// @vitest-environment jsdom
//
// Con el plugin del lector presente, lo que tiene que oírse en su segundo
// o cuenta un cambio de fase va al sistema; lo que solo informa durante
// el descanso espera su turno en la región cortés.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { createRawSnippet, mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import LayoutSesion from './+layout.svelte';
import { anunciarYa } from '$lib/a11y/anunciar-ya';
import { M } from '$lib/mensajes/ui';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { ejercicioBase } from '$lib/../../tests/fixtures/ejercicio-base';
import { aplicarSerieCompletada } from '$lib/motor/serie';
import { establecerCatalogo } from '$lib/catalogo/estado';
import type { SesionEnCurso } from '$lib/motor/schema';
import { cuadrosEspaciados } from '../../../tests/fixtures/cuadros-espaciados';

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	anunciarPlugin: vi.fn(),
	speakMock: vi.fn(),
	stopMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	sonarMock: vi.fn(),
	precargarMock: vi.fn(),
	vibrarMock: vi.fn(),
	generarSesionMock: vi.fn(),
	comenzarMock: vi.fn(),
	siguienteEjercicioMock: vi.fn(),
	completarSerieMock: vi.fn(),
	obtenerSesionEnCursoMock: vi.fn(),
	obtenerHistorialMock: vi.fn(),
	sesionActual: null as SesionEnCurso | null,
	cerrarResultado: {} as Record<string, unknown>,
}));

vi.mock('@capacitor/core', () => ({
	Capacitor: { isNativePlatform: () => true, isPluginAvailable: () => true },
	registerPlugin: () => ({
		anunciar: (opciones: { texto: string; espera?: boolean }) =>
			estadoMock.anunciarPlugin(opciones.texto, opciones.espera ?? false),
		activo: () => Promise.resolve({ activo: false }),
	}),
}));

vi.mock('@capacitor-community/text-to-speech', () => ({
	TextToSpeech: {
		speak: (opciones: unknown) => estadoMock.speakMock(opciones),
		stop: () => estadoMock.stopMock(),
		getSupportedLanguages: () => Promise.resolve({ languages: ['es-ES'] }),
	},
	QueueStrategy: { Flush: 0, Add: 1 },
}));
vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
vi.mock('$app/paths', () => ({ resolve: (r: string) => r }));
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...a: unknown[]) => estadoMock.anunciarPoliteMock(...a),
	anunciarAssertive: (...a: unknown[]) => estadoMock.anunciarAssertiveMock(...a),
}));
vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...a: unknown[]) => estadoMock.sonarMock(...a),
	precargar: (...a: unknown[]) => estadoMock.precargarMock(...a), sonidosActivados: () => false,
}));
vi.mock('$lib/sonido/musica', () => ({
	callarFondo: vi.fn(),
	reproducirFondo: vi.fn(),
	musicaActivada: () => false,
	establecerMusicaActivada: () => {},
}));
vi.mock('$lib/haptica/vibrar', () => ({ vibrar: (...a: unknown[]) => estadoMock.vibrarMock(...a) }));
vi.mock('$lib/errores/anunciar', () => ({ anunciarError: vi.fn() }));
vi.mock('$lib/db/perfil', () => ({ obtenerPerfil: () => Promise.resolve(estadoMock.perfil) }));
vi.mock('$lib/db/estado', () => ({
	obtenerEstadosTodos: () => Promise.resolve([]),
	bloquearEjercicio: () => Promise.resolve(),
	ampliarBloqueo: () => Promise.resolve(),
	guardarEstado: () => Promise.resolve(),
}));
vi.mock('$lib/motor/progresion', () => ({ progresar: () => ({ tipo: 'extremo' }), retroceder: () => ({ tipo: 'extremo' }) }));
vi.mock('$lib/motor/progresion-sugerida', () => ({
	evaluarProgresionesSugeridas: () => [],
	evaluarSugerenciasDeCierre: () => [],
}));
vi.mock('$lib/db/sesiones', () => ({
	obtenerHistorial: (...a: unknown[]) => estadoMock.obtenerHistorialMock(...a),
}));
vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: (...a: unknown[]) => estadoMock.obtenerSesionEnCursoMock(...a),
	borrarSesionEnCurso: () => Promise.resolve(),
}));
vi.mock('$lib/stores/sesion.svelte', () => ({
	obtenerSesion: () => estadoMock.sesionActual,
	comenzar: (...a: unknown[]) => estadoMock.comenzarMock(...a),
	restaurar: () => {},
	completarSerie: (...a: unknown[]) => {
		estadoMock.completarSerieMock(...a);
		if (estadoMock.sesionActual) {
			Object.assign(estadoMock.sesionActual, aplicarSerieCompletada(
				estadoMock.sesionActual, a[0] as number, a[1] as number | null, a[2] as number,
			));
		}
	},
	corregirUltimaSerie: () => {},
	siguienteEjercicio: (...a: unknown[]) => {
		estadoMock.siguienteEjercicioMock(...a);
		if (estadoMock.sesionActual) {
			estadoMock.sesionActual.indice_ejercicio += 1;
			estadoMock.sesionActual.indice_serie = 0;
		}
	},
	omitirEjercicio: () => {},
	registrarDolor: () => Promise.resolve(),
	corregirDolor: () => Promise.resolve(),
	sustituir: () => {},
	cancelar: () => {},
	descartar: () => {},
	cerrar: async () => estadoMock.cerrarResultado,
}));
vi.mock('$lib/motor/generador', () => ({ generarSesion: (...a: unknown[]) => estadoMock.generarSesionMock(...a) }));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

describe('avisos por el plugin del lector en /sesion', () => {
	let instancia: ReturnType<typeof mount> | undefined;
	let layoutInstancia: ReturnType<typeof mount> | undefined;
	let idSesion = 0;

	function buscarBoton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find((el) => el.textContent?.trim() === texto);
	}

	function dichosAlPlugin(texto: string): number {
		return estadoMock.anunciarPlugin.mock.calls.filter((c) => String(c[0]) === texto).length;
	}

	function dichosAlPluginConEspera(texto: string, espera: boolean): number {
		return estadoMock.anunciarPlugin.mock.calls.filter(
			(c) => String(c[0]) === texto && c[1] === espera,
		).length;
	}

	function sonidos(texto: string): number {
		return estadoMock.sonarMock.mock.calls.filter((c) => c[0] === texto).length;
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		vi.useFakeTimers();
		cuadrosEspaciados();
		localStorage.clear();
		estadoMock.perfil = perfilBase();
		estadoMock.sesionActual = null;
		estadoMock.cerrarResultado = {
			duracion_minutos: 18,
			ejercicios: [{ series_planificadas: 1, series_completadas: 1 }],
		};
		for (const mock of [
			estadoMock.anunciarPlugin, estadoMock.anunciarPoliteMock, estadoMock.anunciarAssertiveMock,
			estadoMock.sonarMock, estadoMock.vibrarMock, estadoMock.completarSerieMock,
			estadoMock.siguienteEjercicioMock, estadoMock.speakMock, estadoMock.stopMock,
		]) {
			mock.mockReset();
		}
		estadoMock.anunciarPlugin.mockResolvedValue(undefined);
		estadoMock.speakMock.mockResolvedValue(undefined);
		estadoMock.stopMock.mockResolvedValue(undefined);
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		estadoMock.generarSesionMock.mockReset();
		estadoMock.generarSesionMock.mockReturnValue({ plan: [], patrones_sin_pool: [] });
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		if (layoutInstancia) unmount(layoutInstancia);
		layoutInstancia = undefined;
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
		localStorage.clear();
		vi.unstubAllGlobals();
		vi.useRealTimers();
	});

	async function montar(modo: string, plan: SesionEnCurso['plan'], id = 'ej-a'): Promise<void> {
		localStorage.setItem('modo-sesion', modo);
		establecerCatalogo([ejercicioBase({ id, nombre: 'Sentadilla de prueba' })]);
		estadoMock.sesionActual = {
			tipo: 'FULL_BODY', fecha_inicio: 1_700_000_000_000 + idSesion++,
			plan, indice_ejercicio: 0, indice_serie: 0, ejecutados: [], cancelada_por_dolor: false,
		};
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.advanceTimersByTimeAsync(0);
		flushSync();
	}

	async function avanzar(ms: number): Promise<void> {
		await vi.advanceTimersByTimeAsync(ms);
		flushSync();
	}

	const dosSeries: SesionEnCurso['plan'] = [
		{ ejercicio_id: 'ej-a', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
	];

	it('la cuenta de la preparación llega al plugin y no a la región', async () => {
		await montar('automatico', dosSeries);
		await avanzar(15_000);

		const numeros = estadoMock.anunciarPlugin.mock.calls.map((c) => String(c[0])).filter((t) => /^\d$/.test(t));
		expect(numeros.slice(0, 5)).toEqual(['5', '4', '3', '2', '1']);
		for (const c of estadoMock.anunciarPoliteMock.mock.calls) {
			expect(String(c[0])).not.toMatch(/^\d$/);
		}
	});

	it('una repetición llega al plugin y no a la región', async () => {
		const plan = [{ ...dosSeries[0], reps_objetivo: 3 }];
		await montar('automatico', plan);
		await avanzar(14_500);
		const desde = estadoMock.anunciarPlugin.mock.calls.length;
		await avanzar(9_500);

		const numeros = estadoMock.anunciarPlugin.mock.calls.slice(desde).map((c) => String(c[0]));
		expect(numeros).toEqual(['¡Empieza!', '1', '2, ¡una más!', '3']);
		expect(estadoMock.anunciarPoliteMock).not.toHaveBeenCalledWith('1');
	});

	it('En pausa llega al plugin y al reanudar dice la cuenta de arranque, sin Reanudado', async () => {
		await montar('automatico', dosSeries);
		await avanzar(5_000);
		document.getElementById('piloto-pausa')?.click();
		flushSync();

		expect(dichosAlPlugin(M.sesion.anuncioEnPausa)).toBe(1);
		expect(estadoMock.anunciarPoliteMock).not.toHaveBeenCalledWith(M.sesion.anuncioEnPausa);
		buscarBoton(M.sesion.botonReanudarPiloto)?.click();
		flushSync();

		await avanzar(10_000);
		document.getElementById('piloto-pausa')?.click();
		flushSync();
		buscarBoton(M.sesion.botonReanudarPiloto)?.click();
		flushSync();

		const numeros = estadoMock.anunciarPlugin.mock.calls.map((c) => String(c[0])).filter((t) => /^\d$/.test(t));
		expect(numeros.slice(-1)).toEqual(['5']);
		expect(dichosAlPlugin(M.sesion.anuncioReanudado)).toBe(0);
	});

	it('un aviso de cambio de fase llega al plugin y no a la región', async () => {
		await montar('automatico', dosSeries);
		await avanzar(15_000);
		await avanzar(800);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		await avanzar(1_500);

		const linea = 'Serie 1 de 2 completada, con 0 repeticiones. Descansa 1 minuto.';
		expect(dichosAlPlugin(linea)).toBe(1);
		expect(estadoMock.anunciarPoliteMock).not.toHaveBeenCalledWith(linea);
	});

	it('en el descanso un hito Faltan espera su turno y el 5 corta la lectura', async () => {
		const plan = [{ ...dosSeries[0], descanso_segundos: 90 }];
		await montar('automatico', plan);
		await avanzar(15_000);
		await avanzar(30_000);
		await avanzar(1_500);
		const hito = M.componentes.temporizador.faltan('1 minuto');
		await avanzar(30_000);

		expect(dichosAlPluginConEspera(hito, true)).toBe(1);
		expect(estadoMock.anunciarPoliteMock).not.toHaveBeenCalledWith(hito);
		await avanzar(54_000);

		expect(dichosAlPlugin('5')).toBeGreaterThanOrEqual(1);
		expect(estadoMock.anunciarPoliteMock).not.toHaveBeenCalledWith('5');
	});

	it('automático: tras el descanso la serie siguiente dice Empieza con largada y vibración larga', async () => {
		await montar('automatico', dosSeries);
		await avanzar(15_000);
		await avanzar(30_000);
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();
		estadoMock.anunciarPlugin.mockClear();
		estadoMock.sonarMock.mockClear();
		estadoMock.vibrarMock.mockClear();

		await avanzar(60_000);

		expect(dichosAlPlugin('¡Empieza!')).toBe(1);
		expect(estadoMock.sonarMock).not.toHaveBeenCalledWith('largada');
		expect(estadoMock.vibrarMock).toHaveBeenCalledWith('largo');
		expect(estadoMock.sonarMock).not.toHaveBeenCalledWith('fin-descanso');
	});

	it('el descanso dice lo que sigue al faltar 20 s y luego la posición a los 10', async () => {
		const plan = [{ ...dosSeries[0], descanso_segundos: 60 }];
		await montar('automatico', plan);
		await avanzar(15_000);
		await avanzar(30_000);
		estadoMock.anunciarPlugin.mockClear();

		await avanzar(15_000);
		expect(estadoMock.anunciarPlugin.mock.calls.some((c) => String(c[0]).startsWith('Sigue con'))).toBe(false);

		await avanzar(25_000);
		expect(dichosAlPlugin('Faltan 20 segundos. Después, serie 2 de 2, 10 repeticiones.')).toBe(1);
		expect(dichosAlPluginConEspera('Faltan 20 segundos. Después, serie 2 de 2, 10 repeticiones.', true)).toBe(1);

		await avanzar(10_000);
		expect(dichosAlPluginConEspera('Faltan 10 segundos. Ponte en posición.', true)).toBe(1);
	});

	it('los números del descanso cortan la lectura y los hitos esperan su turno', async () => {
		const plan = [{ ...dosSeries[0], descanso_segundos: 90 }];
		await montar('automatico', plan);
		await avanzar(15_000);
		await avanzar(30_000);
		estadoMock.anunciarPlugin.mockClear();
		await avanzar(30_000);

		expect(dichosAlPluginConEspera('Falta 1 minuto', true)).toBe(1);
		expect(dichosAlPluginConEspera('Falta 1 minuto', false)).toBe(0);
		await avanzar(59_000);

		expect(dichosAlPluginConEspera('5', false)).toBe(1);
		expect(dichosAlPluginConEspera('4', false)).toBe(1);
	});

	it('en manual, al terminar u omitir el descanso dice la serie que toca detrás del título', async () => {
		await montar('manual', dosSeries);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		estadoMock.anunciarPlugin.mockClear();

		buscarBoton(M.sesion.botonSaltarDescanso)?.click();
		flushSync();
		await avanzar(1_000);

		expect(dichosAlPluginConEspera('Serie 2 de 2, 10 repeticiones.', true)).toBe(1);
		expect(estadoMock.sonarMock).toHaveBeenCalledWith('fin-descanso');
		expect(estadoMock.vibrarMock).toHaveBeenCalledWith('descanso-fin');
	});

	it('automático: el descanso suena cuenta-largada en 3, 2 y 1, sin tic en ese tramo', async () => {
		await montar('automatico', dosSeries);
		await avanzar(15_000);
		await avanzar(30_000);
		await avanzar(56_000);
		estadoMock.sonarMock.mockClear();

		expect(sonidos('cuenta-largada')).toBe(0);
		await avanzar(1_000);
		expect(sonidos('cuenta-largada')).toBe(1);
		await avanzar(1_000);
		expect(sonidos('cuenta-largada')).toBe(2);
		await avanzar(1_000);
		expect(sonidos('cuenta-largada')).toBe(3);
		expect(estadoMock.sonarMock.mock.calls.filter((c) => ['tic', 'tac'].includes(c[0] as string))).toHaveLength(0);
	});

	it('manual: el descanso no suena cuenta-largada ni tic hasta el final', async () => {
		await montar('manual', dosSeries);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		await avanzar(56_000);
		estadoMock.sonarMock.mockClear();

		await avanzar(3_000);
		expect(sonidos('cuenta-largada')).toBe(0);
		expect(estadoMock.sonarMock.mock.calls.filter((c) => ['tic', 'tac'].includes(c[0] as string))).toHaveLength(0);
	});

	it('en automático, la última serie cierra la sesión y dice el resultado', async () => {
		await montar('automatico', [{ ...dosSeries[0], series: 1 }]);
		await avanzar(15_000);
		estadoMock.anunciarPlugin.mockClear();
		estadoMock.sonarMock.mockClear();

		await avanzar(30_000);
		await avanzar(1_500);

		expect(dichosAlPlugin('1 de 1 series en 18 minutos.')).toBe(1);
		expect(estadoMock.sonarMock).not.toHaveBeenCalledWith('fin-descanso');
	});

	it('una repetición de la sesión llega a speak y al salir se detiene', async () => {
		layoutInstancia = mount(LayoutSesion, {
			target: document.body,
			props: { children: createRawSnippet(() => ({ render: () => '<span></span>' })) },
		});
		flushSync();
		const plan = [{ ...dosSeries[0], reps_objetivo: 3 }];
		await montar('automatico', plan);
		await avanzar(14_500);
		await avanzar(9_500);

		expect(estadoMock.speakMock.mock.calls.some((c) => (c[0] as { text: string }).text === '1')).toBe(true);

		unmount(layoutInstancia);
		layoutInstancia = undefined;
		flushSync();

		expect(estadoMock.stopMock).toHaveBeenCalled();
	});

	it('al salir de la sesión un aviso posterior no llega a speak', async () => {
		layoutInstancia = mount(LayoutSesion, {
			target: document.body,
			props: { children: createRawSnippet(() => ({ render: () => '<span></span>' })) },
		});
		flushSync();
		await montar('automatico', dosSeries);
		await avanzar(0);
		estadoMock.speakMock.mockClear();

		unmount(layoutInstancia);
		layoutInstancia = undefined;
		flushSync();

		anunciarYa('Aviso posterior a la sesión');
		await avanzar(0);

		expect(estadoMock.speakMock).not.toHaveBeenCalled();
	});

	it('al ocultarse el documento calla la voz sin cerrar la sesión', async () => {
		layoutInstancia = mount(LayoutSesion, {
			target: document.body,
			props: { children: createRawSnippet(() => ({ render: () => '<span></span>' })) },
		});
		flushSync();
		await montar('automatico', dosSeries);
		await avanzar(0);
		estadoMock.stopMock.mockClear();

		const oculto = Object.getOwnPropertyDescriptor(document, 'hidden');
		Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
		try {
			document.dispatchEvent(new Event('visibilitychange'));
			flushSync();
		} finally {
			if (oculto) Object.defineProperty(document, 'hidden', oculto);
			else delete (document as { hidden?: boolean }).hidden;
		}

		expect(estadoMock.stopMock).toHaveBeenCalled();
	});
});
