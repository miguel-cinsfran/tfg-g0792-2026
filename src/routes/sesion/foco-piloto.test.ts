// @vitest-environment jsdom
//
// Foco y Pausar en la pantalla de la sesión con reloj simulado. Pausar es un
// solo nodo desde la preparación hasta el descanso en automático; el foco se
// mueve solo cuando cambia la acción principal o cuando sale de la página.
// Armado como piloto-pagina.test.ts: los mismos mocks, la página montada.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { ejercicioBase } from '$lib/../../tests/fixtures/ejercicio-base';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { aplicarSerieCompletada, omitirEjercicio as omitirEjercicioMotor } from '$lib/motor/serie';
import type { SesionEnCurso } from '$lib/motor/schema';

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
	precargarMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	vibrarMock: vi.fn(),
	callarFondoMock: vi.fn(),
	reproducirFondoMock: vi.fn(),
	generarSesionMock: vi.fn(),
	comenzarMock: vi.fn(),
	siguienteEjercicioMock: vi.fn(),
	sustituirMock: vi.fn(),
	obtenerSesionEnCursoMock: vi.fn(),
	borrarSesionEnCursoMock: vi.fn(),
	obtenerHistorialMock: vi.fn(),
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
	precargar: (...args: unknown[]) => estadoMock.precargarMock(...args), sonidosActivados: () => false,
}));

vi.mock('$lib/sonido/musica', () => ({
	callarFondo: (...args: unknown[]) => estadoMock.callarFondoMock(...args),
	reproducirFondo: (...args: unknown[]) => estadoMock.reproducirFondoMock(...args),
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
	obtenerHistorial: (...args: unknown[]) => estadoMock.obtenerHistorialMock(...args),
	obtenerUltimaSesion: () => Promise.resolve(null),
}));

vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: (...args: unknown[]) => estadoMock.obtenerSesionEnCursoMock(...args),
	borrarSesionEnCurso: (...args: unknown[]) => estadoMock.borrarSesionEnCursoMock(...args),
}));

vi.mock('$lib/stores/sesion.svelte', () => ({
	obtenerSesion: () => estadoMock.sesionActual,
	comenzar: (...args: unknown[]) => estadoMock.comenzarMock(...args),
	restaurar: () => {},
	completarSerie: (...args: unknown[]) => {
		estadoMock.completarSerieMock(...args);
		if (estadoMock.sesionActual) {
			Object.assign(estadoMock.sesionActual, aplicarSerieCompletada(
				estadoMock.sesionActual, args[0] as number, args[1] as number | null, args[2] as number,
			));
		}
	},
	corregirUltimaSerie: () => {},
	siguienteEjercicio: (...args: unknown[]) => estadoMock.siguienteEjercicioMock(...args),
	omitirEjercicio: (ahora: number) => {
		if (estadoMock.sesionActual) {
			Object.assign(estadoMock.sesionActual, omitirEjercicioMotor(estadoMock.sesionActual, ahora));
		}
	},
	registrarDolor: () => Promise.resolve(),
	corregirDolor: () => Promise.resolve(),
	sustituir: (...args: unknown[]) => estadoMock.sustituirMock(...args),
	cancelar: () => {},
	descartar: () => {},
	cerrar: async () => ({}),
}));

