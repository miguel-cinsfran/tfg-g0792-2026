// @vitest-environment jsdom
//
// Entrar a la pantalla de la sesión con una sesión empezada: se descarta
// el piloto, se releen los ajustes y la serie en curso arranca de nuevo.
// El respaldo se restaura sin pantalla intermedia y al desmontar el reloj
// se detiene en silencio.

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
import type { SesionEnCursoGuardada } from '$lib/db/db';

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	anunciarYaMock: vi.fn(),
	vibrarMock: vi.fn(),
	comenzarMock: vi.fn(),
	restaurarMock: vi.fn(),
	obtenerSesionEnCursoMock: vi.fn(),
	obtenerHistorialMock: vi.fn(),
	sesionActual: null as SesionEnCurso | null,
}));

vi.mock('$app/navigation', () => ({ goto: (...a: unknown[]) => estadoMock.gotoMock(...a) }));
vi.mock('$app/paths', () => ({ resolve: (r: string) => r }));
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...a: unknown[]) => estadoMock.anunciarPoliteMock(...a),
	anunciarAssertive: (...a: unknown[]) => estadoMock.anunciarAssertiveMock(...a),
}));
vi.mock('$lib/a11y/anunciar-ya', () => ({
	anunciarYa: (texto: string) => {
		estadoMock.anunciarYaMock(texto);
		estadoMock.anunciarPoliteMock(texto);
	},
	anunciarEnTurno: (texto: string) => estadoMock.anunciarPoliteMock(texto),
}));
vi.mock('$lib/sonido/reproducir', () => ({ sonar: (...a: unknown[]) => estadoMock.sonarMock(...a), precargar: () => {}, sonidosActivados: () => false }));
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
	registrarDolor: () => Promise.resolve(),
	corregirDolor: () => Promise.resolve(),
}));
vi.mock('$lib/motor/progresion', () => ({ progresar: () => ({ tipo: 'extremo' }), retroceder: () => ({ tipo: 'extremo' }) }));
vi.mock('$lib/motor/progresion-sugerida', () => ({
	evaluarProgresionesSugeridas: () => [], evaluarSugerenciasDeCierre: () => [],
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
	comenzar: (...a: unknown[]) => estadoMock.comenzarMock(...a),
	restaurar: (s: SesionEnCurso) => {
		estadoMock.restaurarMock(s);
		estadoMock.sesionActual = s;
	},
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
	cerrar: async () => ({}),
}));
vi.mock('$lib/motor/generador', () => ({ generarSesion: () => ({ plan: [], patrones_sin_pool: [] }) }));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

const SERIE_EN_CURSO = 'Flexión en pared, serie 2 de 3, 10 repeticiones';
const PREPARACION = `${SERIE_EN_CURSO}.`;
const REANUDADA = 'Sesión reanudada. Serie 2 de 3, 10 repeticiones.';

function sesionEnCurso(): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: 1_700_000_000_000,
		plan: [{ ejercicio_id: 'ej-a', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 }],
		indice_ejercicio: 0,
		indice_serie: 1,
		ejecutados: [],
		cancelada_por_dolor: false,
	};
}

