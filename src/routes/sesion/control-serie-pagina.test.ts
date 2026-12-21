// @vitest-environment jsdom
//
// La serie se puede cortar y reanudar sin perder lo hecho. Pruebas de la
// página con relojes simulados: la cuenta de arranque, la cantidad que se
// registra al finalizar, la pausa silenciosa de las ventanas y del segundo
// plano, y la preparación del ejercicio que sigue a un sustituto.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { ejercicioBase } from '$lib/../../tests/fixtures/ejercicio-base';
import { aplicarSerieCompletada, omitirEjercicio as omitirEjercicioMotor } from '$lib/motor/serie';
import { establecerCatalogo } from '$lib/catalogo/estado';
import type { SesionEnCurso } from '$lib/motor/schema';

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	sonarMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	vibrarMock: vi.fn(),
	completarSerieMock: vi.fn(),
	siguienteEjercicioMock: vi.fn(),
	sustituirMock: vi.fn(),
	obtenerSesionEnCursoMock: vi.fn(),
	obtenerHistorialMock: vi.fn(),
	sesionActual: null as SesionEnCurso | null,
}));

const sustitutoMock = vi.hoisted(() => ({ valor: null as unknown }));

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
	registrarDolor: () => Promise.resolve(),
	corregirDolor: () => Promise.resolve(),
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
	siguienteEjercicio: (...a: unknown[]) => estadoMock.siguienteEjercicioMock(...a),
	omitirEjercicio: (ahora: number) => {
		if (estadoMock.sesionActual) {
			Object.assign(estadoMock.sesionActual, omitirEjercicioMotor(estadoMock.sesionActual, ahora));
		}
	},
	registrarDolor: () => Promise.resolve(),
	corregirDolor: () => Promise.resolve(),
	sustituir: (...a: unknown[]) => {
		estadoMock.sustituirMock(...a);
		const s = estadoMock.sesionActual;
		if (s) s.plan[s.indice_ejercicio] = {
			...s.plan[s.indice_ejercicio],
			ejercicio_id: 'ej-t', reps_objetivo: 20, series: 2,
		};
	},
	cancelar: () => {},
	descartar: () => {},
	cerrar: async () => ({
		id: 'sesion-cierre-control', fecha: Date.now(), tipo: 'FULL_BODY',
		duracion_minutos: 1, cancelada_por_dolor: false, ejercicios: [],
	}),
}));
vi.mock('$lib/motor/generador', () => ({ generarSesion: () => ({ plan: [], patrones_sin_pool: [] }) }));
vi.mock('$lib/sesion/reporte-dolor', () => ({
	registrarReporte: async () => 'nuevo',
	buscarSustitutoDelReporte: async () => ({
		sustituto: sustitutoMock.valor,
		estados: [],
	}),
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

function sesionReps(series = 3): SesionEnCurso {
	return {
		tipo: 'FULL_BODY', fecha_inicio: 1_700_000_000_000,
		plan: [{ ejercicio_id: 'ej-a', series, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 }],
		indice_ejercicio: 0, indice_serie: 0, ejecutados: [], cancelada_por_dolor: false,
	};
}

function sesionTiempo(segundos = 20): SesionEnCurso {
	return {
		tipo: 'FULL_BODY', fecha_inicio: 1_700_000_000_000,
		plan: [{ ejercicio_id: 'ej-t', series: 2, reps_objetivo: segundos, rir_objetivo: 2, descanso_segundos: 60 }],
		indice_ejercicio: 0, indice_serie: 0, ejecutados: [], cancelada_por_dolor: false,
	};
}

describe('control de la serie en /sesion con relojes simulados', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	function buscarBoton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(el) => el.textContent?.trim() === texto,
		);
	}

	function dichos(): string[] {
		return estadoMock.anunciarPoliteMock.mock.calls.map((c) => String(c[0]));
	}

	function numeros(): string[] {
		return dichos().filter((t) => /^\d$/.test(t));
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		vi.useFakeTimers();
		localStorage.clear();
		Object.defineProperty(document, 'hidden', { value: false, configurable: true });
		estadoMock.perfil = perfilBase();
		estadoMock.sesionActual = null;
		sustitutoMock.valor = null;
		for (const mock of [
			estadoMock.sonarMock, estadoMock.anunciarPoliteMock, estadoMock.anunciarAssertiveMock,
			estadoMock.vibrarMock, estadoMock.completarSerieMock, estadoMock.siguienteEjercicioMock,
			estadoMock.sustituirMock,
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

	async function montar(modo: string, tiempo = false): Promise<void> {
		localStorage.setItem('modo-sesion', modo);
		if (tiempo) {
			establecerCatalogo([ejercicioBase({ id: 'ej-t', nombre: 'Plancha', medido_en: 'segundos' })]);
			estadoMock.sesionActual = sesionTiempo();
		} else {
			establecerCatalogo([ejercicioBase({ id: 'ej-a', nombre: 'Sentadilla' })]);
			estadoMock.sesionActual = sesionReps();
		}
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.advanceTimersByTimeAsync(0);
		flushSync();
	}

	async function avanzar(ms: number): Promise<void> {
		await vi.advanceTimersByTimeAsync(ms);
		flushSync();
	}

	it('reanudar en la repetición 4 dice 5 a 1 y vuelve a decir la 4', async () => {
		await montar('automatico');
		await avanzar(25_000);
		document.getElementById('piloto-pausa')?.click();
		flushSync();
		estadoMock.anunciarPoliteMock.mockClear();

		buscarBoton(M.sesion.botonReanudarPiloto)?.click();
		flushSync();
		await avanzar(5_000);

		expect(numeros()).toEqual(['5', '4', '3', '2', '1']); expect(dichos()).toContain('Repetición 4');
	});

	it('finalizar a los 25 s registra las 3 repeticiones hechas y el aviso del descanso lo dice', async () => {
		await montar('automatico');
		await avanzar(25_000);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();

		expect(estadoMock.completarSerieMock).toHaveBeenCalledWith(3, null, expect.any(Number));
		await avanzar(1_500);
		expect(dichos()).toContain('Serie 1 de 3 completada, con 3 repeticiones. Descansa 1 minuto.');
	});

	it('finalizar un sostén de 20 a los 12 segundos registra 12', async () => {
		await montar('automatico', true);
		await avanzar(27_000);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();

		expect(estadoMock.completarSerieMock).toHaveBeenCalledWith(12, null, expect.any(Number));
	});

	it('abrir Cómo se hace congela la cuenta, no dice En pausa y devuelve el foco a Reanudar', async () => {
		await montar('automatico');
		await avanzar(5_000);
		buscarBoton(M.sesion.botonComoHacer)?.click();
		flushSync();
		const antes = estadoMock.anunciarPoliteMock.mock.calls.length;
		const cuenta = document.querySelector('.tabular-nums')?.textContent;

		await avanzar(5_000);
		expect(document.querySelector('.tabular-nums')?.textContent).toBe(cuenta);
		expect(estadoMock.anunciarPoliteMock.mock.calls.length).toBe(antes);
		expect(dichos()).not.toContain(M.sesion.anuncioEnPausa);

		(document.querySelector('[role="dialog"] button') as HTMLElement | null)?.click();
		flushSync();
		expect(document.getElementById('piloto-pausa')?.textContent?.trim()).toBe(M.sesion.botonReanudarPiloto);
		expect(document.activeElement).toBe(document.getElementById('piloto-pausa'));
	});

	it('omitir la preparación con más de cinco segundos deja la cuenta en 5', async () => {
		await montar('automatico');
		await avanzar(5_000);
		estadoMock.anunciarPoliteMock.mockClear();

		buscarBoton(M.sesion.botonOmitirPreparacion)?.click();
		flushSync();
		await avanzar(5_000);
		expect(numeros().slice(0, 5)).toEqual(['5', '4', '3', '2', '1']);
		expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeDefined();
	});

	it('omitir la preparación con cinco o menos segundos empieza ya', async () => {
		await montar('automatico');
		await avanzar(12_000);
		estadoMock.anunciarPoliteMock.mockClear();

		buscarBoton(M.sesion.botonOmitirPreparacion)?.click();
		flushSync();
		await avanzar(1_000);
		expect(dichos()).not.toContain('5');
		expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeDefined();
	});

	it('omitir el descanso da la cuenta de arranque entera', async () => {
		await montar('automatico', true);
		await avanzar(35_000);
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();
		estadoMock.anunciarPoliteMock.mockClear();

		await avanzar(800);
		buscarBoton(M.sesion.botonSaltarDescanso)?.click();
		flushSync();
		expect(buscarBoton(M.sesion.botonOmitirPreparacion)).toBeDefined();
		await avanzar(5_000);
		expect(numeros()).toEqual(['5', '4', '3', '2', '1']);
	});

	it('en manual Iniciar da la cuenta y el sostén pasa al descanso', async () => {
		await montar('manual', true);
		estadoMock.anunciarPoliteMock.mockClear();
		buscarBoton(M.sesion.sostenerEmpezar)?.click();
		flushSync();

		await avanzar(5_000);
		expect(numeros()).toEqual(['5', '4', '3', '2', '1']);
		await avanzar(20_000);
		expect(estadoMock.completarSerieMock).toHaveBeenCalledWith(20, null, expect.any(Number));
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();
	});

	it('el sustituto se prepara desde cero con su cantidad', async () => {
		establecerCatalogo([
			ejercicioBase({ id: 'ej-a', nombre: 'Sentadilla' }),
			ejercicioBase({ id: 'ej-t', nombre: 'Plancha', medido_en: 'segundos' }),
		]);
		sustitutoMock.valor = { id: 'ej-t', nombre: 'Plancha' };
		localStorage.setItem('modo-sesion', 'automatico');
		estadoMock.sesionActual = sesionReps(1);
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.advanceTimersByTimeAsync(0);
		flushSync();
		await avanzar(15_000);

		buscarBoton(M.sesion.botonReportarDolor)?.click();
		flushSync();
		(document.querySelector('input[name="zonas-dolor"]') as HTMLElement)?.click();
		flushSync();
		buscarBoton(M.sesion.botonConfirmar)?.click();
		flushSync();
		const continuar = await vi.waitFor(() => {
			const b = buscarBoton(M.sesion.botonContinuarCambio);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		}, { timeout: 3000 });
		continuar.click();
		flushSync();
		await avanzar(1_500);

		expect(dichos()).toContain('Sigue con Plancha, 2 series de 20 segundos. Se inicia en 15 segundos.');
	});

	it('el descanso que termina oculto deja la serie en pausa y avisa al volver', async () => {
		await montar('automatico');
		await avanzar(15_000);
		await avanzar(800);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		estadoMock.anunciarPoliteMock.mockClear();

		Object.defineProperty(document, 'hidden', { value: true, configurable: true });
		document.dispatchEvent(new Event('visibilitychange'));
		flushSync();
		await avanzar(59_000);
		estadoMock.anunciarPoliteMock.mockClear();
		estadoMock.sonarMock.mockClear();
		await avanzar(2_000);
		expect(buscarBoton(M.sesion.botonReanudarPiloto)).toBeDefined();
		expect(dichos()).not.toContain(M.sesion.anuncioEnPausa);
		expect(dichos()).not.toContain('1');
		expect(estadoMock.sonarMock).not.toHaveBeenCalledWith('repeticion');
		expect(estadoMock.sonarMock).not.toHaveBeenCalledWith('largada');

		Object.defineProperty(document, 'hidden', { value: false, configurable: true });
		document.dispatchEvent(new Event('visibilitychange'));
		flushSync();
		expect(dichos()).toContain(M.sesion.anuncioEnPausa);

		estadoMock.anunciarPoliteMock.mockClear();
		buscarBoton(M.sesion.botonReanudarPiloto)?.click();
		flushSync();
		await avanzar(5_000);
		expect(numeros()).toEqual(['5', '4', '3', '2', '1']); expect(dichos()).toContain('Repetición 1');
	});

	it('el descanso que termina con la app congelada deja la serie en pausa y dice En pausa al volver', async () => {
		await montar('automatico');
		await avanzar(15_000);
		await avanzar(800);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		const inicioDescanso = Date.now();
		estadoMock.anunciarPoliteMock.mockClear();
		estadoMock.sonarMock.mockClear();

		Object.defineProperty(document, 'hidden', { value: true, configurable: true });
		document.dispatchEvent(new Event('visibilitychange'));
		flushSync();
		vi.setSystemTime(inicioDescanso + 90_000);
		Object.defineProperty(document, 'hidden', { value: false, configurable: true });
		document.dispatchEvent(new Event('visibilitychange'));
		flushSync();
		estadoMock.anunciarPoliteMock.mockClear();
		estadoMock.sonarMock.mockClear();
		await avanzar(1_000);

		expect(buscarBoton(M.sesion.botonReanudarPiloto)).toBeDefined();
		expect(estadoMock.sonarMock).not.toHaveBeenCalledWith('repeticion');
		expect(estadoMock.sonarMock).not.toHaveBeenCalledWith('largada');
		expect(dichos()).toContain(M.sesion.anuncioEnPausa);
		expect(numeros()).toEqual([]);
	});

	it('salir durante una serie la pausa sin anunciar y al volver dice En pausa', async () => {
		await montar('automatico');
		await avanzar(5_000);
		estadoMock.anunciarPoliteMock.mockClear();

		Object.defineProperty(document, 'hidden', { value: true, configurable: true });
		document.dispatchEvent(new Event('visibilitychange'));
		flushSync();
		expect(buscarBoton(M.sesion.botonReanudarPiloto)).toBeDefined();
		expect(dichos()).not.toContain(M.sesion.anuncioEnPausa);
		const cuenta = document.querySelector('.tabular-nums')?.textContent;
		await avanzar(5_000);
		expect(document.querySelector('.tabular-nums')?.textContent).toBe(cuenta);

		Object.defineProperty(document, 'hidden', { value: false, configurable: true });
		document.dispatchEvent(new Event('visibilitychange'));
		flushSync();
		expect(dichos()).toContain(M.sesion.anuncioEnPausa);
	});

	it('manual por tiempo: Iniciar muestra Pausar sin mover el foco y la cuenta sigue hasta el descanso', async () => {
		await montar('manual', true);
		const focoAntes = document.activeElement;

		buscarBoton(M.sesion.sostenerEmpezar)?.click();
		flushSync();
		expect(document.getElementById('piloto-pausa')).toBeDefined();
		expect(buscarBoton(M.sesion.botonPausar)).toBeDefined();
		expect(document.activeElement).toBe(focoAntes);

		await avanzar(5_000);
		buscarBoton(M.sesion.botonComoHacer)?.click();
		flushSync();
		(document.querySelector('[role="dialog"] button') as HTMLElement | null)?.click();
		flushSync();
		expect(document.activeElement).toBe(document.getElementById('piloto-pausa'));
		expect(document.getElementById('piloto-pausa')?.textContent?.trim()).toBe(M.sesion.botonReanudarPiloto);

		buscarBoton(M.sesion.botonReanudarPiloto)?.click();
		flushSync();
		await avanzar(5_000);
		await avanzar(20_000);
		expect(estadoMock.completarSerieMock).toHaveBeenCalledWith(20, null, expect.any(Number));
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();
	});


	it('Seguir entrenando devuelve el foco a Reanudar en automático y en manual', async () => {
		for (const modo of ['automatico', 'manual']) {
			if (instancia) { unmount(instancia); instancia = undefined; }
			await montar(modo, modo === 'manual');
			if (modo === 'manual') {
				buscarBoton(M.sesion.sostenerEmpezar)?.click();
				flushSync();
			}
			await avanzar(5_000);
			buscarBoton(M.sesion.botonTerminarSesion)?.click();
			flushSync();
			buscarBoton(M.sesion.botonSeguirEntrenando)?.click();
			flushSync();
			expect(document.getElementById('piloto-pausa')?.textContent?.trim()).toBe(M.sesion.botonReanudarPiloto);
			expect(document.activeElement).toBe(document.getElementById('piloto-pausa'));
		}
	});

	it('cancelar Reportar dolor devuelve el foco a Reanudar en automático y en manual', async () => {
		for (const modo of ['automatico', 'manual']) {
			if (instancia) { unmount(instancia); instancia = undefined; }
			await montar(modo, modo === 'manual');
			if (modo === 'manual') {
				buscarBoton(M.sesion.sostenerEmpezar)?.click();
				flushSync();
			}
			await avanzar(5_000);
			buscarBoton(M.sesion.botonReportarDolor)?.click();
			flushSync();
			buscarBoton(M.sesion.botonCancelar)?.click();
			flushSync();
			expect(document.getElementById('piloto-pausa')?.textContent?.trim()).toBe(M.sesion.botonReanudarPiloto);
			expect(document.activeElement).toBe(document.getElementById('piloto-pausa'));
		}
	});


	it('omitir el descanso en automático no avisa lo que sigue; en manual sí', async () => {
		await montar('automatico', true);
		await avanzar(35_000);
		estadoMock.anunciarPoliteMock.mockClear();
		await avanzar(800);
		buscarBoton(M.sesion.botonSaltarDescanso)?.click();
		flushSync();
		await avanzar(1_500);
		expect(dichos().some((t) => t.startsWith('Sigue con'))).toBe(false);

		if (instancia) { unmount(instancia); instancia = undefined; }
		await montar('manual', true);
		buscarBoton(M.sesion.sostenerEmpezar)?.click();
		flushSync();
		await avanzar(25_000);
		estadoMock.anunciarPoliteMock.mockClear();
		await avanzar(800);
		buscarBoton(M.sesion.botonSaltarDescanso)?.click();
		flushSync();
		await avanzar(1_500);
		expect(dichos()).toContain('Serie 2 de 2, 20 segundos.');
	});


	it('omitir el último ejercicio no suena ni avisa qué sigue', async () => {
		localStorage.setItem('modo-sesion', 'automatico');
		establecerCatalogo([ejercicioBase({ id: 'ej-a', nombre: 'Sentadilla' })]);
		estadoMock.sesionActual = sesionReps(1);
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.advanceTimersByTimeAsync(0);
		flushSync();
		await avanzar(5_000);
		estadoMock.sonarMock.mockClear();
		estadoMock.anunciarPoliteMock.mockClear();

		buscarBoton(M.sesion.botonReportarDolor)?.click();
		flushSync();
		(document.querySelector('input[name="zonas-dolor"]') as HTMLElement | null)?.click();
		flushSync();
		buscarBoton(M.sesion.botonConfirmar)?.click();
		flushSync();
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonOmitirPatron)).toBeDefined(), { timeout: 3000 });
		buscarBoton(M.sesion.botonOmitirPatron)?.click();
		flushSync();

		expect(estadoMock.sonarMock).not.toHaveBeenCalledWith('inicio-serie');
		expect(dichos().some((t) => t.startsWith('Sigue con'))).toBe(false);
	});


	it('abrir Cómo se hace a los 500 ms descarta el aviso de la preparación', async () => {
		await montar('automatico');
		await avanzar(500);
		estadoMock.anunciarPoliteMock.mockClear();

		buscarBoton(M.sesion.botonComoHacer)?.click();
		flushSync();
		await avanzar(3_000);

		expect(dichos().some((t) => t.includes('Se inicia en'))).toBe(false);
	});

});
