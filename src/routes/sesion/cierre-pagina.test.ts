// @vitest-environment jsdom
//
// Cierre de la sesión: el resumen se muestra aunque falle la lectura posterior,
// el resultado en automático se dice después del título sin repetirlo, y una
// pantalla sin perfil muestra el aviso de registro en vez de quedarse cargando.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { mensajePara } from '$lib/errores/mensajes';
import { LLEGADA_MS } from '$lib/figuras/celebracion';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { ejercicioBase } from '$lib/../../tests/fixtures/ejercicio-base';
import { aplicarSerieCompletada } from '$lib/motor/serie';
import { establecerCatalogo } from '$lib/catalogo/estado';
import type { SesionCompletada, SesionEnCurso } from '$lib/motor/schema';

const mock = vi.hoisted(() => ({
	perfil: null as unknown,
	sesionActual: null as SesionEnCurso | null,
	cerrarResultado: {} as SesionCompletada,
	goto: vi.fn(),
	sonar: vi.fn(),
	anunciarPolite: vi.fn(),
	anunciarAssertive: vi.fn(),
	anunciarYa: vi.fn(),
	anunciarEnTurno: vi.fn(),
	anunciarError: vi.fn(),
	guardarError: vi.fn(),
	obtenerHistorial: vi.fn(),
	obtenerRespaldo: vi.fn(),
	cerrar: vi.fn(),
	cerrarDemoraMs: 0,
}));

vi.mock('$app/navigation', () => ({ goto: (...a: unknown[]) => mock.goto(...a) }));
vi.mock('$app/paths', () => ({ resolve: (r: string) => r }));
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...a: unknown[]) => mock.anunciarPolite(...a),
	anunciarAssertive: (...a: unknown[]) => mock.anunciarAssertive(...a),
}));
vi.mock('$lib/a11y/anunciar-ya', () => ({
	anunciarYa: (t: string) => { mock.anunciarYa(t); mock.anunciarPolite(t); },
	anunciarEnTurno: (t: string) => { mock.anunciarEnTurno(t); mock.anunciarPolite(t); },
}));
vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...a: unknown[]) => mock.sonar(...a),
	precargar: () => {}, sonidosActivados: () => false,
}));
vi.mock('$lib/sonido/musica', () => ({
	callarFondo: () => {}, reproducirFondo: () => {},
	musicaActivada: () => false, establecerMusicaActivada: () => {},
}));
vi.mock('$lib/haptica/vibrar', () => ({ vibrar: () => {} }));
vi.mock('$lib/errores/anunciar', () => ({
	anunciarError: (...a: unknown[]) => mock.anunciarError(...a),
}));
vi.mock('$lib/errores/registro', async () => {
	const real = await vi.importActual<typeof import('$lib/errores/registro')>('$lib/errores/registro');
	return { ...real, guardarError: (...a: unknown[]) => mock.guardarError(...a) };
});
vi.mock('$lib/db/perfil', () => ({
	obtenerPerfil: () => Promise.resolve(mock.perfil),
}));
vi.mock('$lib/db/estado', () => ({
	obtenerEstadosTodos: () => Promise.resolve([]),
	bloquearEjercicio: () => Promise.resolve(),
	ampliarBloqueo: () => Promise.resolve(),
	guardarEstado: () => Promise.resolve(),
}));
vi.mock('$lib/motor/progresion', () => ({ progresar: () => ({ tipo: 'extremo' }), retroceder: () => ({ tipo: 'extremo' }) }));
vi.mock('$lib/motor/progresion-sugerida', () => ({ evaluarProgresionesSugeridas: () => [], evaluarSugerenciasDeCierre: () => [] }));
vi.mock('$lib/db/sesiones', () => ({
	obtenerHistorial: (...a: unknown[]) => mock.obtenerHistorial(...a),
}));
vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: (...a: unknown[]) => mock.obtenerRespaldo(...a),
	borrarSesionEnCurso: () => Promise.resolve(),
}));
vi.mock('$lib/stores/sesion.svelte', () => ({
	obtenerSesion: () => mock.sesionActual,
	comenzar: () => {},
	restaurar: () => {},
	completarSerie: (...a: unknown[]) => {
		if (mock.sesionActual) {
			Object.assign(mock.sesionActual, aplicarSerieCompletada(
				mock.sesionActual, a[0] as number, a[1] as number | null, a[2] as number,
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
	cerrar: async () => {
		mock.cerrar();
		if (mock.cerrarDemoraMs > 0) {
			await new Promise((r) => setTimeout(r, mock.cerrarDemoraMs));
		}
		return mock.cerrarResultado;
	},
}));
vi.mock('$lib/motor/generador', () => ({
	generarSesion: () => ({ plan: [{ ejercicio_id: 'ej-a', series: 4, reps_objetivo: 4, rir_objetivo: 2, descanso_segundos: 60 }], patrones_sin_pool: [] }),
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

function sesion(series: number, reps: number): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: Date.now(),
		plan: [{ ejercicio_id: 'ej-a', series, reps_objetivo: reps, rir_objetivo: 2, descanso_segundos: 60 }],
		indice_ejercicio: 0,
		indice_serie: 0,
		ejecutados: [],
		cancelada_por_dolor: false,
	};
}

function resultado(): SesionCompletada {
	return {
		id: 'sesion-cierre',
		fecha: Date.now(),
		tipo: 'FULL_BODY',
		duracion_minutos: 2,
		cancelada_por_dolor: false,
		ejercicios: [{
			ejercicio_id: 'ej-a', series_planificadas: 4, series_completadas: 4,
			reps_planificadas: 4, reps_reales: [4, 4, 4, 4],
			rir_declarado: [null, null, null, null], zonas_dolor_reportadas: [],
		}],
	};
}

function buscarBoton(texto: string): HTMLButtonElement | undefined {
	return Array.from(document.body.querySelectorAll('button')).find(
		(b) => b.textContent?.trim() === texto,
	);
}

describe('cierre con la lectura posterior fallida', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		localStorage.setItem('modo-sesion', 'manual');
		establecerCatalogo([ejercicioBase({ id: 'ej-a', nombre: 'Sentadilla' })]);
		mock.perfil = perfilBase();
		mock.sesionActual = sesion(1, 10);
		mock.cerrarResultado = resultado();
		for (const f of [mock.goto, mock.anunciarPolite, mock.anunciarAssertive, mock.anunciarYa,
			mock.anunciarEnTurno, mock.anunciarError, mock.guardarError, mock.cerrar]) f.mockReset();
		mock.obtenerRespaldo.mockReset();
		mock.obtenerRespaldo.mockResolvedValue(null);
		mock.obtenerHistorial.mockReset();
		// La primera lectura alimenta la suscripción de la pantalla; la que
		// hace el cierre después de guardar es la que falla.
		let lecturas = 0;
		mock.obtenerHistorial.mockImplementation(() => {
			lecturas++;
			return lecturas === 1
				? Promise.resolve([])
				: Promise.reject({ code: 'ERR-DB-READ' });
		});
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		establecerCatalogo([]);
		localStorage.clear();
		vi.useRealTimers();
	});

	it('muestra el resumen sin error ni Reintentar y guarda el fallo sin anunciarlo', async () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await new Promise((r) => setTimeout(r, 0));
		flushSync();
		const serie = await vi.waitFor(() => {
			const b = buscarBoton(M.sesion.botonSerieTerminada);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});
		serie.click();
		flushSync();

		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.anuncioSesionCompletada);
		});
		expect(mock.cerrar).toHaveBeenCalledTimes(1);
		expect(document.body.textContent).not.toContain(mensajePara('ERR-DB-READ'));
		expect(buscarBoton(M.sesion.botonVolverIntentar)).toBeUndefined();
		expect(mock.guardarError).toHaveBeenCalledTimes(1);
		expect(mock.anunciarError).not.toHaveBeenCalled();
	});
});