describe('reanudar la sesión al entrar a la pantalla', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	function buscarBoton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(el) => el.textContent?.trim() === texto,
		);
	}

	async function montar(): Promise<void> {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await Promise.resolve();
		await vi.advanceTimersByTimeAsync(0);
		flushSync();
	}

	async function desmontar(): Promise<void> {
		if (instancia) unmount(instancia);
		instancia = undefined;
		flushSync();
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		vi.useFakeTimers();
		localStorage.clear();
		estadoMock.perfil = perfilBase();
		estadoMock.sesionActual = null;
		for (const mock of [
			estadoMock.gotoMock, estadoMock.sonarMock, estadoMock.anunciarPoliteMock,
			estadoMock.anunciarAssertiveMock, estadoMock.anunciarYaMock, estadoMock.vibrarMock, estadoMock.comenzarMock,
			estadoMock.restaurarMock,
		]) mock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		establecerCatalogo([ejercicioBase({ id: 'ej-a', nombre: 'Flexión en pared' })]);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
		localStorage.clear();
		vi.useRealTimers();
	});

	it('cambiar a manual con la sesión en memoria ofrece Finalizar serie, sin Pausar', async () => {
		localStorage.setItem('modo-sesion', 'automatico');
		estadoMock.sesionActual = sesionEnCurso();
		await montar();
		expect(buscarBoton(M.sesion.botonPausar)).toBeDefined();
		await desmontar();

		localStorage.setItem('modo-sesion', 'manual');
		await montar();

		expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeDefined();
		expect(buscarBoton(M.sesion.botonPausar)).toBeUndefined();
		expect(document.querySelector('h1')?.textContent).toBe('Flexión en pared');
		expect(document.activeElement).toBe(document.getElementById('sesion-finalizar-serie'));
		await vi.advanceTimersByTimeAsync(500);
		flushSync();
		expect(estadoMock.anunciarPoliteMock).not.toHaveBeenCalledWith(REANUDADA);
		await vi.advanceTimersByTimeAsync(500);
		flushSync();
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith(REANUDADA);
		expect(estadoMock.anunciarYaMock).not.toHaveBeenCalledWith(REANUDADA);
	});

	it('cambiar a manual con la sesión en memoria descarta el aviso si se abre una ventana', async () => {
		localStorage.setItem('modo-sesion', 'automatico');
		estadoMock.sesionActual = sesionEnCurso();
		await montar();
		await desmontar();

		localStorage.setItem('modo-sesion', 'manual');
		await montar();
		await vi.advanceTimersByTimeAsync(500);
		flushSync();
		buscarBoton(M.sesion.botonComoHacer)?.click();
		flushSync();
		await vi.advanceTimersByTimeAsync(1000);
		flushSync();
		expect(estadoMock.anunciarPoliteMock).not.toHaveBeenCalledWith(REANUDADA);
	});

	it('cambiar a automático ofrece Pausar, enfoca Pausar y dice la preparación con la serie', async () => {
		localStorage.setItem('modo-sesion', 'manual');
		estadoMock.sesionActual = sesionEnCurso();
		await montar();
		expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeDefined();
		await desmontar();
		estadoMock.anunciarPoliteMock.mockClear();

		localStorage.setItem('modo-sesion', 'automatico');
		await montar();

		const pausar = buscarBoton(M.sesion.botonPausar);
		expect(pausar).toBeDefined();
		expect(document.activeElement).toBe(pausar);
		await vi.advanceTimersByTimeAsync(1500);
		flushSync();
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith(PREPARACION);
		expect(estadoMock.anunciarPoliteMock).not.toHaveBeenCalledWith(REANUDADA);
	});

	it('con la sesión solo en el respaldo restaura y abre el ejercicio sin pantalla intermedia', async () => {
		localStorage.setItem('modo-sesion', 'automatico');
		const guardada: SesionEnCursoGuardada = { id: 1, sesion: sesionEnCurso(), guardada_en: Date.now() };
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(guardada);
		await montar();

		expect(estadoMock.restaurarMock).toHaveBeenCalledTimes(1);
		await Promise.resolve();
		flushSync();
		expect(buscarBoton(M.sesion.botonPausar)).toBeDefined();
		expect(document.body.textContent).not.toContain('Tienes una sesión sin terminar');
		await vi.advanceTimersByTimeAsync(1500);
		flushSync();
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith(PREPARACION);
	});

	it('desmontar con el piloto en marcha detiene el reloj sin anunciar En pausa', async () => {
		localStorage.setItem('modo-sesion', 'automatico');
		estadoMock.sesionActual = sesionEnCurso();
		await montar();
		await vi.advanceTimersByTimeAsync(1500);
		flushSync();
		const antes = estadoMock.anunciarPoliteMock.mock.calls.length;

		await desmontar();
		await vi.advanceTimersByTimeAsync(20_000);
		flushSync();

		expect(estadoMock.anunciarPoliteMock.mock.calls.length).toBe(antes);
		expect(estadoMock.anunciarPoliteMock).not.toHaveBeenCalledWith(M.sesion.anuncioEnPausa);
		expect(document.body.textContent).not.toContain(M.sesion.anuncioEnPausa);
	});

	it('el atrás en el descanso vuelve a Inicio sin saltar el descanso', async () => {
		localStorage.setItem('modo-sesion', 'automatico');
		estadoMock.sesionActual = sesionEnCurso();
		await montar();
		await vi.advanceTimersByTimeAsync(15_000);
		flushSync();
		await vi.advanceTimersByTimeAsync(800);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		expect(document.querySelector('h1')?.textContent).toBe(M.sesion.descansoTitulo);

		const ev = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(ev);
		flushSync();

		expect(ev.defaultPrevented).toBe(false);
		expect(document.querySelector('h1')?.textContent).toBe(M.sesion.descansoTitulo);
	});

	it('el atrás con Corregir cantidad abierto cierra la corrección y no navega', async () => {
		localStorage.setItem('modo-sesion', 'automatico');
		estadoMock.sesionActual = sesionEnCurso();
		await montar();
		await vi.advanceTimersByTimeAsync(15_000);
		flushSync();
		await vi.advanceTimersByTimeAsync(800);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		buscarBoton(M.sesion.botonAjustarReps)?.click();
		flushSync();
		expect(document.querySelector('h1')?.textContent).toBe(M.sesion.corregirTitulo);

		const ev = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(ev);
		flushSync();

		expect(ev.defaultPrevented).toBe(true);
		expect(document.querySelector('h1')?.textContent).toBe(M.sesion.descansoTitulo);
	});
});
