// @vitest-environment jsdom
// El descanso conserva lo que falta al abrir ventanas, vuelve a decir los
// últimos segundos al alargarse, comparte la confirmación de finalizar y
// no cambia el texto del lector en cada segundo.
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import Temporizador from '$lib/components/Temporizador.svelte';
import { M } from '$lib/mensajes/ui';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { ejercicioBase } from '$lib/../../tests/fixtures/ejercicio-base';
import { establecerCatalogo } from '$lib/catalogo/estado';
import type { SesionCompletada, SesionEnCurso } from '$lib/motor/schema';

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	anunciarErrorMock: vi.fn(),
	vibrarMock: vi.fn(),
	comenzarMock: vi.fn(),
	registrarDolorMock: vi.fn(),
	corregirDolorMock: vi.fn(),
	siguienteEjercicioMock: vi.fn(),
	sustituirMock: vi.fn(),
	sustitutoReporte: null as unknown,
	obtenerSesionEnCursoMock: vi.fn(),
	borrarSesionEnCursoMock: vi.fn(),
	obtenerHistorialMock: vi.fn(),
	guardarEstadoMock: vi.fn(),
	progresarMock: vi.fn(),
	retrocederMock: vi.fn(),
	evaluarMock: vi.fn(),
	sesionActual: null as SesionEnCurso | null,
	cerrarResultado: {} as SesionCompletada,
	cerrarPromesa: null as Promise<SesionCompletada> | null,
	cerrarMock: vi.fn(),
	descartarMock: vi.fn(),
	cancelarMock: vi.fn(),
	completarSerieMock: vi.fn(),
	generarSesionMock: vi.fn(),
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
	anunciarError: (...args: unknown[]) => estadoMock.anunciarErrorMock(...args),
}));

vi.mock('$lib/db/perfil', () => ({
	obtenerPerfil: () => Promise.resolve(estadoMock.perfil),
}));

vi.mock('$lib/db/estado', () => ({
	obtenerEstadosTodos: () => Promise.resolve([]),
	bloquearEjercicio: () => Promise.resolve(),
	ampliarBloqueo: () => Promise.resolve(),
	guardarEstado: (...args: unknown[]) => estadoMock.guardarEstadoMock(...args),
}));

vi.mock('$lib/motor/progresion', () => ({
	progresar: (...args: unknown[]) => estadoMock.progresarMock(...args),
	retroceder: (...args: unknown[]) => estadoMock.retrocederMock(...args),
}));

vi.mock('$lib/motor/progresion-sugerida', () => ({
	evaluarProgresionesSugeridas: (...args: unknown[]) => estadoMock.evaluarMock(...args),
	evaluarSugerenciasDeCierre: (...args: unknown[]) => estadoMock.evaluarMock(...args),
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
	completarSerie: (...args: unknown[]) => estadoMock.completarSerieMock(...args),
	corregirUltimaSerie: () => {},
	siguienteEjercicio: (...args: unknown[]) => estadoMock.siguienteEjercicioMock(...args),
	registrarDolor: (...args: unknown[]) => estadoMock.registrarDolorMock(...args),
	corregirDolor: (...args: unknown[]) => estadoMock.corregirDolorMock(...args),
	sustituir: (...args: unknown[]) => estadoMock.sustituirMock(...args),
	cancelar: (...args: unknown[]) => estadoMock.cancelarMock(...args),
	descartar: (...args: unknown[]) => estadoMock.descartarMock(...args),
	cerrar: (...args: unknown[]) => {
		estadoMock.cerrarMock(...args);
		return estadoMock.cerrarPromesa ?? Promise.resolve(estadoMock.cerrarResultado);
	},
}));

vi.mock('$lib/sesion/reporte-dolor', async () => {
	const real = await vi.importActual<typeof import('$lib/sesion/reporte-dolor')>(
		'$lib/sesion/reporte-dolor',
	);
	return {
		...real,
		buscarSustitutoDelReporte: async (ejercicio: unknown, zonas: unknown, catalogo: unknown, perfil: unknown, plan: unknown) => {
			const resultado = await real.buscarSustitutoDelReporte(
				ejercicio as Parameters<typeof real.buscarSustitutoDelReporte>[0],
				zonas as Parameters<typeof real.buscarSustitutoDelReporte>[1],
				catalogo as Parameters<typeof real.buscarSustitutoDelReporte>[2],
				perfil as Parameters<typeof real.buscarSustitutoDelReporte>[3],
				plan as Parameters<typeof real.buscarSustitutoDelReporte>[4],
			);
			return { ...resultado, sustituto: estadoMock.sustitutoReporte };
		},
	};
});

