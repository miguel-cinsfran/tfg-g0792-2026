// @vitest-environment jsdom
// La guía en la página real: en el descanso la serie recién cerrada ya
// figura como hecha y no hay actual; al volver al ejercicio la actual
// pasa a ser la segunda.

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
	sesionActual: null as SesionEnCurso | null,
	goto: vi.fn(),
	sonar: vi.fn(),
	vibrar: vi.fn(),
	anunciarPolite: vi.fn(),
	anunciarAssertive: vi.fn(),
	anunciarError: vi.fn(),
	obtenerSesionEnCurso: vi.fn(),
}));

vi.mock('$app/navigation', () => ({ goto: (...a: unknown[]) => estadoMock.goto(...a) }));
vi.mock('$app/paths', () => ({ resolve: (ruta: string) => ruta }));
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...a: unknown[]) => estadoMock.anunciarPolite(...a),
	anunciarAssertive: (...a: unknown[]) => estadoMock.anunciarAssertive(...a),
}));
vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...a: unknown[]) => estadoMock.sonar(...a),
	precargar: () => {}, sonidosActivados: () => false,
}));
vi.mock('$lib/sonido/musica', () => ({
	callarFondo: () => {},
	reproducirFondo: () => {},
	musicaActivada: () => false,
	establecerMusicaActivada: () => {},
}));
vi.mock('$lib/haptica/vibrar', () => ({ vibrar: (...a: unknown[]) => estadoMock.vibrar(...a) }));
vi.mock('$lib/errores/anunciar', () => ({
	anunciarError: (...a: unknown[]) => estadoMock.anunciarError(...a),
}));
vi.mock('$lib/db/perfil', () => ({ obtenerPerfil: () => Promise.resolve(perfilBase()) }));
vi.mock('$lib/db/estado', () => ({ obtenerEstadosTodos: () => Promise.resolve([]) }));
vi.mock('$lib/db/sesiones', () => ({
	obtenerHistorial: () => Promise.resolve([]),
}));
vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: (...a: unknown[]) => estadoMock.obtenerSesionEnCurso(...a),
}));

vi.mock('$lib/stores/sesion.svelte', () => ({
	obtenerSesion: () => estadoMock.sesionActual,
	comenzar: () => {},
	restaurar: () => {},
	completarSerie: (reps: number, rir: number | null, ahora: number) => {
		const s = estadoMock.sesionActual;
		if (!s) return;
		Object.assign(s, aplicarSerieCompletada(s, reps, rir, ahora));
	},
	corregirUltimaSerie: () => {},
	siguienteEjercicio: () => {},
	omitirEjercicio: () => {},
	registrarDolor: () => {},
	corregirDolor: () => {},
	sustituir: () => {},
	cancelar: () => {},
	descartar: () => {},
	cerrar: () => {
		const s = estadoMock.sesionActual;
		estadoMock.sesionActual = null;
		return Promise.resolve({
			id: 'sesion-cierre-guia',
			fecha: Date.now(),
			tipo: s?.tipo ?? 'FULL_BODY',
			ejercicios: s?.ejecutados ?? [],
			duracion_minutos: 1,
			cancelada_por_dolor: false,
		});
	},
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

function sesionInicial(): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: Date.now(),
		plan: [
			{ ejercicio_id: 'ej-a', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
		],
		indice_ejercicio: 0,
		indice_serie: 0,
		ejecutados: [],
		cancelada_por_dolor: false,
	};
}

function boton(texto: string): HTMLButtonElement | undefined {
	return Array.from(document.body.querySelectorAll<HTMLButtonElement>('button')).find(
		(b) => b.textContent?.trim() === texto,
	);
}

function estadosDeLaGuia(): string[] {
	const tarima = document.querySelector<HTMLElement>('[style*="--figura-fondo"]');
	expect(tarima).not.toBeNull();
	const pieza = tarima?.querySelector<HTMLElement>('[data-estado]');
	expect(pieza).not.toBeNull();
	return Array.from(pieza?.parentElement?.querySelectorAll<HTMLElement>('[data-estado]') ?? []).map(
		(p) => p.dataset.estado ?? '',
	);
}

describe('Guía en la página de sesión', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.setItem('modo-sesion', 'manual');
		estadoMock.sesionActual = sesionInicial();
		estadoMock.obtenerSesionEnCurso.mockReset();
		estadoMock.obtenerSesionEnCurso.mockResolvedValue(null);
		establecerCatalogo([ejercicioBase({ id: 'ej-a', nombre: 'Ejercicio A' })]);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
		localStorage.removeItem('modo-sesion');
	});

	async function montar(): Promise<void> {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(boton(M.sesion.botonSerieTerminada)).toBeDefined();
		});
	}

	async function llegarADescanso(): Promise<void> {
		await montar();
		boton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(boton(M.sesion.botonSaltarDescanso)).toBeDefined();
		});
	}

	it('al empezar, la guía muestra la primera serie como actual', async () => {
		await montar();
		expect(estadosDeLaGuia()).toEqual(['actual', 'falta']);
	});

	it('en el descanso, la serie terminada figura hecha y no hay actual', async () => {
		await llegarADescanso();
		expect(estadosDeLaGuia()).toEqual(['hecha', 'falta']);
	});

	it('al omitir el descanso, la actual pasa a ser la segunda serie', async () => {
		await llegarADescanso();
		boton(M.sesion.botonSaltarDescanso)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(boton(M.sesion.botonSerieTerminada)).toBeDefined();
		});
		expect(estadosDeLaGuia()).toEqual(['hecha', 'actual']);
	});

	it('al finalizar, el cierre conserva el recorrido y dice las series hechas', async () => {
		await llegarADescanso();
		boton(M.sesion.botonTerminarSesion)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(document.querySelector('[role="dialog"]')).not.toBeNull();
		});
		boton(M.sesion.botonConfirmarTerminar)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.anuncioSesionTerminada);
		});
		expect(estadoMock.sesionActual).toBeNull();
		expect(
			Array.from(document.querySelectorAll<HTMLElement>('[data-baldosa]')).map(
				(b) => b.dataset.baldosa,
			),
		).toEqual(['hecha', 'omitida']);
		expect(document.body.textContent).toContain(M.sesion.duracionCierre('1 minuto', 1, 2));
	});
});

