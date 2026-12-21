// @vitest-environment jsdom
//
// Los golpes de la sesión suenan en el mismo instante que la cuenta hablada.
// El reloj es simulado y la mesa anota cada golpe con el momento en que suena.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { siguienteEjercicio } from '$lib/stores/sesion.svelte';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import { acompanante } from '$lib/sesion/acompanar';
import { M } from '$lib/mensajes/ui';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { ejercicioBase } from '$lib/../../tests/fixtures/ejercicio-base';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { aplicarSerieCompletada, omitirEjercicio as omitirEjercicioMotor } from '$lib/motor/serie';
import type { SesionEnCurso } from '$lib/motor/schema';

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	sesionActual: null as SesionEnCurso | null,
	musicaActivada: false,
	golpes: [] as { nombre: string; enMs: number; t: number; semitonos?: number }[],
	niveles: [] as { nivel: string; t: number }[],
	dichos: [] as { texto: string; t: number }[],
	sonarMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	vibrarMock: vi.fn(),
	completarSerieMock: vi.fn(),
	siguienteEjercicio: vi.fn(),
	obtenerSesionEnCursoMock: vi.fn(),
	obtenerHistorialMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({ goto: () => {} }));
vi.mock('$app/paths', () => ({ resolve: (ruta: string) => ruta }));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => {
		estadoMock.anunciarPoliteMock(...args);
		estadoMock.dichos.push({ texto: String(args[0]), t: Date.now() });
	},
	anunciarAssertive: (...args: unknown[]) => estadoMock.anunciarAssertiveMock(...args),
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args),
	precargar: () => {},
	sonidosActivados: () => true,
}));

vi.mock('$lib/sonido/musica', () => ({
	callarFondo: () => {},
	reproducirFondo: () => {},
	musicaActivada: () => estadoMock.musicaActivada,
	establecerMusicaActivada: (encendida: boolean) => { estadoMock.musicaActivada = encendida; },
}));

vi.mock('$lib/sonido/mesa', () => ({
	mesa: {
		encender: async () => {},
		apagar: () => {},
		dormir: () => {},
		despertar: () => {},
		golpe: (nombre: string, enMs: number, semitonos?: number) => {
			estadoMock.golpes.push({ nombre, enMs, t: Date.now(), semitonos });
		},
		cancelarGolpes: (margenMs = 0) => {
			const ahora = Date.now() + margenMs;
			estadoMock.golpes = estadoMock.golpes.filter((g) => g.t + g.enMs <= ahora);
		},
		cargarCancion: async () => true,
		ponerCancion: () => true,
		segundoDeCancion: () => null,
		nivelCancion: (nivel: string) => { estadoMock.niveles.push({ nivel, t: Date.now() }); },
		atenuarCancion: () => {},
		quitarCancion: () => {},
	},
}));