vi.mock('$lib/motor/generador', () => ({
	generarSesion: (...args: unknown[]) => estadoMock.generarSesionMock(...args),
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

describe('El descanso vuelve a empezar entero', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	function buscarBoton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === texto,
		);
	}

	function cuenta(): string {
		return document.querySelector('p [aria-hidden="true"]')?.textContent?.trim() ?? '';
	}

	function dialogo(): HTMLElement | null {
		return document.body.querySelector('[role="dialog"]');
	}

	function sesionEnDescanso(descanso: number, ejecutados: SesionEnCurso['ejecutados'] = []): SesionEnCurso {
		return {
			tipo: 'FULL_BODY',
			fecha_inicio: Date.now(),
			plan: [
				{ ejercicio_id: 'ej-a', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: descanso },
			],
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados,
			cancelada_por_dolor: false,
		};
	}

	async function llegarADescanso(descanso: number, ejecutados: SesionEnCurso['ejecutados'] = []): Promise<void> {
		estadoMock.sesionActual = sesionEnDescanso(descanso, ejecutados);
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		const serie = await vi.waitFor(() => {
			const b = buscarBoton(M.sesion.botonSerieTerminada);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		serie.click();
		flushSync();
		await vi.waitFor(() => {
			expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();
		});
	}

	function sesionEnEjercicio(series: number, indiceSerie: number): SesionEnCurso {
		return {
			tipo: 'FULL_BODY',
			fecha_inicio: 1_700_000_000_000,
			plan: [{ ejercicio_id: 'ej-a', series, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90 }],
			indice_ejercicio: 0,
			indice_serie: indiceSerie,
			ejecutados: [],
			cancelada_por_dolor: false,
		};
	}

	function historialDeChequeo(): SesionCompletada[] {
		return [
			{
				id: 'semana-anterior',
				fecha: 1_600_000_000_000,
				tipo: 'FULL_BODY',
				duracion_minutos: 20,
				cancelada_por_dolor: false,
				ejercicios: [],
			},
		];
	}

	async function montarEn(modo: 'manual' | 'automatico', sesion: SesionEnCurso, historial: SesionCompletada[] = []): Promise<void> {
		if (instancia) {
			unmount(instancia);
			instancia = undefined;
		}
		localStorage.setItem('modo-sesion', modo);
		estadoMock.sesionActual = sesion;
		estadoMock.obtenerHistorialMock.mockResolvedValue(historial);
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await new Promise((r) => setTimeout(r, 0));
		flushSync();
		if (modo === 'automatico') {
			await vi.advanceTimersByTimeAsync(15_000);
			flushSync();
		}
		await vi.waitFor(() => {
			expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeDefined();
		});
	}

	function focoConNombre(): void {
		const activo = document.activeElement;
		expect(activo).not.toBeNull();
		expect(activo).not.toBe(document.body);
	}

	function pulsar(texto: string): void {
		const boton = buscarBoton(texto);
		expect(boton).toBeDefined();
		boton?.focus();
		boton?.click();
		flushSync();
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.setItem('modo-sesion', 'manual');
		vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
		estadoMock.perfil = perfilBase();
		estadoMock.sesionActual = null;
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.anunciarAssertiveMock.mockReset();
		estadoMock.vibrarMock.mockReset();
		estadoMock.sonarMock.mockReset();
		estadoMock.cerrarMock.mockReset();
		estadoMock.cerrarPromesa = null;
		estadoMock.completarSerieMock.mockReset();
		estadoMock.guardarEstadoMock.mockReset();
		estadoMock.gotoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.borrarSesionEnCursoMock.mockReset();
		estadoMock.borrarSesionEnCursoMock.mockResolvedValue(undefined);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		estadoMock.sustitutoReporte = null;
		estadoMock.generarSesionMock.mockReset();
		estadoMock.generarSesionMock.mockReturnValue({ plan: [], patrones_sin_pool: [] });
		estadoMock.evaluarMock.mockReset();
		estadoMock.evaluarMock.mockReturnValue([]);
		establecerCatalogo([ejercicioBase({ id: 'ej-a', nombre: 'Sentadilla' })]);
		estadoMock.cerrarResultado = {
			id: 'sesion-descanso',
			fecha: Date.now(),
			tipo: 'FULL_BODY',
			duracion_minutos: 5,
			cancelada_por_dolor: false,
			ejercicios: [],
		};
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		vi.useRealTimers();
		localStorage.removeItem('modo-sesion');
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
	});

	it('abrir la corrección detiene la cuenta y al volver sigue con los segundos que faltaban', async () => {
		await llegarADescanso(90);
		await vi.advanceTimersByTimeAsync(40_000);
		flushSync();
		expect(cuenta()).toBe('Descanso: 50 segundos');

		buscarBoton(M.sesion.botonAjustarReps)?.click();
		flushSync();
		expect(buscarBoton(M.sesion.botonVolverDescanso)).toBeDefined();

		await vi.advanceTimersByTimeAsync(20_000);
		flushSync();
		buscarBoton(M.sesion.botonVolverDescanso)?.click();
		flushSync();

		expect(cuenta()).toBe('Descanso: 50 segundos');
		await vi.advanceTimersByTimeAsync(1_000);
		flushSync();
		expect(cuenta()).toBe('Descanso: 49 segundos');
	});

	it('cancelar un reporte de dolor conserva lo que faltaba del descanso', async () => {
		await llegarADescanso(90);
		await vi.advanceTimersByTimeAsync(40_000);
		flushSync();
		expect(cuenta()).toBe('Descanso: 50 segundos');

		buscarBoton(M.sesion.botonReportarDolor)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.dolorZonasLeyenda);
		});
		await vi.advanceTimersByTimeAsync(20_000);
		flushSync();

		buscarBoton(M.sesion.botonCancelar)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();
		});
		expect(cuenta()).toBe('Descanso: 50 segundos');
	});

	it('+30 segundos con cuatro por delante vuelve a decir 5, 4, 3, 2 y 1 y avisa a los 3', async () => {
		await llegarADescanso(10);
		await vi.advanceTimersByTimeAsync(6_000);
		flushSync();
		expect(cuenta()).toBe('Descanso: 4 segundos');

		estadoMock.anunciarPoliteMock.mockClear();
		estadoMock.vibrarMock.mockClear();
		buscarBoton(M.sesion.botonSumarDescanso)?.click();
		flushSync();
		expect(cuenta()).toBe('Descanso: 34 segundos');
		await vi.advanceTimersByTimeAsync(34_000);
		flushSync();

		const dichos = estadoMock.anunciarPoliteMock.mock.calls.map((c) => c[0]);
		for (const numero of ['5', '4', '3', '2', '1']) {
			expect(dichos.filter((d) => d === numero)).toEqual([numero]);
		}
		expect(estadoMock.vibrarMock.mock.calls.filter((c) => c[0] === 'descanso-aviso')).toHaveLength(1);
	});

	it('+30 segundos vuelve a avisar a los 3 aunque ya hubiera sonado en este descanso', async () => {
		await llegarADescanso(10);
		await vi.advanceTimersByTimeAsync(7_000);
		flushSync();
		expect(estadoMock.vibrarMock.mock.calls.filter((c) => c[0] === 'descanso-aviso')).toHaveLength(1);

		buscarBoton(M.sesion.botonSumarDescanso)?.click();
		flushSync();
		await vi.advanceTimersByTimeAsync(33_000);
		flushSync();
		expect(estadoMock.vibrarMock.mock.calls.filter((c) => c[0] === 'descanso-aviso')).toHaveLength(2);
	});

	it('Finalizar sesión en el descanso abre la misma ventana y cierra con las series hechas', async () => {
		await llegarADescanso(90, [
			{
				ejercicio_id: 'ej-a',
				series_planificadas: 2,
				series_completadas: 1,
				reps_planificadas: 10,
				reps_reales: [10],
				rir_declarado: [null],
				zonas_dolor_reportadas: [],
			},
		]);
		const terminar = buscarBoton(M.sesion.botonTerminarSesion);
		expect(terminar).toBeDefined();
		terminar?.focus();
		terminar?.click();
		flushSync();
		expect(dialogo()?.textContent).toContain(M.sesion.tituloTerminarSesion);

		buscarBoton(M.sesion.botonSeguirEntrenando)?.click();
		flushSync();
		expect(document.activeElement).toBe(terminar);

		terminar?.click();
		flushSync();
		buscarBoton(M.sesion.botonConfirmarTerminar)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.anuncioSesionCompletada);
		});
		expect(estadoMock.cerrarMock).toHaveBeenCalledTimes(1);
	});

	it('Seguir entrenando reanuda el descanso que detuvo la ventana de finalizar', async () => {
		await llegarADescanso(90);
		await vi.advanceTimersByTimeAsync(40_000);
		flushSync();
		expect(cuenta()).toBe('Descanso: 50 segundos');

		buscarBoton(M.sesion.botonTerminarSesion)?.click();
		flushSync();
		expect(dialogo()).not.toBeNull();
		await vi.advanceTimersByTimeAsync(20_000);
		flushSync();

		buscarBoton(M.sesion.botonSeguirEntrenando)?.click();
		flushSync();
		expect(dialogo()).toBeNull();
		expect(cuenta()).toBe('Descanso: 50 segundos');

		await vi.advanceTimersByTimeAsync(5_000);
		flushSync();
		expect(cuenta()).toBe('Descanso: 45 segundos');
	});

	it('al coincidir, el aviso de lo que sigue calla el hito Faltan de ese segundo', async () => {
		await llegarADescanso(75);
		estadoMock.anunciarPoliteMock.mockClear();
		await vi.advanceTimersByTimeAsync(15_000);
		flushSync();

		const dichos = estadoMock.anunciarPoliteMock.mock.calls.map((c) => String(c[0]));
		expect(dichos).toContain(M.sesion.avisoSiguienteSerie('Sentadilla', 1, 2, 10, 'repeticiones'));
		expect(dichos.filter((d) => d.startsWith('Falta'))).toEqual([]);
	});

	it('el lector no oye un número nuevo cada segundo en la cuenta del descanso', async () => {
		await llegarADescanso(90);
		const leedor = () => document.body.querySelector('.sr-only')?.textContent?.trim() ?? '';
		expect(document.querySelector('[aria-hidden="true"]')).not.toBeNull();

		await vi.advanceTimersByTimeAsync(1_000);
		flushSync();
		const estable = leedor();
		expect(estable).toBe('Descanso: 1 minuto 20 segundos');

		await vi.advanceTimersByTimeAsync(1_000);
		flushSync();
		expect(leedor()).toBe(estable);
	});

	it('un descanso de un segundo se dice en singular', () => {
		const temporizador = mount(Temporizador, {
			target: document.body,
			props: { segundos: 1, reloj: false },
		});
		flushSync();
		expect(document.querySelector('.sr-only')?.textContent?.trim()).toBe('Descanso: 1 segundo');
		unmount(temporizador);
	});

	it('el cierre tiene un solo título, Sesión completada, y el foco cae en él', async () => {
		await llegarADescanso(90, [
			{
				ejercicio_id: 'ej-a',
				series_planificadas: 2,
				series_completadas: 1,
				reps_planificadas: 10,
				reps_reales: [10],
				rir_declarado: [null],
				zonas_dolor_reportadas: [],
			},
		]);
		buscarBoton(M.sesion.botonTerminarSesion)?.click();
		flushSync();
		buscarBoton(M.sesion.botonConfirmarTerminar)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.querySelector('h1')?.textContent?.trim()).toBe(M.sesion.anuncioSesionCompletada);
		});
		expect(document.activeElement).toBe(document.body.querySelector('h1'));
		expect(document.body.textContent).not.toContain(M.sesion.titulo);
	});

	it('con la sesión interrumpida el h1 del cierre dice por qué se interrumpió', async () => {
		estadoMock.cerrarResultado = {
			...estadoMock.cerrarResultado,
			cancelada_por_dolor: true,
		};
		await llegarADescanso(90, [
			{
				ejercicio_id: 'ej-a',
				series_planificadas: 2,
				series_completadas: 1,
				reps_planificadas: 10,
				reps_reales: [10],
				rir_declarado: [null],
				zonas_dolor_reportadas: [],
			},
		]);
		buscarBoton(M.sesion.botonTerminarSesion)?.click();
		flushSync();
		buscarBoton(M.sesion.botonConfirmarTerminar)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.querySelector('h1')?.textContent?.trim()).toBe(M.sesion.anuncioSesionCancelada);
		});
	});

	async function cerrarDesdeElDescanso(): Promise<void> {
		await llegarADescanso(90, [
			{
				ejercicio_id: 'ej-a',
				series_planificadas: 2,
				series_completadas: 1,
				reps_planificadas: 10,
				reps_reales: [10],
				rir_declarado: [null],
				zonas_dolor_reportadas: [],
			},
		]);
		buscarBoton(M.sesion.botonTerminarSesion)?.click();
		flushSync();
		buscarBoton(M.sesion.botonConfirmarTerminar)?.click();
		flushSync();
	}

	it('el cierre de menos de un minuto dice Menos de 1 minuto en vez de 0 segundos', async () => {
		estadoMock.cerrarResultado = {
			...estadoMock.cerrarResultado,
			duracion_minutos: 0,
		};
		await cerrarDesdeElDescanso();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.anuncioSesionCompletada);
		});
		expect(document.body.textContent).toContain('Menos de 1 minuto');
		expect(document.body.textContent).not.toContain('0 segundos');
	});

	it('el cierre de un minuto sigue diciendo 1 minuto', async () => {
		estadoMock.cerrarResultado = {
			...estadoMock.cerrarResultado,
			duracion_minutos: 1,
		};
		await cerrarDesdeElDescanso();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.anuncioSesionCompletada);
		});
		expect(document.body.textContent).toContain('1 minuto');
		expect(document.body.textContent).not.toContain('Menos de 1 minuto');
	});

	it('mientras se guarda el cierre conserva un h1 con el título de la pantalla', async () => {
		estadoMock.cerrarPromesa = new Promise<SesionCompletada>(() => {});
		await cerrarDesdeElDescanso();

		expect(document.body.querySelector('h1')?.textContent?.trim()).toBe(M.sesion.titulo);
		expect(document.body.querySelectorAll('h1')).toHaveLength(1);
	});

	it('si guardar falla, ese h1 recibe el foco', async () => {
		estadoMock.cerrarPromesa = Promise.reject({ code: 'ERR-DB-WRITE' });
		await cerrarDesdeElDescanso();
		await vi.waitFor(() => {
			expect(buscarBoton(M.sesion.botonVolverIntentar)).toBeDefined();
		});

		const titulo = document.body.querySelector('h1');
		expect(titulo?.textContent?.trim()).toBe(M.sesion.titulo);
		expect(document.activeElement).toBe(titulo);
	});

	it('un descanso de 19 segundos dice 5, 4, 3, 2 y 1 aunque lo que sigue ya se dijera', async () => {
		await llegarADescanso(19);
		estadoMock.anunciarPoliteMock.mockClear();
		await vi.advanceTimersByTimeAsync(19_000);
		flushSync();

		const dichos = estadoMock.anunciarPoliteMock.mock.calls.map((c) => c[0]);
		for (const numero of ['5', '4', '3', '2', '1']) {
			expect(dichos).toContain(numero);
		}
	});

	it('abrir Corregir cantidad desde el descanso enfoca su título en los dos modos', async () => {
		for (const modo of ['manual', 'automatico'] as const) {
			await montarEn(modo, sesionEnEjercicio(2, 0));
			pulsar(M.sesion.botonSerieTerminada);
			await vi.waitFor(() => expect(buscarBoton(M.sesion.botonAjustarReps)).toBeDefined());

			pulsar(M.sesion.botonAjustarReps);
			await vi.waitFor(() => {
				expect(document.querySelector('h1')?.textContent?.trim()).toBe(M.sesion.corregirTitulo);
			});
			expect(document.activeElement).toBe(document.querySelector('h1'));
			if (modo === 'automatico') expect(document.getElementById('piloto-pausa')).not.toBeNull();
		}
	});

	it('en manual la corrección del descanso no muestra Pausar', async () => {
		await montarEn('manual', sesionEnEjercicio(2, 0));
		pulsar(M.sesion.botonSerieTerminada);
		await vi.waitFor(() => expect(buscarBoton(M.sesion.botonAjustarReps)).toBeDefined());

		pulsar(M.sesion.botonAjustarReps);
		await vi.waitFor(() => {
			expect(document.querySelector('h1')?.textContent?.trim()).toBe(M.sesion.corregirTitulo);
		});
		expect(document.getElementById('piloto-pausa')).toBeNull();
	});

	it('volver al descanso desde la corrección devuelve el foco a la entrada en los dos modos', async () => {
		for (const modo of ['manual', 'automatico'] as const) {
			await montarEn(modo, sesionEnEjercicio(2, 0));
			pulsar(M.sesion.botonSerieTerminada);
			await vi.waitFor(() => expect(buscarBoton(M.sesion.botonAjustarReps)).toBeDefined());

			const destino = () => modo === 'manual'
				? document.querySelector('h1')
				: document.getElementById('piloto-pausa');
			const verificarVuelta = async () => {
				await vi.waitFor(() => {
					const titulo = document.querySelector('h1')?.textContent?.trim();
					expect(titulo === M.sesion.descansoTitulo && destino() !== null).toBe(true);
				});
				expect(document.activeElement).toBe(destino());
			};

			pulsar(M.sesion.botonAjustarReps);
			await vi.waitFor(() => expect(document.querySelector('h1')?.textContent?.trim()).toBe(M.sesion.corregirTitulo));
			pulsar(M.sesion.botonVolverDescanso);
			await verificarVuelta();

			pulsar(M.sesion.botonAjustarReps);
			await vi.waitFor(() => expect(document.querySelector('h1')?.textContent?.trim()).toBe(M.sesion.corregirTitulo));
			pulsar(M.sesion.botonConfirmar);
			await verificarVuelta();

			pulsar(M.sesion.botonAjustarReps);
			await vi.waitFor(() => expect(document.querySelector('h1')?.textContent?.trim()).toBe(M.sesion.corregirTitulo));
			window.dispatchEvent(new CustomEvent('volveratras', { cancelable: true }));
			flushSync();
			await verificarVuelta();
		}
	});

	it('cada subvista de la sesión recibe un foco con nombre en los dos modos', async () => {
		for (const modo of ['manual', 'automatico'] as const) {
			await montarEn(modo, sesionEnEjercicio(2, 0));
			focoConNombre();

			await montarEn(modo, sesionEnEjercicio(2, 1), historialDeChequeo());
			pulsar(M.sesion.botonSerieTerminada);
			await vi.waitFor(() => {
				expect(document.body.textContent).toContain(M.sesion.tituloPostSerie(2, 2));
			});
			focoConNombre();

			await montarEn(modo, sesionEnEjercicio(2, 0));
			pulsar(M.sesion.botonSerieTerminada);
			await vi.waitFor(() => expect(buscarBoton(M.sesion.botonAjustarReps)).toBeDefined());
			focoConNombre();
			pulsar(M.sesion.botonAjustarReps);
			await vi.waitFor(() => {
				expect(document.querySelector('h1')?.textContent?.trim()).toBe(M.sesion.corregirTitulo);
			});
			focoConNombre();
			pulsar(M.sesion.botonVolverDescanso);
			await vi.waitFor(() => expect(buscarBoton(M.sesion.botonAjustarReps)).toBeDefined());
			focoConNombre();

			pulsar(M.sesion.botonReportarDolor);
			await vi.waitFor(() => expect(document.body.textContent).toContain(M.sesion.dolorZonasLeyenda));
			focoConNombre();
			const zona = document.querySelector<HTMLInputElement>('#grupo-zonas-dolor input');
			expect(zona).not.toBeNull();
			zona?.click();
			flushSync();
			estadoMock.sustitutoReporte = {
				...ejercicioBase({ id: 'ej-sust', nombre: 'Otro ejercicio' }),
				regla: 'R-CAN-01',
			};
			pulsar(M.sesion.botonConfirmar);
			await vi.waitFor(() => expect(buscarBoton(M.sesion.botonContinuarCambio)).toBeDefined());
			focoConNombre();
			pulsar(M.sesion.botonRevisarZonas);
			await vi.waitFor(() => expect(document.body.textContent).toContain(M.sesion.dolorZonasLeyenda));
			focoConNombre();
			estadoMock.sustitutoReporte = null;
			pulsar(M.sesion.botonConfirmar);
			await vi.waitFor(() => expect(buscarBoton(M.sesion.botonOmitirPatron)).toBeDefined());
			focoConNombre();
		}
	});
});
