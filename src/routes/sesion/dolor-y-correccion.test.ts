// @vitest-environment jsdom
//
// El reporte de dolor no deja que la cuenta manual siga por detrás y la
// corrección de cantidad devuelve el foco al título, con el contador detrás.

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
	sonarMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	vibrarMock: vi.fn(),
	completarSerieMock: vi.fn(),
	obtenerSesionEnCursoMock: vi.fn(),
	obtenerHistorialMock: vi.fn(),
	sesionActual: null as SesionEnCurso | null,
}));

vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
vi.mock('$app/paths', () => ({ resolve: (r: string) => r }));
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...a: unknown[]) => estadoMock.anunciarPoliteMock(...a),
	anunciarAssertive: (...a: unknown[]) => estadoMock.anunciarAssertiveMock(...a),
}));
vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...a: unknown[]) => estadoMock.sonarMock(...a),
	precargar: () => {}, sonidosActivados: () => false,
}));
vi.mock('$lib/sonido/musica', () => ({
	callarFondo: () => {}, reproducirFondo: () => {},
	musicaActivada: () => false, establecerMusicaActivada: () => {},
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
vi.mock('$lib/db/sesiones', () => ({
	obtenerHistorial: (...a: unknown[]) => estadoMock.obtenerHistorialMock(...a),
	obtenerUltimaSesion: () => Promise.resolve(null),
}));
vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: (...a: unknown[]) => estadoMock.obtenerSesionEnCursoMock(...a),
	borrarSesionEnCurso: () => Promise.resolve(),
}));
vi.mock('$lib/stores/sesion.svelte', () => ({
	obtenerSesion: () => estadoMock.sesionActual,
	comenzar: () => {},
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
	siguienteEjercicio: () => {},
	omitirEjercicio: () => {},
	registrarDolor: () => Promise.resolve(),
	corregirDolor: () => Promise.resolve(),
	sustituir: () => {},
	cancelar: () => {},
	descartar: () => {},
	cerrar: async () => ({}),
}));
vi.mock('$lib/motor/generador', () => ({ generarSesion: () => ({ plan: [], patrones_sin_pool: [] }) }));
vi.mock('$lib/sesion/reporte-dolor', () => ({
	registrarReporte: async () => 'nuevo',
	buscarSustitutoDelReporte: async () => ({ sustituto: null, estados: [] }),
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

describe('reporte de dolor y corrección de cantidad en /sesion', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	function buscarBoton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(el) => el.textContent?.trim() === texto,
		);
	}

	function pausa(): HTMLElement | null {
		return document.getElementById('piloto-pausa');
	}

	function tocarConFoco(texto: string): void {
		const boton = buscarBoton(texto);
		expect(boton, `Falta el botón ${texto}`).toBeDefined();
		boton?.focus();
		expect(document.activeElement).toBe(boton);
		boton?.click();
		flushSync();
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		vi.useFakeTimers();
		localStorage.clear();
		estadoMock.perfil = perfilBase();
		estadoMock.sesionActual = null;
		for (const mock of [
			estadoMock.sonarMock, estadoMock.anunciarPoliteMock, estadoMock.anunciarAssertiveMock,
			estadoMock.vibrarMock, estadoMock.completarSerieMock,
		]) mock.mockReset();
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

	async function montar(chequeo = false): Promise<void> {
		localStorage.setItem('modo-sesion', 'manual');
		const id = chequeo ? 'ej-r' : 'ej-t';
		establecerCatalogo(chequeo
			? [ejercicioBase({ id, nombre: 'Sentadilla' })]
			: [ejercicioBase({ id, nombre: 'Plancha', medido_en: 'segundos' })]);
		if (chequeo) {
			estadoMock.obtenerHistorialMock.mockResolvedValue([{
				id: 'semana-pasada', fecha: Date.now() - 8 * 24 * 60 * 60 * 1000,
				tipo: 'FULL_BODY', duracion_minutos: 30, cancelada_por_dolor: false, ejercicios: [],
			}]);
		}
		estadoMock.sesionActual = {
			tipo: 'FULL_BODY', fecha_inicio: 1_700_000_000_000,
			plan: [{ ejercicio_id: id, series: chequeo ? 1 : 2, reps_objetivo: 20, rir_objetivo: 2, descanso_segundos: 60 }],
			indice_ejercicio: 0, indice_serie: 0, ejecutados: [], cancelada_por_dolor: false,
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

	it('manual: con el reporte abierto no hay Reanudar y la serie no se registra; al cancelar vuelve en pausa', async () => {
		await montar();
		buscarBoton(M.sesion.sostenerEmpezar)?.click();
		flushSync();

		tocarConFoco(M.sesion.botonReportarDolor);
		expect(document.querySelector('h1')?.textContent).toBe(M.sesion.botonReportarDolor);

		expect(pausa()).toBeNull();
		expect(buscarBoton(M.sesion.botonReanudarPiloto)).toBeUndefined();
		expect(buscarBoton(M.sesion.botonPausar)).toBeUndefined();

		buscarBoton(M.sesion.botonReanudarPiloto)?.click();
		flushSync();
		await avanzar(60_000);
		expect(estadoMock.completarSerieMock).not.toHaveBeenCalled();

		tocarConFoco(M.sesion.botonCancelar);
		expect(buscarBoton(M.sesion.botonReanudarPiloto)).toBeDefined();
		expect(document.activeElement).toBe(pausa());
	});

	it('esfuerzo: al corregir la cantidad el foco vuelve al título y el contador sigue en el documento', async () => {
		await montar(true);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		expect(document.querySelector('#grupo-esfuerzo')).not.toBeNull();

		tocarConFoco(M.sesion.botonAjustarReps);

		const titulo = document.querySelector('h2');
		expect(titulo?.textContent?.trim()).toBe(M.sesion.corregirTitulo);
		expect(titulo?.getAttribute('tabindex')).toBe('-1');
		expect(document.activeElement).toBe(titulo);
		expect(titulo?.nextElementSibling?.tagName).toBe('P');
		expect(titulo?.nextElementSibling?.nextElementSibling?.getAttribute('role')).toBe('group');
	});
});