vi.mock('$lib/motor/generador', () => ({
	generarSesion: (...args: unknown[]) => estadoMock.generarSesionMock(...args),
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

function sesionTiempo(series = 2): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: Date.now(),
		plan: [
			{ ejercicio_id: 'ej-t', series, reps_objetivo: 30, rir_objetivo: 2, descanso_segundos: 60 },
		],
		indice_ejercicio: 0,
		indice_serie: 0,
		ejecutados: [],
		cancelada_por_dolor: false,
	};
}

describe('foco y Pausar en /sesion con reloj simulado', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	function buscarBoton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(el) => el.textContent?.trim() === texto,
		);
	}

	function pausa(): HTMLElement | null {
		return document.getElementById('piloto-pausa');
	}

	function finalizarSerie(): HTMLElement | null {
		return document.getElementById('sesion-finalizar-serie');
	}

	function cuenta(): string | null | undefined {
		return document.querySelector('.tabular-nums')?.textContent;
	}

	function anilloVisible(): string {
		return document.querySelector('.anillo-tiempo')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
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

	async function montar(): Promise<void> {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.advanceTimersByTimeAsync(0);
		flushSync();
	}

	async function montarReps(modo: string, series = 3): Promise<void> {
		localStorage.setItem('modo-sesion', modo);
		establecerCatalogo([ejercicioBase({ id: 'ej-a', nombre: 'Sentadilla de prueba' })]);
		estadoMock.sesionActual = sesionReps(series);
		await montar();
	}

	async function montarTiempo(modo: string, series = 2): Promise<void> {
		localStorage.setItem('modo-sesion', modo);
		establecerCatalogo([ejercicioBase({ id: 'ej-t', nombre: 'Plancha', medido_en: 'segundos' })]);
		estadoMock.sesionActual = sesionTiempo(series);
		await montar();
	}

	async function avanzar(ms: number): Promise<void> {
		await vi.advanceTimersByTimeAsync(ms);
		flushSync();
	}

	function tocar(el: HTMLElement | undefined): void {
		el?.click();
		flushSync();
	}

	it('automático: Pausar es el mismo nodo en la preparación, el ritmo, el descanso y la segunda serie', async () => {
		await montarReps('automatico', 3);
		const nodo = pausa();
		expect(nodo).not.toBeNull();
		expect(document.activeElement).toBe(nodo);

		await avanzar(15_000);
		expect(pausa()).toBe(nodo);
		expect(document.activeElement).toBe(nodo);

		// Cierra la serie sola y entra al descanso.
		await avanzar(30_000);
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();
		expect(pausa()).toBe(nodo);
		expect(document.activeElement).toBe(nodo);

		// El descanso termina y la segunda serie arranca sin preparar.
		await avanzar(60_000);
		expect(pausa()).toBe(nodo);
		expect(document.activeElement).toBe(nodo);

		await avanzar(30_000);
		expect(estadoMock.completarSerieMock).toHaveBeenCalledTimes(2);
		expect(pausa()).toBe(nodo);
		expect(document.activeElement).toBe(nodo);
	});

	it('el reloj visible del anillo baja un segundo en la preparación', async () => {
		await montarReps('automatico', 2);
		expect(anilloVisible()).toBe('Preparación 0:15');

		await avanzar(1_000);
		expect(anilloVisible()).toBe('Preparación 0:14');
	});

	it('automático: con el foco en Volver al inicio durante el ritmo, el paso al descanso no lo mueve', async () => {
		await montarReps('automatico', 2);
		await avanzar(15_000);

		const volver = document.querySelector('header button') as HTMLElement;
		volver.focus();
		expect(document.activeElement).toBe(volver);

		await avanzar(30_000);
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();
		expect(document.activeElement).toBe(volver);
	});

	it('automático: con el foco en Finalizar sesión durante el ritmo, al entrar al descanso el foco va a Pausar', async () => {
		await montarReps('automatico', 2);
		await avanzar(15_000);

		const terminar = buscarBoton(M.sesion.botonTerminarSesion) as HTMLElement;
		terminar.focus();
		expect(document.activeElement).toBe(terminar);

		await avanzar(30_000);
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();
		expect(document.activeElement).toBe(pausa());
	});

	it('automático por tiempo: Pausar es el mismo nodo de la preparación al sostener y al descanso', async () => {
		await montarTiempo('automatico', 2);
		const nodo = pausa();
		expect(document.activeElement).toBe(nodo);

		await avanzar(15_000);
		expect(pausa()).toBe(nodo);
		expect(document.activeElement).toBe(nodo);

		await avanzar(30_000);
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();
		expect(pausa()).toBe(nodo);
		expect(document.activeElement).toBe(nodo);
	});

	it('descanso en pausa: la cuenta no avanza ni se anuncia ni suena, y el botón dice En pausa', async () => {
		await montarReps('automatico', 2);
		await avanzar(15_000);
		await avanzar(800);
		tocar(finalizarSerie() ?? undefined);

		await avanzar(2_000);
		expect(cuenta()).toBe('0:58');

		tocar(pausa() ?? undefined);
		expect(buscarBoton(M.sesion.botonReanudarPiloto)).toBeDefined();
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith(M.sesion.anuncioEnPausa);

		const anunciosAntes = estadoMock.anunciarPoliteMock.mock.calls.length;
		const sonidosAntes = estadoMock.sonarMock.mock.calls.length;
		await avanzar(5_000);
		expect(cuenta()).toBe('0:58');
		expect(estadoMock.anunciarPoliteMock.mock.calls.length).toBe(anunciosAntes);
		expect(estadoMock.sonarMock.mock.calls.length).toBe(sonidosAntes);
	});

	it('descanso en pausa: al pasar el tiempo no suena el final ni se sale del descanso', async () => {
		await montarReps('automatico', 2);
		await avanzar(15_000);
		await avanzar(800);
		tocar(finalizarSerie() ?? undefined);
		tocar(pausa() ?? undefined);

		await avanzar(70_000);
		expect(buscarBoton(M.sesion.botonReanudarPiloto)).toBeDefined();
		expect(estadoMock.sonarMock).not.toHaveBeenCalledWith('fin-descanso');
		expect(estadoMock.sonarMock).not.toHaveBeenCalledWith('aviso-descanso');
	});

	it('descanso en pausa: Reanudar sigue desde el mismo segundo y anuncia Reanudado', async () => {
		await montarReps('automatico', 2);
		await avanzar(15_000);
		await avanzar(800);
		tocar(finalizarSerie() ?? undefined);
		await avanzar(2_000);
		tocar(pausa() ?? undefined);
		await avanzar(5_000);

		tocar(buscarBoton(M.sesion.botonReanudarPiloto));
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith(M.sesion.anuncioReanudado);
		expect(pausa()?.textContent?.trim()).toBe(M.sesion.botonPausar);

		await avanzar(2_000);
		expect(cuenta()).toBe('0:56');
	});

	it('descanso en pausa: +30 segundos suma y no reanuda', async () => {
		await montarReps('automatico', 2);
		await avanzar(15_000);
		await avanzar(800);
		tocar(finalizarSerie() ?? undefined);
		tocar(pausa() ?? undefined);

		tocar(buscarBoton(M.sesion.botonSumarDescanso));
		expect(cuenta()).toBe('1:30');
		expect(buscarBoton(M.sesion.botonReanudarPiloto)).toBeDefined();

		await avanzar(5_000);
		expect(cuenta()).toBe('1:30');
	});

	it('descanso en pausa: omitir deja el descanso en pausa y el siguiente corre', async () => {
		await montarReps('automatico', 3);
		await avanzar(15_000);
		await avanzar(800);
		tocar(finalizarSerie() ?? undefined);
		tocar(pausa() ?? undefined);

		tocar(buscarBoton(M.sesion.botonSaltarDescanso));
		expect(document.activeElement).toBe(pausa());

		await avanzar(2_000);
		expect(buscarBoton(M.sesion.botonReanudarPiloto)).toBeUndefined();
		expect(anilloVisible()).toContain(M.sesion.preparacionEtiqueta);
	});

	it('manual: no hay Pausar y el foco va al título en el ejercicio y en el descanso', async () => {
		await montarReps('manual', 2);
		const titulo = document.querySelector('h1');
		expect(pausa()).toBeNull();
		expect(document.activeElement).toBe(titulo);

		tocar(buscarBoton(M.sesion.botonSerieTerminada));
		expect(pausa()).toBeNull();
		expect(document.activeElement).toBe(document.querySelector('h1'));
		expect(document.querySelector('h1')?.textContent).toBe(M.sesion.descansoTitulo);
	});
});
