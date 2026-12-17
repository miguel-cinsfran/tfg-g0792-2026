// @vitest-environment jsdom
//
// Durante la preparación de una serie por repeticiones no se puede dar por
// terminada: el botón aparece al terminar la cuenta, salvo en manual, donde
// está desde el principio. Los ejercicios por tiempo siguen igual.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { ejercicioBase } from '$lib/../../tests/fixtures/ejercicio-base';
import { establecerCatalogo } from '$lib/catalogo/estado';
import type { SesionEnCurso } from '$lib/motor/schema';

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	vibrarMock: vi.fn(),
	completarSerieMock: vi.fn(),
	sesionActual: null as SesionEnCurso | null,
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args),
	anunciarAssertive: (...args: unknown[]) => estadoMock.anunciarAssertiveMock(...args),
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args),
	precargar: () => {},
}));

vi.mock('$lib/sonido/musica', () => ({
	reproducirSesion: () => {},
	reproducirFondo: () => {},
	musicaActivada: () => false,
	establecerMusicaActivada: () => {},
}));

vi.mock('$lib/haptica/vibrar', () => ({
	vibrar: (...args: unknown[]) => estadoMock.vibrarMock(...args),
}));

vi.mock('$lib/errores/anunciar', () => ({
	anunciarError: vi.fn(),
}));

vi.mock('$lib/db/perfil', () => ({
	obtenerPerfil: () => Promise.resolve(estadoMock.perfil),
}));

vi.mock('$lib/db/estado', () => ({
	obtenerEstadosTodos: () => Promise.resolve([]),
	bloquearEjercicio: () => Promise.resolve(),
	ampliarBloqueo: () => Promise.resolve(),
	guardarEstado: () => Promise.resolve(),
}));

vi.mock('$lib/motor/progresion', () => ({
	progresar: () => ({ tipo: 'extremo' }),
	retroceder: () => ({ tipo: 'extremo' }),
}));

vi.mock('$lib/motor/progresion-sugerida', () => ({
	evaluarProgresionesSugeridas: () => [],
	evaluarSugerenciasDeCierre: () => [],
}));

vi.mock('$lib/db/sesiones', () => ({
	obtenerHistorial: () => Promise.resolve([]),
	obtenerUltimaSesion: () => Promise.resolve(null),
}));

vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: () => Promise.resolve(null),
	borrarSesionEnCurso: () => Promise.resolve(),
}));

vi.mock('$lib/stores/sesion.svelte', () => ({
	obtenerSesion: () => estadoMock.sesionActual,
	comenzar: () => {},
	restaurar: () => {},
	completarSerie: (...args: unknown[]) => estadoMock.completarSerieMock(...args),
	corregirUltimaSerie: () => {},
	siguienteEjercicio: () => {},
	registrarDolor: () => Promise.resolve(),
	corregirDolor: () => Promise.resolve(),
	sustituir: () => {},
	cancelar: () => {},
	descartar: () => {},
	cerrar: async () => ({}),
}));

vi.mock('$lib/motor/generador', () => ({
	generarSesion: () => ({ plan: [] }),
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

function sesionReps(series = 3): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: Date.now(),
		plan: [
			{ ejercicio_id: 'ej-a', series, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
		],
		indice_ejercicio: 0,
		indice_serie: 0,
		ejecutados: [],
		cancelada_por_dolor: false,
	};
}

function sesionTiempo(): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: Date.now(),
		plan: [
			{ ejercicio_id: 'ej-t', series: 2, reps_objetivo: 30, rir_objetivo: 2, descanso_segundos: 60 },
		],
		indice_ejercicio: 0,
		indice_serie: 0,
		ejecutados: [],
		cancelada_por_dolor: false,
	};
}

describe('preparación y botón Finalizar serie en /sesion', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	function buscarBoton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(el) => el.textContent?.trim() === texto,
		);
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		vi.useFakeTimers();
		localStorage.clear();
		estadoMock.perfil = perfilBase();
		estadoMock.sesionActual = null;
		for (const mock of [
			estadoMock.gotoMock,
			estadoMock.sonarMock,
			estadoMock.anunciarPoliteMock,
			estadoMock.anunciarAssertiveMock,
			estadoMock.vibrarMock,
			estadoMock.completarSerieMock,
		]) {
			mock.mockReset();
		}
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
		localStorage.clear();
		vi.useRealTimers();
	});

	async function montar(modo: string, tiempo = false): Promise<void> {
		localStorage.setItem('modo-sesion', modo);
		if (tiempo) {
			establecerCatalogo([ejercicioBase({ id: 'ej-t', nombre: 'Plancha', medido_en: 'segundos' })]);
			estadoMock.sesionActual = sesionTiempo();
		} else {
			establecerCatalogo([ejercicioBase({ id: 'ej-a', nombre: 'Sentadilla de prueba' })]);
			estadoMock.sesionActual = sesionReps();
		}
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.advanceTimersByTimeAsync(0);
		flushSync();
	}

	it('automático: sin Finalizar serie durante la preparación, con el botón al terminar', async () => {
		await montar('automatico');

		expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeUndefined();
		await vi.advanceTimersByTimeAsync(14_000);
		flushSync();
		expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeUndefined();

		await vi.advanceTimersByTimeAsync(1_000);
		flushSync();
		expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeDefined();
	});

	it('manual: Finalizar serie está desde el principio', async () => {
		await montar('manual');

		expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeDefined();
		await vi.advanceTimersByTimeAsync(60_000);
		flushSync();
		expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeDefined();
	});

	it('por tiempo: solo se omite la preparación y el sostén se registra como antes', async () => {
		await montar('automatico', true);

		expect(buscarBoton(M.sesion.botonOmitirPreparacion)).toBeDefined();
		expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeUndefined();
		await vi.advanceTimersByTimeAsync(15_000);
		flushSync();
		expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeDefined();

		await vi.advanceTimersByTimeAsync(30_000);
		flushSync();
		expect(estadoMock.completarSerieMock).toHaveBeenCalledTimes(1);
	});
});
