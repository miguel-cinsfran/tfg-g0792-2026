// @vitest-environment jsdom
//
// Un toque que llega justo después de un cambio que hizo la app sola no
// mueve la sesión: ni cierra una serie sin repeticiones ni salta un descanso
// que recién empieza. A los 900 ms el mismo toque sí actúa.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { ejercicioBase } from '$lib/../../tests/fixtures/ejercicio-base';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { aplicarSerieCompletada } from '$lib/motor/serie';
import type { SesionEnCurso } from '$lib/motor/schema';

const mock = vi.hoisted(() => ({
	perfil: null as unknown,
	sesionActual: null as SesionEnCurso | null,
	obtenerRespaldo: vi.fn(),
	obtenerHistorial: vi.fn(),
	completarSerie: vi.fn(),
}));

vi.mock('$app/navigation', () => ({ goto: () => {} }));
vi.mock('$app/paths', () => ({ resolve: (r: string) => r }));
vi.mock('$lib/a11y/live-region', () => ({ anunciarPolite: () => {}, anunciarAssertive: () => {} }));
vi.mock('$lib/sonido/reproducir', () => ({ sonar: () => {}, precargar: () => {}, sonidosActivados: () => false }));
vi.mock('$lib/sonido/musica', () => ({
	callarFondo: () => {}, reproducirFondo: () => {}, musicaActivada: () => false, establecerMusicaActivada: () => {},
}));
vi.mock('$lib/haptica/vibrar', () => ({ vibrar: () => {} }));
vi.mock('$lib/errores/anunciar', () => ({ anunciarError: () => {} }));
vi.mock('$lib/db/perfil', () => ({ obtenerPerfil: () => Promise.resolve(mock.perfil) }));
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
	obtenerUltimaSesion: () => Promise.resolve(null),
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
		mock.completarSerie(...a);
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
	cerrar: async () => ({}),
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

function sesionTiempo(): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: Date.now(),
		plan: [{ ejercicio_id: 'ej-t', series: 2, reps_objetivo: 20, rir_objetivo: 2, descanso_segundos: 60 }],
		indice_ejercicio: 0,
		indice_serie: 0,
		ejecutados: [],
		cancelada_por_dolor: false,
	};
}

function buscarBoton(texto: string): HTMLButtonElement | undefined {
	return Array.from(document.body.querySelectorAll('button')).find(
		(b) => b.textContent?.trim() === texto,
	);
}

describe('toque tardío en la barra de la sesión', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	async function avanzar(ms: number): Promise<void> {
		await vi.advanceTimersByTimeAsync(ms);
		flushSync();
	}

	beforeEach(async () => {
		document.body.innerHTML = '';
		vi.useFakeTimers();
		localStorage.clear();
		localStorage.setItem('modo-sesion', 'automatico');
		establecerCatalogo([ejercicioBase({ id: 'ej-t', nombre: 'Plancha', medido_en: 'segundos' })]);
		mock.perfil = perfilBase();
		mock.sesionActual = sesionTiempo();
		mock.completarSerie.mockReset();
		mock.obtenerRespaldo.mockReset();
		mock.obtenerRespaldo.mockResolvedValue(null);
		mock.obtenerHistorial.mockReset();
		mock.obtenerHistorial.mockResolvedValue([]);
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await avanzar(0);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		establecerCatalogo([]);
		localStorage.clear();
		vi.useRealTimers();
	});

	it('tras pasar la cuenta a la acción, ignora el toque a los 300 ms y lo acepta a los 900', async () => {
		await avanzar(15_000);
		expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeDefined();

		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		await avanzar(300);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		expect(mock.completarSerie).not.toHaveBeenCalled();

		await avanzar(600);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		expect(mock.completarSerie).toHaveBeenCalledTimes(1);
	});

	it('tras terminar la serie sola, ignora "Omitir descanso" a los 300 ms y lo acepta a los 900', async () => {
		await avanzar(15_000 + 20_000);
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();

		buscarBoton(M.sesion.botonSaltarDescanso)?.click();
		flushSync();
		await avanzar(300);
		buscarBoton(M.sesion.botonSaltarDescanso)?.click();
		flushSync();
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeDefined();

		await avanzar(600);
		buscarBoton(M.sesion.botonSaltarDescanso)?.click();
		flushSync();
		expect(buscarBoton(M.sesion.botonSaltarDescanso)).toBeUndefined();
	});

	it('tras llegar el descanso a cero, ignora el toque a los 300 ms y lo acepta a los 900', async () => {
		await avanzar(15_000 + 20_000 + 60_000);
		expect(buscarBoton(M.sesion.botonSerieTerminada)).toBeDefined();

		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		await avanzar(300);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		expect(mock.completarSerie).toHaveBeenCalledTimes(1);

		await avanzar(600);
		buscarBoton(M.sesion.botonSerieTerminada)?.click();
		flushSync();
		expect(mock.completarSerie).toHaveBeenCalledTimes(2);
	});
});
