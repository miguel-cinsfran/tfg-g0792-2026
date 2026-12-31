// @vitest-environment jsdom
//
// La sesión avanza sola en automático.
// Pruebas de la pantalla con reloj simulado: preparar 15 s y arranque
// solo, sostener tras descanso, ritmo que se cierra solo, pausa y
// reanudación, reporte de dolor y diálogo que pausan, manual sin Pausar,
// ajustes leídos una vez y ayuda del tema sesion.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { TEMAS_AYUDA } from '$lib/mensajes/ayuda';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { ejercicioBase } from '$lib/../../tests/fixtures/ejercicio-base';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { aplicarSerieCompletada } from '$lib/motor/serie';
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
}));

vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: (...args: unknown[]) => estadoMock.obtenerSesionEnCursoMock(...args),
	borrarSesionEnCurso: (...args: unknown[]) => estadoMock.borrarSesionEnCursoMock(...args),
}));

vi.mock('$lib/stores/sesion.svelte', () => ({
	obtenerSesion: () => estadoMock.sesionActual,
	comenzar: (...args: unknown[]) => estadoMock.comenzarMock(...args),
	restaurar: (s: SesionEnCurso) => { estadoMock.sesionActual = s; },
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
	omitirEjercicio: () => {},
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

describe('piloto en /sesion con reloj simulado', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	function buscarBoton(texto: string): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(el) => el.textContent?.trim() === texto,
		);
	}

	function botonPausar(): HTMLButtonElement | undefined {
		return buscarBoton(M.sesion.botonPausar);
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

	it('automático: la primera serie prepara 15 s, avisa una vez y muestra Pausar con foco', async () => {
		await montarReps('automatico');

		expect(estadoMock.sonarMock).toHaveBeenCalledWith('inicio-preparacion');
		const pausar = botonPausar();
		expect(pausar).toBeDefined();
		expect(document.activeElement).toBe(pausar);

		const preparacion = 'Sentadilla de prueba, 3 series de 10 repeticiones.';
		// El aviso sale con demora para no pisar el de la transición.
		expect(estadoMock.anunciarPoliteMock).not.toHaveBeenCalledWith(preparacion);
		await vi.advanceTimersByTimeAsync(1500);
		flushSync();
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith(preparacion);
	});

	it('automático: en los últimos tres segundos suena la cuenta y vibra', async () => {
		await montarReps('automatico');

		await vi.advanceTimersByTimeAsync(12_000);
		flushSync();
		expect(estadoMock.sonarMock).toHaveBeenCalledWith('cuenta-largada');
		expect(estadoMock.vibrarMock).toHaveBeenCalled();
	});

	it('automático: un ejercicio por tiempo tras un descanso arranca solo y se registra', async () => {
		await montarTiempo('automatico', 2);

		// Primera serie: preparar y sostener solo.
		await vi.advanceTimersByTimeAsync(15_000);
		flushSync();
		await vi.advanceTimersByTimeAsync(30_000);
		flushSync();
		expect(estadoMock.completarSerieMock).toHaveBeenCalledTimes(1);
		expect(estadoMock.completarSerieMock).toHaveBeenCalledWith(30, null, expect.any(Number));

		// Cierra la serie sola: al descanso, y de ahí a la serie siguiente.
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();
		await vi.advanceTimersByTimeAsync(800);
		flushSync();
		buscarBoton(M.sesion.botonSaltarDescanso)?.click();
		flushSync();

		// Sin preparar de nuevo: el descanso hizo de preparación.
		const preps = estadoMock.anunciarPoliteMock.mock.calls.filter((c) =>
			String(c[0]).includes('Se inicia'),
		);
		expect(preps).toHaveLength(1);
		await vi.advanceTimersByTimeAsync(35_000);
		flushSync();
		expect(estadoMock.completarSerieMock).toHaveBeenCalledTimes(2);
	});

	it('automático: una serie de 10 a 3 s se cierra sola a los 30 s con 10 registradas', async () => {
		await montarReps('automatico', 1);

		await vi.advanceTimersByTimeAsync(15_000);
		flushSync();
		expect(document.body.textContent).toContain(M.sesion.repeticionActual(1, 10));

		await vi.advanceTimersByTimeAsync(30_000);
		flushSync();
		expect(estadoMock.completarSerieMock).toHaveBeenCalledTimes(1);
		expect(estadoMock.completarSerieMock).toHaveBeenCalledWith(10, null, expect.any(Number));
		// El número de cada repetición se dice al completarla.
		const dichos = estadoMock.anunciarPoliteMock.mock.calls.map((c) => String(c[0]));
		expect(dichos).toContain('1'); expect(dichos).toContain('9, ¡una más!');
		expect(dichos).toContain('10');
	});

	it('automático: Finalizar serie sigue visible durante el ritmo y cierra como hoy', async () => {
		await montarReps('automatico', 1);

		await vi.advanceTimersByTimeAsync(15_000);
		flushSync();
		await vi.advanceTimersByTimeAsync(800);
		flushSync();
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();

		expect(estadoMock.completarSerieMock).toHaveBeenCalledTimes(1);
		expect(estadoMock.completarSerieMock).toHaveBeenCalledWith(0, null, expect.any(Number));
	});

	it('automático: el ejercicio por tiempo dice 5 a 1 al final de su sostén', async () => {
		await montarTiempo('automatico', 1);

		await vi.advanceTimersByTimeAsync(15_000);
		flushSync();
		const antes = estadoMock.anunciarPoliteMock.mock.calls.length;
		await vi.advanceTimersByTimeAsync(30_000);
		flushSync();
		const dichos = estadoMock.anunciarPoliteMock.mock.calls
			.slice(antes)
			.map((c) => String(c[0]))
			.filter((t) => /^\d$/.test(t));
		expect(dichos).toEqual(['1', '5', '4', '3', '2', '1']);
	});

	it('automático: cada repetición de una serie de 3 se dice con su número', async () => {
		localStorage.setItem('modo-sesion', 'automatico');
		establecerCatalogo([ejercicioBase({ id: 'ej-a', nombre: 'Sentadilla de prueba' })]);
		const base = sesionReps(1);
		estadoMock.sesionActual = { ...base, plan: [{ ...base.plan[0], reps_objetivo: 3 }] };
		await montar();

		// La primera repetición sale al terminar la preparación (15 s):
		// la ventana arranca medio segundo antes.
		await vi.advanceTimersByTimeAsync(14_500);
		flushSync();
		const antes = estadoMock.anunciarPoliteMock.mock.calls.length;
		await vi.advanceTimersByTimeAsync(9_500);
		flushSync();
		const numeros = estadoMock.anunciarPoliteMock.mock.calls
			.slice(antes)
			.map((c) => String(c[0]))
			.filter((t) => /^\d/.test(t));
		expect(numeros).toEqual(['1', '2, ¡una más!', '3']);
	});

	it('pausar a mitad y reanudar no pierde ni suma segundos', async () => {
		await montarReps('automatico');

		await vi.advanceTimersByTimeAsync(5_000);
		flushSync();
		botonPausar()?.click();
		flushSync();

		expect(buscarBoton(M.sesion.botonReanudarPiloto)).toBeDefined();
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith(M.sesion.anuncioEnPausa);
		await vi.advanceTimersByTimeAsync(10_000);
		flushSync();

		buscarBoton(M.sesion.botonReanudarPiloto)?.click();
		flushSync();
		expect(estadoMock.anunciarPoliteMock).not.toHaveBeenCalledWith(M.sesion.anuncioReanudado);
		await vi.advanceTimersByTimeAsync(10_000);
		flushSync();
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith('¡Empieza!');
	});

	it('abrir el reporte de dolor pausa y cancelarlo lo deja en pausa', async () => {
		await montarReps('automatico');

		await vi.advanceTimersByTimeAsync(5_000);
		flushSync();
		buscarBoton(M.sesion.botonReportarDolor)?.click();
		flushSync();

		await vi.advanceTimersByTimeAsync(20_000);
		flushSync();

		buscarBoton(M.sesion.botonCancelar)?.click();
		flushSync();
		expect(buscarBoton(M.sesion.botonReanudarPiloto)).toBeDefined();
		await vi.advanceTimersByTimeAsync(10_000);
		flushSync();

		buscarBoton(M.sesion.botonReanudarPiloto)?.click();
		flushSync();
		await vi.advanceTimersByTimeAsync(10_000);
		flushSync();
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith('¡Empieza!');
	});

	it('automático: con un ejercicio por tiempo corriendo, el dolor pausa y no avanza la fase', async () => {
		await montarTiempo('automatico', 1);

		// Prepara 15 s y lleva 5 s del sostén de 30 s.
		await vi.advanceTimersByTimeAsync(15_000);
		flushSync();
		await vi.advanceTimersByTimeAsync(5_000);
		flushSync();
		buscarBoton(M.sesion.botonReportarDolor)?.click();
		flushSync();

		// Con el reporte abierto el reloj no avanza: más de la duración
		// entera no cierra la serie ni suena el fin.
		await vi.advanceTimersByTimeAsync(60_000);
		flushSync();
		expect(estadoMock.completarSerieMock).not.toHaveBeenCalled();
		expect(estadoMock.sonarMock).not.toHaveBeenCalledWith('serie-completada');
		expect(buscarBoton(M.sesion.botonCancelar)).toBeDefined();

		// Cancelar vuelve al ejercicio en pausa y el tiempo sigue desde
		// donde quedó: faltan 25 s, no 30.
		buscarBoton(M.sesion.botonCancelar)?.click();
		flushSync();
		expect(buscarBoton(M.sesion.botonReanudarPiloto)).toBeDefined();
		buscarBoton(M.sesion.botonReanudarPiloto)?.click();
		flushSync();
		await vi.advanceTimersByTimeAsync(25_000);
		flushSync();
		expect(estadoMock.completarSerieMock).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(5_000);
		flushSync();
		expect(estadoMock.completarSerieMock).toHaveBeenCalledWith(30, null, expect.any(Number));
	});

	it('abrir el diálogo de finalizar pausa y seguir entrenando lo deja en pausa', async () => {
		await montarReps('automatico');

		await vi.advanceTimersByTimeAsync(5_000);
		flushSync();
		buscarBoton(M.sesion.botonTerminarSesion)?.click();
		flushSync();
		expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();

		await vi.advanceTimersByTimeAsync(20_000);
		flushSync();
		expect(estadoMock.sonarMock).not.toHaveBeenCalledWith('largada');

		buscarBoton(M.sesion.botonSeguirEntrenando)?.click();
		flushSync();
		expect(buscarBoton(M.sesion.botonReanudarPiloto)).toBeDefined();
	});

	it('en manual no hay Pausar y nada arranca solo', async () => {
		await montarReps('manual');

		expect(botonPausar()).toBeUndefined();
		expect(estadoMock.sonarMock).not.toHaveBeenCalledWith('inicio-preparacion');
		await vi.advanceTimersByTimeAsync(60_000);
		flushSync();
		expect(estadoMock.completarSerieMock).not.toHaveBeenCalled();
	});

	it('salir de la pantalla detiene el reloj sin avisos sueltos', async () => {
		await montarReps('automatico');

		await vi.advanceTimersByTimeAsync(5_000);
		flushSync();
		const llamadas = estadoMock.sonarMock.mock.calls.length;
		if (instancia) unmount(instancia);
		instancia = undefined;
		await vi.advanceTimersByTimeAsync(30_000);
		expect(estadoMock.sonarMock.mock.calls.length).toBe(llamadas);
		expect(estadoMock.completarSerieMock).not.toHaveBeenCalled();
	});

	it('montar el ejercicio instala una sola vigilancia del segundo plano', async () => {
		const escucha = vi.spyOn(document, 'addEventListener');
		await montarReps('automatico');
		const veces = escucha.mock.calls.filter(([evento]) => evento === 'visibilitychange').length;
		escucha.mockRestore();
		expect(veces).toBe(1);
	});

	it('con la app en segundo plano el reloj se pausa solo', async () => {
		await montarReps('automatico');

		await vi.advanceTimersByTimeAsync(5_000);
		flushSync();
		Object.defineProperty(document, 'hidden', { value: true, configurable: true });
		document.dispatchEvent(new Event('visibilitychange'));
		flushSync();
		Object.defineProperty(document, 'hidden', { value: false, configurable: true });

		expect(buscarBoton(M.sesion.botonReanudarPiloto)).toBeDefined();
		await vi.advanceTimersByTimeAsync(10_000);
		flushSync();
		expect(estadoMock.sonarMock).not.toHaveBeenCalledWith('largada');
	});

	it('automático: volver a una sesión en memoria prepara y suena una sola vez', async () => {
		await montarReps('automatico');

		const primeras = estadoMock.sonarMock.mock.calls.filter(
			(c) => c[0] === 'inicio-preparacion',
		);
		expect(primeras).toHaveLength(1);

		if (instancia) unmount(instancia);
		instancia = undefined;
		await montarReps('automatico');

		const todas = estadoMock.sonarMock.mock.calls.filter(
			(c) => c[0] === 'inicio-preparacion',
		);
		expect(todas).toHaveLength(2);
	});

	it('omitir el descanso y salir antes de la serie devuelve a la preparación normal', async () => {
		await montarReps('automatico', 2);

		await vi.advanceTimersByTimeAsync(15_000);
		flushSync();
		await vi.advanceTimersByTimeAsync(30_000);
		flushSync();
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();
		await vi.advanceTimersByTimeAsync(800);
		flushSync();

		// Salir en el mismo instante en que se omite: la serie aún no entró.
		buscarBoton(M.sesion.botonSaltarDescanso)?.click();
		if (instancia) unmount(instancia);
		instancia = undefined;

		const desde = estadoMock.sonarMock.mock.calls.length;
		await montar();
		expect(estadoMock.sonarMock.mock.calls.slice(desde).map((c) => c[0]))
			.toContain('inicio-preparacion');
	});

	it('manual: volver a una sesión en memoria vibra, suena y avisa una sola vez', async () => {
		await montarReps('manual');
		await vi.advanceTimersByTimeAsync(1500);
		flushSync();

		expect(estadoMock.vibrarMock.mock.calls.filter((c) => c[0] === 'inicio')).toHaveLength(1);
		expect(estadoMock.sonarMock.mock.calls.filter((c) => c[0] === 'inicio-serie')).toHaveLength(1);
		const avisos = estadoMock.anunciarPoliteMock.mock.calls.filter((c) =>
			String(c[0]).includes(M.sesion.avisoReanudada),
		);
		expect(avisos).toHaveLength(1);
	});

	it('manual: retomar desde el respaldo dice el aviso una sola vez', async () => {
		localStorage.setItem('modo-sesion', 'manual');
		establecerCatalogo([ejercicioBase({ id: 'ej-a', nombre: 'Sentadilla de prueba' })]);
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue({
			id: 1,
			sesion: sesionReps(3),
			guardada_en: Date.now(),
		});
		await montar();
		await vi.advanceTimersByTimeAsync(1500);
		flushSync();

		const avisos = estadoMock.anunciarPoliteMock.mock.calls.filter((c) =>
			String(c[0]).includes(M.sesion.avisoReanudada),
		);
		expect(avisos).toHaveLength(1);
		expect(estadoMock.vibrarMock.mock.calls.filter((c) => c[0] === 'inicio')).toHaveLength(1);
	});

	it('automático: salir antes del aviso del descanso no lo dice en Inicio', async () => {
		await montarReps('automatico');
		await vi.advanceTimersByTimeAsync(16_000);
		flushSync();

		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		await vi.advanceTimersByTimeAsync(500);
		flushSync();
		const dichos = estadoMock.anunciarPoliteMock.mock.calls.length;

		if (instancia) unmount(instancia);
		instancia = undefined;
		await vi.advanceTimersByTimeAsync(3000);
		flushSync();

		expect(estadoMock.anunciarPoliteMock.mock.calls.length).toBe(dichos);
	});

	it('la ayuda del tema sesion dice lo que pasa en cada modo', () => {
		const texto = TEMAS_AYUDA.sesion.partes
			.flatMap((parte) => [parte.subtitulo ?? '', ...parte.parrafos])
			.join(' ');
		expect(texto).toContain('manual');
		expect(texto).toContain('automático');
		expect(texto).toContain('están en Configuración, Entrenamiento.');
	});
});