vi.mock('$lib/haptica/vibrar', () => ({
	vibrar: (...args: unknown[]) => estadoMock.vibrarMock(...args),
}));
vi.mock('$lib/errores/anunciar', () => ({ anunciarError: vi.fn() }));
vi.mock('$lib/db/perfil', () => ({ obtenerPerfil: () => Promise.resolve(estadoMock.perfil) }));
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
	borrarSesionEnCurso: () => Promise.resolve(),
}));
vi.mock('$lib/stores/sesion.svelte', () => ({
	obtenerSesion: () => estadoMock.sesionActual,
	comenzar: () => {},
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
	siguienteEjercicio: estadoMock.siguienteEjercicio,
	omitirEjercicio: (ahora: number) => {
		if (estadoMock.sesionActual) {
			Object.assign(estadoMock.sesionActual, omitirEjercicioMotor(estadoMock.sesionActual, ahora));
		}
		estadoMock.siguienteEjercicio(ahora);
	},
	registrarDolor: () => Promise.resolve(),
	corregirDolor: () => Promise.resolve(),
	sustituir: () => {},
	cancelar: () => {},
	descartar: () => {},
	cerrar: async () => ({
		id: 'sesion-cierre', fecha: Date.now(), tipo: 'FULL_BODY',
		duracion_minutos: 5, cancelada_por_dolor: false, ejercicios: [],
	}),
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

function sesionReps(series: number, repeticiones: number): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: Date.now(),
		plan: [{ ejercicio_id: 'ej-a', series, reps_objetivo: repeticiones, rir_objetivo: 2, descanso_segundos: 60 }],
		indice_ejercicio: 0,
		indice_serie: 0,
		ejecutados: [],
		cancelada_por_dolor: false,
	};
}

describe('los golpes en la pantalla de sesión', () => {
	let instancia: ReturnType<typeof mount> | undefined;
	let inicio: number;

	function buscarBoton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(el) => el.textContent?.trim() === texto,
		);
	}

	async function avanzar(ms: number): Promise<void> {
		await vi.advanceTimersByTimeAsync(ms);
		flushSync();
	}

	function suena(): { nombre: string; cuando: number }[] {
		return estadoMock.golpes.map((g) => ({ nombre: g.nombre, cuando: g.t + g.enMs }));
	}

	function ultimoNivel(): string | undefined {
		return estadoMock.niveles.at(-1)?.nivel;
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		vi.useFakeTimers();
		localStorage.clear();
		localStorage.setItem('modo-sesion', 'automatico');
		localStorage.setItem('sesion-seg-por-rep', '3');
		localStorage.setItem('sesion-preparacion-seg', '10');
		estadoMock.perfil = perfilBase();
		estadoMock.sesionActual = null;
		estadoMock.musicaActivada = false;
		estadoMock.golpes = [];
		estadoMock.niveles = [];
		estadoMock.dichos = [];
		for (const mock of [
			estadoMock.sonarMock, estadoMock.anunciarPoliteMock, estadoMock.anunciarAssertiveMock,
			estadoMock.vibrarMock, estadoMock.completarSerieMock, vi.mocked(siguienteEjercicio),
		]) mock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		establecerCatalogo([ejercicioBase({ id: 'ej-a', nombre: 'Sentadilla de prueba' })]);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		vi.restoreAllMocks();
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
		localStorage.clear();
		vi.useRealTimers();
	});

	async function montar(series: number, repeticiones: number): Promise<void> {
		estadoMock.sesionActual = sesionReps(series, repeticiones);
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		inicio = Date.now();
		await avanzar(0);
	}

	async function montarTiempo(segundos: number): Promise<void> {
		establecerCatalogo([ejercicioBase({ id: 'ej-t', nombre: 'Plancha', medido_en: 'segundos' })]);
		const base = sesionReps(2, segundos);
		estadoMock.sesionActual = {
			...base,
			plan: [{ ...base.plan[0], ejercicio_id: 'ej-t' }],
		};
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		inicio = Date.now();
		await avanzar(0);
	}

	async function montarSesion(sesion: SesionEnCurso): Promise<void> {
		estadoMock.sesionActual = sesion;
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		inicio = Date.now();
		await avanzar(0);
	}

	async function montarConMusica(series: number, repeticiones: number): Promise<void> {
		estadoMock.musicaActivada = true;
		await montar(series, repeticiones);
	}

	function serieHecha(): SesionEnCurso['ejecutados'][number] {
		return {
			ejercicio_id: 'ej-a', series_planificadas: 2, series_completadas: 1,
			reps_planificadas: 3, reps_reales: [3], rir_declarado: [null],
			zonas_dolor_reportadas: [],
		};
	}

	it('una serie de 3 repeticiones: barrido, empezar, los golpes y terminar, en ese orden y en el pulso', async () => {
		await montar(1, 3);
		await avanzar(10_000);
		await avanzar(9_000);

		const todos = suena();
		const nombres = todos.map((g) => g.nombre);
		expect(nombres[0]).toBe('barrido');
		expect(todos[0].cuando - inicio).toBeLessThan(10_000);
		expect(nombres.indexOf('empezar')).toBeGreaterThan(0);
		expect(nombres.slice(-1)).toEqual(['terminar']);
		expect(estadoMock.sonarMock).not.toHaveBeenCalledWith('largada');
		expect(estadoMock.sonarMock).not.toHaveBeenCalledWith('repeticion');

		const empieza = todos.find((g) => g.nombre === 'empezar');
		const numeros = estadoMock.dichos.filter(
			(d) => /^\d+(?:, ¡una más!)?$/.test(d.texto) &&
				empieza !== undefined && d.t >= empieza.cuando - 100,
		);
		const bombos = estadoMock.golpes.filter((g) => g.nombre === 'bombo');
		expect(bombos).toHaveLength(3);
		for (let i = 0; i < bombos.length; i += 1) {
			expect(Math.abs(bombos[i].t + bombos[i].enMs - numeros[i].t)).toBeLessThan(60);
		}
	});

	it('pausar en la repetición 2 y reanudar: no suena en la pausa ni en la cuenta y sigue por la repetición 2', async () => {
		const espia = vi.spyOn(acompanante, 'empezar');
		await montar(1, 3);
		await avanzar(13_000);
		buscarBoton(M.sesion.botonPausar)?.click();
		flushSync();

		const antesPausa = estadoMock.golpes.length;
		const pausa = Date.now();
		await avanzar(20_000);
		expect(estadoMock.golpes.length).toBe(antesPausa);

		buscarBoton(M.sesion.botonReanudarPiloto)?.click();
		flushSync();
		await avanzar(5_000);
		expect(estadoMock.golpes.slice(antesPausa).filter((g) => g.nombre === 'bombo')).toHaveLength(0);
		expect(espia.mock.calls.at(-1)?.[2]).toBe(false);

		await avanzar(3_000);
		await avanzar(3_000);
		const empieza = estadoMock.golpes.find(
			(g) => g.nombre === 'empezar' && g.t > pausa,
		);
		const bombos = estadoMock.golpes.filter(
			(g) => g.nombre === 'bombo' && g.t > pausa,
		);
		expect(bombos).toHaveLength(2);
		const numeros = estadoMock.dichos.filter(
			(d) => /^\d+(?:, ¡una más!)?$/.test(d.texto) &&
				empieza !== undefined && d.t >= empieza.t + empieza.enMs,
		);
		expect(numeros).toHaveLength(2);
		for (let i = 0; i < bombos.length; i += 1) {
			expect(Math.abs(bombos[i].t + bombos[i].enMs - numeros[i].t)).toBeLessThan(60);
			expect(bombos[i].semitonos).toBe([2, 4][i]);
		}
	});

	it('cerrar la serie con el botón suena el golpe de terminar sin espera', async () => {
		await montar(2, 3);
		await avanzar(11_000);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();

		const terminar = estadoMock.golpes.filter((g) => g.nombre === 'terminar').at(-1);
		expect(terminar?.enMs).toBe(0);
	});

	it('la última serie de la sesión suena el terminar sin notas y apaga la canción', async () => {
		await montar(1, 3);
		await avanzar(19_000);
		const terminar = estadoMock.golpes.find((g) => g.nombre === 'terminar');
		expect(terminar).toBeDefined();
		expect(estadoMock.golpes.filter((g) => g.nombre === 'nota')).toHaveLength(0);
	});

	it('manual por tiempo: Iniciar suena el barrido, empezar y la partitura, y igual al reanudar', async () => {
		localStorage.setItem('modo-sesion', 'manual');
		await montarTiempo(30);
		buscarBoton(M.sesion.sostenerEmpezar)?.click();
		flushSync();
		const inicioSerie = Date.now();
		await avanzar(8_000);

		const barrido = estadoMock.golpes.find((g) => g.nombre === 'barrido' && g.t >= inicioSerie);
		const empezar = estadoMock.golpes.find((g) => g.nombre === 'empezar' && g.t >= inicioSerie);
		expect(barrido).toBeDefined();
		expect(empezar).toBeDefined();
		expect(Math.abs(barrido!.t + barrido!.enMs + 3004 - (empezar!.t + empezar!.enMs))).toBeLessThan(60);
		const golpes = estadoMock.golpes.filter(
			(g) => ['caja', 'caja-suave', 'bombo'].includes(g.nombre) && g.t >= inicioSerie,
		);
		expect(golpes.length).toBeGreaterThan(1);

		buscarBoton(M.sesion.botonPausar)?.click();
		flushSync();
		await avanzar(1_000);
		buscarBoton(M.sesion.botonReanudarPiloto)?.click();
		flushSync();
		await avanzar(6_000);
		expect(estadoMock.golpes.filter(
			(g) => g.nombre === 'empezar' && g.t > inicioSerie,
		)).toHaveLength(2);
	});

	it('en manual la serie suena sin golpes y al cerrarla suena terminar', async () => {
		localStorage.setItem('modo-sesion', 'manual');
		await montar(2, 3);
		await avanzar(5_000);

		expect(estadoMock.golpes).toHaveLength(0);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		expect(estadoMock.golpes.map((g) => g.nombre)[0]).toBe('terminar');
	});

	it('la canción de la serie que viene se prepara al entrar y al empezar el descanso', async () => {
		const espia = vi.spyOn(acompanante, 'preparar');
		await montar(2, 3);
		const alEntrar = espia.mock.calls.length;
		expect(espia.mock.calls[0]?.[0]).toEqual({ tipo: 'ritmo', segPorRep: 3 });

		await avanzar(19_000);
		expect(espia.mock.calls.length).toBeGreaterThan(alEntrar);
		expect(espia.mock.calls.at(-1)?.[0]).toEqual({ tipo: 'ritmo', segPorRep: 3 });
	});

	it('saltar el descanso con cuatro segundos restantes calla el barrido y arranca la serie siguiente', async () => {
		await montar(2, 3);
		await avanzar(19_000);
		const comienzoDescanso = Date.now();
		await avanzar(56_000);
		const salto = Date.now();
		buscarBoton(M.sesion.botonSaltarDescanso)?.click();
		flushSync();
		await avanzar(10_000);

		const barridos = estadoMock.golpes.filter(
			(g) => g.nombre === 'barrido' && g.t >= comienzoDescanso && g.t <= salto,
		);
		expect(barridos).toHaveLength(0);
		expect(estadoMock.golpes.some((g) => g.nombre === 'empezar' && g.t > salto)).toBe(true);
	});

	it('pausar el descanso con cuatro segundos restantes calla el barrido', async () => {
		await montar(2, 3);
		await avanzar(19_000);
		const comienzoDescanso = Date.now();
		await avanzar(56_000);
		buscarBoton(M.sesion.botonPausar)?.click();
		flushSync();
		const pausa = Date.now();
		await avanzar(6_000);

		const barridos = estadoMock.golpes.filter(
			(g) => g.nombre === 'barrido' && g.t >= comienzoDescanso && g.t <= pausa,
		);
		expect(barridos).toHaveLength(0);
	});

	it('abrir Terminar sesión con cuatro segundos restantes calla el barrido', async () => {
		await montar(2, 3);
		await avanzar(19_000);
		const comienzoDescanso = Date.now();
		await avanzar(56_000);
		buscarBoton(M.sesion.botonTerminarSesion)?.click();
		flushSync();
		const apertura = Date.now();
		await avanzar(4_000);

		expect(document.querySelector('[role="dialog"]')).not.toBeNull();
		const barridos = estadoMock.golpes.filter(
			(g) => g.nombre === 'barrido' && g.t >= comienzoDescanso && g.t <= apertura,
		);
		expect(barridos).toHaveLength(0);
	});

	it('el descanso que termina solo suena el barrido antes del golpe de empezar', async () => {
		await montar(2, 3);
		await avanzar(19_000);
		const desde = estadoMock.golpes.length;
		const finDescanso = Date.now() + 60_000;
		await avanzar(60_000);

		const delDescanso = estadoMock.golpes.slice(desde);
		const barrido = delDescanso.find((g) => g.nombre === 'barrido');
		const empieza = delDescanso.find((g) => g.nombre === 'empezar');
		expect(barrido, 'suena el barrido del descanso').toBeDefined();
		expect(barrido!.t + barrido!.enMs).toBeLessThan(finDescanso);
		expect(empieza, 'suena el empezar de la serie siguiente').toBeDefined();
		expect(empieza!.t + empieza!.enMs).toBeGreaterThanOrEqual(finDescanso);
	});

	it('una serie por repeticiones que termina sola cierra con dos pulsos de espera', async () => {
		await montar(1, 3);
		await avanzar(19_000);
		const terminar = estadoMock.golpes.find((g) => g.nombre === 'terminar');
		expect(terminar?.enMs).toBe(1000);
	});

	it('Terminar desde el ejercicio apaga la canción; cancelar el diálogo no la apaga', async () => {
		localStorage.setItem('modo-sesion', 'manual');
		const termina = vi.spyOn(acompanante, 'terminar');
		await montarSesion({ ...sesionReps(2, 3), ejecutados: [serieHecha()] });

		buscarBoton(M.sesion.botonTerminarSesion)?.click();
		flushSync();
		buscarBoton(M.sesion.botonSeguirEntrenando)?.click();
		flushSync();
		expect(termina).not.toHaveBeenCalled();

		buscarBoton(M.sesion.botonTerminarSesion)?.click();
		flushSync();
		buscarBoton(M.sesion.botonConfirmarTerminar)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.anuncioSesionCompletada);
		});
		expect(termina).toHaveBeenCalledTimes(1);
	});

	it('Terminar desde el descanso apaga la canción', async () => {
		localStorage.setItem('modo-sesion', 'manual');
		const termina = vi.spyOn(acompanante, 'terminar');
		await montarSesion({
			...sesionReps(3, 3), indice_serie: 1, ejecutados: [serieHecha()],
		});

		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();
		buscarBoton(M.sesion.botonTerminarSesion)?.click();
		flushSync();
		buscarBoton(M.sesion.botonConfirmarTerminar)?.click();
		flushSync();

		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.anuncioSesionCompletada);
		});
		expect(termina).toHaveBeenCalledTimes(1);
	});

	it('interrumpir por dolor apaga la canción', async () => {
		localStorage.setItem('modo-sesion', 'manual');
		const termina = vi.spyOn(acompanante, 'terminar');
		await montarSesion(sesionReps(2, 3));

		buscarBoton(M.sesion.botonReportarDolor)?.click();
		flushSync();
		(document.querySelector('#grupo-zonas-dolor input[value="rodillas"]') as HTMLInputElement).click();
		flushSync();
		buscarBoton(M.sesion.botonConfirmar)?.click();
		flushSync();

		const interrumpir = await vi.waitFor(() => {
			const b = buscarBoton(M.sesion.botonInterrumpirSesion);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		interrumpir.click();
		flushSync();

		await vi.waitFor(() => {
			expect(buscarBoton(M.sesion.botonContinuar)).toBeDefined();
		});
		expect(termina).toHaveBeenCalledTimes(1);
	});

	it('omitir el último ejercicio apaga la canción', async () => {
		localStorage.setItem('modo-sesion', 'manual');
		const termina = vi.spyOn(acompanante, 'terminar');
		vi.mocked(siguienteEjercicio).mockImplementation(() => {
			if (estadoMock.sesionActual) estadoMock.sesionActual.indice_ejercicio += 1;
		});
		await montarSesion(sesionReps(1, 3));

		buscarBoton(M.sesion.botonReportarDolor)?.click();
		flushSync();
		(document.querySelector('#grupo-zonas-dolor input[value="rodillas"]') as HTMLInputElement).click();
		flushSync();
		buscarBoton(M.sesion.botonConfirmar)?.click();
		flushSync();

		const omitir = await vi.waitFor(() => {
			const b = buscarBoton(M.sesion.botonOmitirPatron);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		omitir.click();
		flushSync();

		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.anuncioSesionCompletada);
		});
		expect(termina).toHaveBeenCalledTimes(1);
	});

	it('el cierre normal conserva su golpe y su fundido sin apagón extra', async () => {
		await montar(1, 3);
		await avanzar(19_000);

		const terminarGolpe = estadoMock.golpes.find((g) => g.nombre === 'terminar');
		expect(terminarGolpe?.enMs).toBe(1000);
		expect(estadoMock.golpes.filter((g) => g.nombre === 'nota')).toHaveLength(0);
		expect(estadoMock.golpes.filter((g) => g.nombre === 'terminar')).toHaveLength(1);
	});

	it('P1: al entrar al descanso por fin de serie la canción queda plena', async () => {
		await montarConMusica(2, 3);
		await avanzar(19_000);

		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();
		expect(ultimoNivel()).toBe('plena');
	});

	it('P1: al entrar al descanso con Finalizar serie la canción queda plena', async () => {
		await montarConMusica(2, 3);
		await avanzar(11_000);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();

		expect(ultimoNivel()).toBe('plena');
	});

	it('P3 y P4: en el descanso pausar baja y reanudar vuelve a plena', async () => {
		await montarConMusica(2, 3);
		await avanzar(19_000);

		buscarBoton(M.sesion.botonPausar)?.click();
		flushSync();
		expect(ultimoNivel()).toBe('baja');

		buscarBoton(M.sesion.botonReanudarPiloto)?.click();
		flushSync();
		expect(ultimoNivel()).toBe('plena');
	});

	it('P3 y P4: abrir Finalizar sesión baja y cancelar devuelve la canción a plena', async () => {
		await montarConMusica(2, 3);
		await avanzar(19_000);

		buscarBoton(M.sesion.botonTerminarSesion)?.click();
		flushSync();
		expect(ultimoNivel()).toBe('baja');

		buscarBoton(M.sesion.botonSeguirEntrenando)?.click();
		flushSync();
		expect(ultimoNivel()).toBe('plena');
	});

	it('P4: pausar, abrir y cerrar el diálogo deja la canción baja', async () => {
		await montarConMusica(2, 3);
		await avanzar(19_000);

		buscarBoton(M.sesion.botonPausar)?.click();
		flushSync();
		buscarBoton(M.sesion.botonTerminarSesion)?.click();
		flushSync();
		buscarBoton(M.sesion.botonSeguirEntrenando)?.click();
		flushSync();

		expect(ultimoNivel()).toBe('baja');
	});

	it('P2: pausar el descanso y omitirlo deja la canción plena', async () => {
		await montarConMusica(2, 3);
		await avanzar(19_000);
		const comienzoDescanso = Date.now();
		await avanzar(1_000);

		buscarBoton(M.sesion.botonPausar)?.click();
		flushSync();
		expect(ultimoNivel()).toBe('baja');

		buscarBoton(M.sesion.botonSaltarDescanso)?.click();
		flushSync();
		expect(ultimoNivel()).toBe('plena');
		expect(estadoMock.golpes.filter(
			(g) => g.nombre === 'barrido' && g.t >= comienzoDescanso
		)).toHaveLength(0);
	});

	it('P5: reanudar en la repetición 2 sube la canción en el mismo toque', async () => {
		await montarConMusica(2, 3);
		await avanzar(13_000);

		buscarBoton(M.sesion.botonPausar)?.click();
		flushSync();
		expect(ultimoNivel()).toBe('baja');

		buscarBoton(M.sesion.botonReanudarPiloto)?.click();
		flushSync();
		expect(ultimoNivel()).toBe('plena');
	});
});
