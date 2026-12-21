// @vitest-environment jsdom
//
// Detalle de una sesión del historial: fecha, tipo, series y dolor, más
// la vuelta a Progreso por el botón y por el atrás del teléfono.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import { sesionDelHistorial } from '$lib/../../tests/fixtures/sesion-del-historial';
import { popularCatalogo } from '$lib/catalogo/cargar';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { mensajePara } from '$lib/errores/mensajes';
import {
	registrarOrigenDetalle,
	limpiarOrigenDetalle,
} from '$lib/a11y/origen-detalle.svelte';
import type { SesionCompletada } from '$lib/motor/schema';

const estadoMock = vi.hoisted(() => ({
	id: 'sesion-historial-001',
	sesion: null as SesionCompletada | null | undefined,
	sesionPromise: null as Promise<SesionCompletada | null | undefined> | null,
	gotoMock: vi.fn(),
}));

vi.mock('$app/state', () => ({
	page: {
		get params() {
			return { id: estadoMock.id };
		},
	},
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
}));

vi.mock('$lib/db/sesiones', () => ({
	obtenerSesionPorId: () => estadoMock.sesionPromise ?? Promise.resolve(estadoMock.sesion),
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: () => {},
}));

describe('detalle de una sesión del historial', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		estadoMock.id = 'sesion-historial-001';
		estadoMock.sesion = sesionDelHistorial();
		estadoMock.sesionPromise = null;
		estadoMock.gotoMock.mockReset();
		limpiarOrigenDetalle('progreso');
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.restoreAllMocks();
	});

	function texto(): string {
		return (document.body.textContent ?? '').replace(/\s+/g, ' ').trim();
	}

	function titulo(): string {
		return document.body.querySelector('h1')?.textContent?.trim() ?? '';
	}

	function itemsDe(indice: number): string[] {
		const lista = document.body.querySelectorAll('section > ul')[indice];
		return [...(lista?.querySelectorAll('li') ?? [])].map((li) => li.textContent?.trim() ?? '');
	}

	async function montar(): Promise<void> {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.querySelector('h1')).not.toBeNull();
		});
	}

	it('muestra la fecha, el tipo y la duración, y un encabezado y lista por ejercicio', async () => {
		await montar();

		expect(titulo()).toBe('Jueves 18 de diciembre de 2025');
		expect(texto()).toContain('Tren inferior, 24 minutos');
		expect([...document.body.querySelectorAll('h2')].map((h) => h.textContent?.trim())).toEqual([
			'Flexión en pared',
			'Plancha abdominal',
			'Ejercicio no disponible',
		]);
	});

	it('cada serie es un elemento, con unidad, sin completar y dolor al final', async () => {
		await montar();

		expect(itemsDe(0)).toEqual([
			'Serie 1: 12 repeticiones',
			'Serie 2: 12 repeticiones',
			'Serie 3: 12 repeticiones',
		]);
		expect(itemsDe(1)).toEqual([
			'Serie 1: 30 segundos',
			'Serie 2: 30 segundos',
			'Serie 3: sin completar',
		]);
		expect(itemsDe(2)).toEqual(['Serie 1: 8', 'Serie 2: 8', 'Dolor: rodillas y tobillos.']);
	});

	it('la sesión interrumpida lo dice en la línea del tipo', async () => {
		estadoMock.sesion = sesionDelHistorial({ cancelada_por_dolor: true });
		await montar();

		expect(texto()).toContain('Tren inferior, 24 minutos, interrumpida por dolor');
	});

	it('mientras se lee no hay título y el foco va al título cuando aparece', async () => {
		let entregar!: (s: SesionCompletada) => void;
		estadoMock.sesionPromise = new Promise((r) => { entregar = r; });
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		expect(document.body.querySelector('h1')).toBeNull();

		entregar(sesionDelHistorial());
		await vi.waitFor(() => {
			expect(document.activeElement).toBe(document.body.querySelector('h1'));
		});
	});

	it('un identificador que no existe muestra el texto y el botón Atrás', async () => {
		estadoMock.sesion = null;
		await montar();

		expect(titulo()).toBe('Sesión no encontrada');
		expect(texto()).toContain('Esta sesión no está en el historial.');
		expect(document.body.querySelector('button[aria-label="Atrás"]')).not.toBeNull();
	});

	it('un fallo de lectura se muestra como en Progreso', async () => {
		estadoMock.sesionPromise = Promise.reject(new Error('fallo de lectura'));
		await montar();

		expect(texto()).toContain(mensajePara('ERR-DB-READ'));
	});

	it('Atrás vuelve por historial cuando hay origen', async () => {
		const back = vi.spyOn(history, 'back').mockImplementation(() => {});
		registrarOrigenDetalle('sesion-historial-001', 'progreso');
		await montar();

		document.body.querySelector<HTMLButtonElement>('button[aria-label="Atrás"]')?.click();
		expect(back).toHaveBeenCalledOnce();
		expect(estadoMock.gotoMock).not.toHaveBeenCalled();
	});

	it('sin origen, Atrás vuelve a Progreso por navegación', async () => {
		await montar();

		document.body.querySelector<HTMLButtonElement>('button[aria-label="Atrás"]')?.click();
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/progreso');
	});
});
