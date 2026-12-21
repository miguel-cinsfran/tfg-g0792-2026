// @vitest-environment jsdom
//
// El objetivo de la serie tiene que oírse en una sola parada: lo que se ve
// va en un nodo oculto al lector y la frase entera, en otro.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import type { Unidad } from '$lib/mensajes/formato';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { ejercicioBase } from '$lib/../../tests/fixtures/ejercicio-base';
import { establecerCatalogo } from '$lib/catalogo/estado';
import type { SesionEnCurso } from '$lib/motor/schema';

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	sesionActual: null as SesionEnCurso | null,
	obtenerSesionEnCursoMock: vi.fn(),
	obtenerHistorialMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
vi.mock('$app/paths', () => ({ resolve: (r: string) => r }));
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: vi.fn(),
	anunciarAssertive: vi.fn(),
}));
vi.mock('$lib/sonido/reproducir', () => ({ sonar: vi.fn(), precargar: vi.fn(), sonidosActivados: () => false }));
vi.mock('$lib/sonido/musica', () => ({
	callarFondo: vi.fn(),
	reproducirFondo: vi.fn(),
	musicaActivada: () => false,
	establecerMusicaActivada: () => {},
}));
vi.mock('$lib/haptica/vibrar', () => ({ vibrar: vi.fn() }));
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
	obtenerHistorial: (...a: unknown[]) => estadoMock.obtenerHistorialMock(...a),
	obtenerUltimaSesion: () => Promise.resolve(null),
}));
vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: (...a: unknown[]) => estadoMock.obtenerSesionEnCursoMock(...a),
	borrarSesionEnCurso: () => Promise.resolve(),
}));
vi.mock('$lib/stores/sesion.svelte', () => ({
	obtenerSesion: () => estadoMock.sesionActual,
	comenzar: vi.fn(),
	restaurar: vi.fn(),
	completarSerie: vi.fn(),
	corregirUltimaSerie: vi.fn(),
	siguienteEjercicio: vi.fn(),
	omitirEjercicio: () => {},
	registrarDolor: vi.fn(),
	corregirDolor: vi.fn(),
	sustituir: vi.fn(),
	cancelar: vi.fn(),
	descartar: vi.fn(),
	cerrar: async () => ({}),
}));
vi.mock('$lib/motor/generador', () => ({
	generarSesion: () => ({ plan: [], patrones_sin_pool: [] }),
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

describe('Texto del objetivo en la serie de /sesion', () => {
	let instancia: ReturnType<typeof mount>;

	async function montarSerie(medido_en: Unidad, reps_objetivo: number): Promise<void> {
		establecerCatalogo([
			ejercicioBase({ id: 'ej-objetivo', nombre: 'Ejercicio del objetivo', medido_en }),
		]);
		estadoMock.sesionActual = {
			tipo: 'FULL_BODY',
			fecha_inicio: Date.now(),
			plan: [
				{
					ejercicio_id: 'ej-objetivo',
					series: 2,
					reps_objetivo,
					rir_objetivo: 2,
					descanso_segundos: 60,
				},
			],
			indice_ejercicio: 0,
			indice_serie: 0,
			ejecutados: [],
			cancelada_por_dolor: false,
		};
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.querySelector('h1')?.textContent?.trim()).toBe(
				'Ejercicio del objetivo',
			);
		});
		flushSync();
	}

	function parrafoObjetivo(): HTMLElement {
		const progreso = Array.from(document.body.querySelectorAll('p')).find((p) =>
			p.textContent?.includes(M.sesion.progresoEjercicio(1, 1)),
		);
		const objetivo = progreso?.nextElementSibling;
		expect(objetivo, 'párrafo del objetivo junto al progreso').not.toBeNull();
		return objetivo as HTMLElement;
	}

	// TalkBack hace una parada por nodo de texto. Solo cuentan los que
	// tienen contenido y no cuelgan de un aria-hidden.
	function nodosDelLector(raiz: Element): string[] {
		const nodos: string[] = [];
		function visitar(nodo: Node): void {
			if (
				nodo.nodeType === Node.ELEMENT_NODE &&
				(nodo as Element).getAttribute('aria-hidden') === 'true'
			) return;
			if (nodo.nodeType === Node.TEXT_NODE) {
				const texto = nodo.textContent ?? '';
				if (texto.trim() !== '') nodos.push(texto);
			}
			for (const hijo of Array.from(nodo.childNodes)) visitar(hijo);
		}
		visitar(raiz);
		return nodos;
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase();
		estadoMock.sesionActual = null;
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
		estadoMock.obtenerHistorialMock.mockReset();
		estadoMock.obtenerHistorialMock.mockResolvedValue([]);
		localStorage.setItem('modo-sesion', 'manual');
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		estadoMock.sesionActual = null;
		establecerCatalogo([]);
		localStorage.removeItem('modo-sesion');
	});

	it('repeticiones: la frase entera llega en un solo nodo al lector', async () => {
		await montarSerie('repeticiones', 6);

		expect(nodosDelLector(parrafoObjetivo())).toEqual([
			M.sesion.objetivo(6, 'repeticiones', 2),
		]);
	});

	it('segundos: la frase entera llega en un solo nodo al lector', async () => {
		await montarSerie('segundos', 30);

		expect(nodosDelLector(parrafoObjetivo())).toEqual([
			M.sesion.objetivo(30, 'segundos', 2),
		]);
	});
});
