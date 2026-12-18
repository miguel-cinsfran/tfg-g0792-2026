// @vitest-environment jsdom
//
// Avisos y sonidos de la sesión con reloj simulado: un solo sonido y un
// solo aviso por cambio de fase, lo que sigue dicho en el descanso y
// ningún aviso escrito en la pantalla.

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
	precargarMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	anunciarYaMock: vi.fn(),
	vibrarMock: vi.fn(),
	reproducirSesionMock: vi.fn(),
	reproducirFondoMock: vi.fn(),
	generarSesionMock: vi.fn(),
	comenzarMock: vi.fn(),
	siguienteEjercicioMock: vi.fn(),
	obtenerSesionEnCursoMock: vi.fn(),
	obtenerHistorialMock: vi.fn(),
	completarSerieMock: vi.fn(),
	enfocarMock: vi.fn(),
	cerrarResultado: null as unknown,
	sesionActual: null as SesionEnCurso | null,
}));

vi.mock('$app/navigation', () => ({ goto: (...a: unknown[]) => estadoMock.gotoMock(...a) }));
vi.mock('$app/paths', () => ({ resolve: (r: string) => r }));
vi.mock('$lib/a11y/foco', async (importOriginal) => {
	const real = await importOriginal<typeof import('$lib/a11y/foco')>();
	return {
		...real,
		enfocarPrincipal: (ref: HTMLElement | null | undefined) => {
			estadoMock.enfocarMock(ref);
			real.enfocarPrincipal(ref);
		},
	};
});
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...a: unknown[]) => estadoMock.anunciarPoliteMock(...a),
	anunciarAssertive: (...a: unknown[]) => estadoMock.anunciarAssertiveMock(...a),
}));
vi.mock('$lib/a11y/anunciar-ya', () => ({
	anunciarYa: (texto: string) => {
		estadoMock.anunciarYaMock(texto);
		estadoMock.anunciarPoliteMock(texto);
	},
}));
vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...a: unknown[]) => estadoMock.sonarMock(...a),
	precargar: (...a: unknown[]) => estadoMock.precargarMock(...a),
}));
vi.mock('$lib/sonido/musica', () => ({
	reproducirSesion: (...a: unknown[]) => estadoMock.reproducirSesionMock(...a),
	reproducirFondo: (...a: unknown[]) => estadoMock.reproducirFondoMock(...a),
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
	obtenerUltimaSesion: () => Promise.resolve(null),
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
		if (estadoMock.sesionActual) estadoMock.sesionActual.indice_serie += 1;
	},
	corregirUltimaSerie: () => {},
	siguienteEjercicio: (...a: unknown[]) => {
		estadoMock.siguienteEjercicioMock(...a);
		if (estadoMock.sesionActual) {
			estadoMock.sesionActual.indice_ejercicio += 1;
			estadoMock.sesionActual.indice_serie = 0;
		}
	},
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

const LINEA_SERIE = 'Serie 1 de 2 completada. Descansa 1 minuto.';
const SIGUIENTE = 'Sigue con Sentadilla de prueba, serie 2 de 2, 10 repeticiones.';

describe('avisos y sonidos en /sesion', () => {
	let instancia: ReturnType<typeof mount> | undefined;
	let idSesion = 0;

	function buscarBoton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find((el) => el.textContent?.trim() === texto);
	}

	function pausa(): HTMLElement | null {
		return document.getElementById('piloto-pausa');
	}

	function linea(): HTMLElement | undefined {
		return Array.from(document.body.querySelectorAll('p')).find((p) =>
			p.textContent?.includes('Serie 1 de 2 completada.') ||
			p.textContent?.includes('Sigue con ') ||
			p.textContent?.includes('Terminaste ') ||
			p.textContent?.includes('Se inicia'),
		);
	}

	function dichos(texto: string): number {
		return estadoMock.anunciarPoliteMock.mock.calls.filter((c) => String(c[0]) === texto).length;
	}

	function sonidos(evento: string): number {
		return estadoMock.sonarMock.mock.calls.filter((c) => c[0] === evento).length;
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		vi.useFakeTimers();
		localStorage.clear();
		estadoMock.perfil = perfilBase();
		estadoMock.sesionActual = null;
		estadoMock.cerrarResultado = null;
		for (const mock of [
			estadoMock.gotoMock, estadoMock.sonarMock, estadoMock.anunciarPoliteMock,
			estadoMock.anunciarAssertiveMock, estadoMock.anunciarYaMock, estadoMock.vibrarMock,
			estadoMock.completarSerieMock, estadoMock.siguienteEjercicioMock,
			estadoMock.enfocarMock,
		]) {
			mock.mockReset();
		}
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		estadoMock.generarSesionMock.mockReset();
		estadoMock.generarSesionMock.mockReturnValue({
			plan: [], patrones_sin_pool: [], patrones_fuera_del_plan: [],
		});
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
		localStorage.clear();
		vi.useRealTimers();
	});

	async function montar(modo: string, plan: SesionEnCurso['plan'], chequeo = false): Promise<void> {
		localStorage.setItem('modo-sesion', modo);
		establecerCatalogo([
			ejercicioBase({ id: 'ej-a', nombre: 'Sentadilla de prueba' }),
			ejercicioBase({ id: 'ej-b', nombre: 'Fondo' }),
		]);
		if (chequeo) {
			estadoMock.obtenerHistorialMock.mockResolvedValue([{
				id: 'semana-pasada', fecha: Date.now() - 8 * 24 * 60 * 60 * 1000,
				tipo: 'FULL_BODY', duracion_minutos: 30, cancelada_por_dolor: false, ejercicios: [],
			}]);
		}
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

	it('automático: al entrar al descanso suena solo inicio-descanso y la línea dice la serie lista', async () => {
		await montar('automatico', dosSeries);
		await avanzar(15_000);
		const desde = estadoMock.sonarMock.mock.calls.length;
		await avanzar(30_000);
		await avanzar(1_500);

		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();
		const cambios = estadoMock.sonarMock.mock.calls
			.slice(desde)
			.map((c) => c[0])
			.filter((s) => s === 'inicio-descanso' || s === 'serie-completada');
		expect(cambios).toEqual(['inicio-descanso']);
		expect(sonidos('serie-completada')).toBe(0);
		expect(dichos(LINEA_SERIE)).toBe(1);
		expect(linea()).toBeUndefined();
	});

	it('automático: a los 15 s se avisa lo que sigue y al terminar solo suena fin-descanso', async () => {
		await montar('automatico', dosSeries);
		await avanzar(15_000);
		await avanzar(30_000);
		await avanzar(15_000);

		expect(dichos(SIGUIENTE)).toBe(1);
		expect(linea()).toBeUndefined();
		const desde = estadoMock.sonarMock.mock.calls.length;
		await avanzar(45_000);

		const cambios = estadoMock.sonarMock.mock.calls
			.slice(desde)
			.map((c) => c[0])
			.filter((s) => !['tic', 'tac', 'repeticion', 'aviso-descanso'].includes(s as string));
		expect(cambios).toEqual(['fin-descanso']);
		expect(dichos(SIGUIENTE)).toBe(1);
	});

	it('automático: en pausa esos 15 s no corren', async () => {
		await montar('automatico', dosSeries);
		await avanzar(15_000);
		await avanzar(30_000);
		pausa()?.click();
		flushSync();
		await avanzar(30_000);

		expect(dichos(SIGUIENTE)).toBe(0);
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith(M.sesion.anuncioEnPausa);
		buscarBoton(M.sesion.botonReanudarPiloto)?.click();
		flushSync();
		await avanzar(15_000);

		expect(dichos(SIGUIENTE)).toBe(1);
	});

	it('omitir a los 5 s un descanso de 60 s avisa lo que sigue', async () => {
		await montar('automatico', dosSeries);
		await avanzar(15_000);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		await avanzar(5_000);
		expect(dichos(SIGUIENTE)).toBe(0);

		buscarBoton(M.sesion.botonSaltarDescanso)?.click();
		flushSync();
		await avanzar(1_500);

		expect(dichos(SIGUIENTE)).toBe(0);
		expect(sonidos('fin-descanso')).toBe(1);
	});

	it('automático: Finalizar serie suena al instante y anuncia la serie lista a los 1,5 s', async () => {
		await montar('automatico', dosSeries);
		await avanzar(15_000);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();

		expect(sonidos('inicio-descanso')).toBe(1);
		expect(dichos(LINEA_SERIE)).toBe(0);
		await avanzar(1_400);
		expect(dichos('Serie 1 de 2 completada, con 1 repetición. Descansa 1 minuto.')).toBe(0);
		await avanzar(100);
		expect(dichos('Serie 1 de 2 completada, con 1 repetición. Descansa 1 minuto.')).toBe(1);
	});

	it('automático: Omitir descanso suena al instante y anuncia lo que sigue a los 1,5 s', async () => {
		await montar('automatico', dosSeries);
		await avanzar(15_000);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		await avanzar(1_500);

		buscarBoton(M.sesion.botonSaltarDescanso)?.click();
		flushSync();

		expect(sonidos('fin-descanso')).toBe(1);
		expect(dichos(SIGUIENTE)).toBe(0);
		await avanzar(1_400);
		expect(dichos(SIGUIENTE)).toBe(0);
		await avanzar(100);
		expect(dichos(SIGUIENTE)).toBe(0);
	});

	it('automático: cambio de ejercicio da un solo aviso de P5 a los 1,5 s y suena inicio-preparacion', async () => {
		const plan: SesionEnCurso['plan'] = [
			{ ejercicio_id: 'ej-a', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			{ ejercicio_id: 'ej-b', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
		];
		await montar('automatico', plan, true);
		await avanzar(15_000);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		(document.querySelector('#grupo-esfuerzo input[value="3"]') as HTMLElement).click();
		flushSync();
		const texto = 'Sigue con Fondo, 1 serie de 10 repeticiones. Se inicia en 15 segundos.';
		const desde = estadoMock.sonarMock.mock.calls.length;
		buscarBoton(M.sesion.botonContinuar)?.click();
		flushSync();

		expect(dichos(texto)).toBe(0);
		expect(estadoMock.sonarMock.mock.calls.slice(desde).map((c) => c[0])).toEqual(['inicio-preparacion']);
		await avanzar(1500);

		expect(dichos(texto)).toBe(1);
		expect(dichos('Sentadilla terminado')).toBe(0);
		expect(linea()).toBeUndefined();
	});

	it('manual: cambio de ejercicio pone el aviso en la región a los 1000 ms, detrás del título', async () => {
		const plan: SesionEnCurso['plan'] = [
			{ ejercicio_id: 'ej-a', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			{ ejercicio_id: 'ej-b', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
		];
		await montar('manual', plan, true);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		(document.querySelector('#grupo-esfuerzo input[value="3"]') as HTMLElement).click();
		flushSync();
		const texto = 'Serie 1 de 1, 10 repeticiones. Series completadas en la sesión: 1 de 2.';
		const desde = estadoMock.sonarMock.mock.calls.length;
		buscarBoton(M.sesion.botonContinuar)?.click();
		flushSync();
		const titulo = document.querySelector('h1');

		expect(document.activeElement).toBe(titulo);
		await avanzar(500);
		expect(dichos(texto)).toBe(0);
		expect(estadoMock.anunciarYaMock).not.toHaveBeenCalledWith(texto);
		await avanzar(500);
		expect(dichos(texto)).toBe(1);
		expect(estadoMock.anunciarYaMock).not.toHaveBeenCalledWith(texto);
		expect(estadoMock.sonarMock.mock.calls.slice(desde).map((c) => c[0])).toContain('inicio-serie');
		expect(linea()).toBeUndefined();
	});

	it('manual: abrir Cómo se hace a los 500 ms descarta el aviso que esperaba el cambio', async () => {
		const plan: SesionEnCurso['plan'] = [
			{ ejercicio_id: 'ej-a', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			{ ejercicio_id: 'ej-b', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
		];
		await montar('manual', plan, true);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		(document.querySelector('#grupo-esfuerzo input[value="3"]') as HTMLElement).click();
		flushSync();
		const texto = 'Serie 1 de 1, 10 repeticiones. Series completadas en la sesión: 1 de 2.';
		buscarBoton(M.sesion.botonContinuar)?.click();
		flushSync();

		await avanzar(500);
		buscarBoton(M.sesion.botonComoHacer)?.click();
		flushSync();
		await avanzar(1000);
		expect(dichos(texto)).toBe(0);
	});

	it('el aviso no queda escrito después de Pausar', async () => {
		await montar('automatico', dosSeries);
		expect(linea()).toBeUndefined();

		await avanzar(1500);
		expect(linea()).toBeUndefined();
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalled();
	});

	it('en manual el aviso no queda escrito después del título', async () => {
		await montar('manual', dosSeries);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		await avanzar(1500);
		const titulo = document.querySelector('h1') as HTMLElement;

		expect(titulo).toBeDefined();
		expect(dichos(LINEA_SERIE)).toBe(1);
		expect(linea()).toBeUndefined();
	});

	it('cierre: Sesión completada no pasa por la región viva y el título recibe el foco una vez', async () => {
		estadoMock.cerrarResultado = {
			id: 'sesion-cierre', fecha: Date.now(), tipo: 'FULL_BODY', duracion_minutos: 5,
			cancelada_por_dolor: false,
			ejercicios: [{ ejercicio_id: 'ej-a', series_planificadas: 1, series_completadas: 1,
				reps_planificadas: 10, reps_reales: [10], rir_declarado: [null], zonas_dolor_reportadas: [] }],
		};
		await montar('automatico', [{ ...dosSeries[0], series: 1 }]);
		await avanzar(15_000);
		await avanzar(30_000);
		await avanzar(0);
		await avanzar(0);
		flushSync();

		expect(buscarBoton(M.sesion.botonContinuar)).toBeDefined();
		expect(dichos(M.sesion.anuncioSesionCompletada)).toBe(0);
		expect(document.activeElement?.textContent?.trim()).toBe(M.sesion.anuncioSesionCompletada);
		const alTitulo = estadoMock.enfocarMock.mock.calls.filter(
			(c) => c[0]?.textContent?.trim() === M.sesion.anuncioSesionCompletada,
		);
		expect(alTitulo).toHaveLength(1);
	});
});