describe('resultado de la sesión automática', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
		vi.useFakeTimers();
		localStorage.clear();
		localStorage.setItem('modo-sesion', 'automatico');
		establecerCatalogo([ejercicioBase({ id: 'ej-a', nombre: 'Sentadilla' })]);
		mock.perfil = perfilBase();
		mock.sesionActual = sesion(1, 4);
		mock.cerrarResultado = resultado();
		mock.cerrarDemoraMs = 0;
		mock.sonar.mockReset();
		for (const f of [mock.goto, mock.anunciarPolite, mock.anunciarAssertive, mock.anunciarYa,
			mock.anunciarEnTurno, mock.anunciarError, mock.guardarError, mock.cerrar]) f.mockReset();
		mock.obtenerRespaldo.mockReset();
		mock.obtenerRespaldo.mockResolvedValue(null);
		mock.obtenerHistorial.mockReset();
		mock.obtenerHistorial.mockResolvedValue([]);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		establecerCatalogo([]);
		localStorage.clear();
		vi.useRealTimers();
	});

	it.each([
		['lunes', new Date(2026, 5, 8, 12, 0).getTime()],
		['martes', new Date(2026, 5, 9, 12, 0).getTime()],
		['domingo', new Date(2026, 5, 14, 12, 0).getTime()],
	])('al completar la semana suena solo el cierre de racha un %s', async (dia, ahora) => {
		vi.setSystemTime(ahora);
		mock.perfil = perfilBase({ dias_semana: 1 });
		mock.sesionActual = sesion(1, 4);
		mock.cerrarResultado = { ...resultado(), fecha: ahora };
		mock.obtenerHistorial.mockResolvedValue([mock.cerrarResultado]);
		mock.sonar.mockClear();
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.advanceTimersByTimeAsync(0);
		flushSync();
		await vi.advanceTimersByTimeAsync(15_000 + 4 * 3_000);
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.anuncioSesionCompletada);
		});
		await vi.advanceTimersByTimeAsync(1500);
		flushSync();

		const cierres = mock.sonar.mock.calls.map((c) => c[0]);
		expect(cierres.filter((s) => s === 'racha'), dia).toHaveLength(1);
		expect(cierres.filter((s) => s === 'sesion-completada'), dia).toHaveLength(0);
	});

	it('dice el título y después el resultado sin repetir "Sesión completada"', async () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.advanceTimersByTimeAsync(0);
		flushSync();
		await vi.advanceTimersByTimeAsync(15_000 + 4 * 3_000);
		flushSync();

		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.anuncioSesionCompletada);
		});
		await vi.advanceTimersByTimeAsync(1500);
		flushSync();

		expect(mock.anunciarEnTurno).toHaveBeenCalledWith('4 de 4 series en 2 minutos.');
		expect(mock.anunciarPolite.mock.calls.map((c) => String(c[0]))).not.toContain(
			'¡Sesión completada! 4 de 4 series en 2 minutos.',
		);
	});

	it('salir del cierre a los 300 ms no deja sonar la voz ni el acorde', async () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.advanceTimersByTimeAsync(0);
		flushSync();
		await vi.advanceTimersByTimeAsync(15_000 + 4 * 3_000);
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.anuncioSesionCompletada);
		});
		await vi.advanceTimersByTimeAsync(300);
		flushSync();
		const antes = mock.sonar.mock.calls.length;

		if (instancia) unmount(instancia);
		instancia = undefined;
		await vi.advanceTimersByTimeAsync(3000);
		flushSync();

		expect(mock.sonar.mock.calls.length).toBe(antes);
	});

	it('con cierre lento la voz de Kin suena una vez y termina al llegar', async () => {
		mock.cerrarDemoraMs = 80;
		const llamadas: { evento: unknown; ms: number; duracion: number }[] = [];
		mock.sonar.mockImplementation((evento: unknown, toma?: unknown) => {
			llamadas.push({
				evento,
				ms: Date.now(),
				duracion: (toma as { duracion?: number } | undefined)?.duracion ?? 0,
			});
		});
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.advanceTimersByTimeAsync(0);
		flushSync();
		await vi.advanceTimersByTimeAsync(15_000 + 4 * 3_000);
		flushSync();
		await vi.advanceTimersByTimeAsync(80);
		flushSync();
		const inicio = Date.now();
		expect(document.querySelector('[data-celebracion="kin"]')).not.toBeNull();
		await vi.advanceTimersByTimeAsync(LLEGADA_MS);
		flushSync();

		const voces = llamadas.filter((c) => c.evento === 'kin-celebra-sesion');
		const acordes = llamadas.filter((c) => c.evento === 'sesion-completada');
		expect(voces).toHaveLength(1);
		expect(voces[0]!.ms + voces[0]!.duracion * 1000).toBe(inicio + LLEGADA_MS);
		expect(acordes).toHaveLength(1);
		expect(acordes[0]!.ms).toBe(inicio + LLEGADA_MS);
	});

	it('sin movimiento la voz termina cuando suena el cierre, sin encimarse', async () => {
		localStorage.setItem('animaciones', 'desactivadas');
		const llamadas: { evento: unknown; ms: number; duracion: number }[] = [];
		mock.sonar.mockImplementation((evento: unknown, toma?: unknown) => {
			llamadas.push({
				evento,
				ms: Date.now(),
				duracion: (toma as { duracion?: number } | undefined)?.duracion ?? 0,
			});
		});
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.advanceTimersByTimeAsync(0);
		flushSync();
		await vi.advanceTimersByTimeAsync(15_000 + 4 * 3_000);
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.anuncioSesionCompletada);
		});
		await vi.advanceTimersByTimeAsync(1500);
		flushSync();

		const voces = llamadas.filter((c) => c.evento === 'kin-celebra-sesion');
		const acordes = llamadas.filter((c) => c.evento === 'sesion-completada');
		expect(voces).toHaveLength(1);
		expect(acordes).toHaveLength(1);
		expect(voces[0]!.ms + voces[0]!.duracion * 1000).toBe(acordes[0]!.ms);
	});
});

describe('entrar sin perfil', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		mock.perfil = null;
		mock.sesionActual = null;
		mock.obtenerRespaldo.mockReset();
		mock.obtenerRespaldo.mockResolvedValue(null);
		mock.obtenerHistorial.mockReset();
		mock.obtenerHistorial.mockResolvedValue([]);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		localStorage.clear();
	});

	it('muestra el aviso de registro en vez de "Cargando"', async () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(document.body.textContent).toContain(M.sesion.errorSinPerfil);
		});
		expect(document.body.textContent).not.toContain(M.sesion.cargando);
	});
});