describe('P2: la tarima sigue la fase de la sesión', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	function tarimaActiva(): boolean {
		const tarima = document.querySelector('.tarima');
		expect(tarima).not.toBeNull();
		return tarima?.classList.contains('activa') ?? false;
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		vi.useFakeTimers();
		estadoMock.obtenerSesionEnCurso.mockReset();
		estadoMock.obtenerSesionEnCurso.mockResolvedValue(null);
		estadoMock.sesionActual = sesionInicial();
		establecerCatalogo([ejercicioBase({ id: 'ej-a', nombre: 'Ejercicio A' })]);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
		localStorage.clear();
		vi.useRealTimers();
	});

	async function montarCon(modo: string): Promise<void> {
		localStorage.setItem('modo-sesion', modo);
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.advanceTimersByTimeAsync(0);
		flushSync();
	}

	async function avanzar(ms: number): Promise<void> {
		await vi.advanceTimersByTimeAsync(ms);
		flushSync();
	}

	it('en manual la serie lleva la tarima activa y el descanso no', async () => {
		await montarCon('manual');
		expect(tarimaActiva()).toBe(true);

		boton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		expect(boton(M.sesion.botonSaltarDescanso)).toBeDefined();
		expect(tarimaActiva()).toBe(false);
	});

	it('en automático la preparación y el descanso van verdes, y la serie y su pausa celestes', async () => {
		await montarCon('automatico');
		expect(tarimaActiva()).toBe(false);

		await avanzar(15_000);
		expect(tarimaActiva()).toBe(true);

		document.getElementById('piloto-pausa')?.click();
		flushSync();
		expect(tarimaActiva()).toBe(true);

		document.getElementById('piloto-pausa')?.click();
		flushSync();
		await avanzar(35_000);
		expect(boton(M.sesion.botonSaltarDescanso)).toBeDefined();
		expect(tarimaActiva()).toBe(false);
	});

	it('el cambio de lado va verde y la serie del segundo lado vuelve a celeste', async () => {
		establecerCatalogo([ejercicioBase({ id: 'ej-a', nombre: 'Estocada', lados: 'por-serie' })]);
		estadoMock.sesionActual = {
			...sesionInicial(),
			plan: [{ ejercicio_id: 'ej-a', series: 2, reps_objetivo: 2, rir_objetivo: 2, descanso_segundos: 60 }],
		};
		await montarCon('automatico');
		expect(tarimaActiva()).toBe(false);

		await avanzar(15_000);
		expect(tarimaActiva()).toBe(true);
		await avanzar(6_000);
		expect(document.body.textContent).toContain(M.sesion.cambioEtiqueta);
		expect(tarimaActiva()).toBe(false);
		await avanzar(5_000);
		expect(tarimaActiva()).toBe(true);
	});
});
