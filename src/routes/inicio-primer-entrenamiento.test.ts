// @vitest-environment jsdom
//
// El primer entrenamiento se anuncia antes de entrar a la sesión. Estas
// pruebas miran qué abre el botón de Inicio y qué cambia en el dispositivo.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync, tick } from 'svelte';
import PaginaInicio from './+page.svelte';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { popularCatalogo } from '$lib/catalogo/cargar';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { M } from '$lib/mensajes/ui';

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	historial: [] as unknown[],
	estados: [] as unknown[],
	sesionEnCurso: null as unknown,
	plan: [] as unknown[],
	duracionEstimadaSeg: 1318,
	obtenerSesionEnCursoMock: vi.fn(),
	gotoMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarErrorMock: vi.fn(),
	sonarMock: vi.fn()
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args)
}));

vi.mock('$app/paths', () => ({ resolve: (ruta: string) => ruta }));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args)
}));

vi.mock('$lib/errores/anunciar', () => ({
	anunciarError: (...args: unknown[]) => estadoMock.anunciarErrorMock(...args)
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args)
}));

vi.mock('$lib/db/perfil', () => ({
	obtenerPerfil: () => Promise.resolve(estadoMock.perfil)
}));

vi.mock('$lib/db/estado', () => ({
	obtenerEstadosTodos: () => Promise.resolve(estadoMock.estados),
	marcarResuelto: () => Promise.resolve(),
	reprogramarRevision: () => Promise.resolve(),
	PREFIJO_RAZON_DOLOR: 'Dolor en '
}));

vi.mock('$lib/db/sesiones', () => ({
	obtenerHistorial: () => Promise.resolve(estadoMock.historial),
	obtenerUltimaSesion: () => Promise.resolve(null)
}));

vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: (...args: unknown[]) => estadoMock.obtenerSesionEnCursoMock(...args)
}));

vi.mock('$lib/motor/vista-previa', async (importOriginal) => {
	const mod = await importOriginal<typeof import('$lib/motor/vista-previa')>();
	return {
		...mod,
		obtenerVistaPrevia: () => ({
			tipo: 'FULL_BODY',
			plan: estadoMock.plan,
			patrones_sin_pool: [],
			patrones_fuera_del_plan: [],
			decisiones: [],
			duracionEstimadaSeg: estadoMock.duracionEstimadaSeg
		})
	};
});

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

describe('Inicio: consejo antes del primer entrenamiento', () => {
	let instancia: ReturnType<typeof mount>;

	function botonIniciar(): HTMLButtonElement {
		const boton = [...document.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === M.inicio.botonEmpezarEntrenamiento
		);
		if (!boton) throw new Error('No hay botón de iniciar entrenamiento');
		return boton as HTMLButtonElement;
	}

	function dialogo(): HTMLElement | null {
		return document.querySelector('[role="dialog"]');
	}

	function boton(texto: string): HTMLButtonElement | undefined {
		return [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto);
	}

	function vistos(): string[] {
		const crudo = localStorage.getItem('consejos-vistos');
		return crudo === null ? [] : JSON.parse(crudo) as string[];
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		localStorage.setItem('quitar-animaciones', '1');
		localStorage.setItem('consejos-de-kin', '1');
		localStorage.setItem('consejos-vistos', JSON.stringify(['inicio']));
		estadoMock.perfil = perfilBase();
		estadoMock.historial = [];
		estadoMock.estados = [];
		estadoMock.plan = [];
		estadoMock.sesionEnCurso = null;
		popularCatalogo(catalogoRaw);
		estadoMock.gotoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('con el consejo pendiente, el botón abre el diálogo y no navega', async () => {
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(botonIniciar()).toBeDefined());

		botonIniciar().click();
		flushSync();

		expect(dialogo()).not.toBeNull();
		expect(dialogo()?.querySelector('h2')?.textContent?.trim()).toBe(
			M.consejos.titulo.primerEntrenamiento
		);
		expect(estadoMock.gotoMock).not.toHaveBeenCalledWith('/sesion');
	});

	it('el botón final da el consejo por visto y entra a la sesión', async () => {
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(botonIniciar()).toBeDefined());
		botonIniciar().click();
		flushSync();

		for (let i = 0; i < 4; i++) {
			boton(M.kin.dialogo.siguiente)?.click();
			flushSync();
			await tick();
			await tick();
		}
		boton(M.consejos.entendidoEmpezar)?.click();
		flushSync();

		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/sesion');
		expect(vistos()).toContain('primer-entrenamiento');
	});

	it('cerrar antes del botón final no entra ni da el consejo por visto', async () => {
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(botonIniciar()).toBeDefined());
		botonIniciar().click();
		flushSync();

		document.querySelector<HTMLButtonElement>('[aria-label="Cerrar"]')?.click();
		flushSync();

		expect(dialogo()).toBeNull();
		expect(estadoMock.gotoMock).not.toHaveBeenCalledWith('/sesion');
		expect(vistos()).not.toContain('primer-entrenamiento');
	});

	it('con los consejos apagados, el botón entra directo a la sesión', async () => {
		localStorage.setItem('consejos-de-kin', '0');
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(botonIniciar()).toBeDefined());

		botonIniciar().click();
		flushSync();

		expect(dialogo()).toBeNull();
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/sesion');
	});

	it('tras Entendido del consejo de Inicio, Iniciar abre el del primer entrenamiento', async () => {
		localStorage.setItem('consejos-vistos', '[]');
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(botonIniciar()).toBeDefined());

		expect(dialogo()?.querySelector('h2')?.textContent?.trim()).toBe(M.consejos.titulo.inicio);
		boton(M.kin.dialogo.siguiente)?.click();
		flushSync();
		await tick();
		await tick();
		boton(M.consejos.entendido)?.click();
		flushSync();
		expect(dialogo()).toBeNull();

		botonIniciar().click();
		flushSync();
		expect(dialogo()?.querySelector('h2')?.textContent?.trim()).toBe(
			M.consejos.titulo.primerEntrenamiento
		);

		for (let i = 0; i < 4; i++) {
			boton(M.kin.dialogo.siguiente)?.click();
			flushSync();
			await tick();
			await tick();
		}
		boton(M.consejos.entendidoEmpezar)?.click();
		flushSync();
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/sesion');
	});

	it('tras cerrar el consejo de Inicio, Iniciar abre el del primer entrenamiento', async () => {
		localStorage.setItem('consejos-vistos', '[]');
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(botonIniciar()).toBeDefined());

		document.querySelector<HTMLButtonElement>('[aria-label="Cerrar"]')?.click();
		flushSync();
		expect(dialogo()).toBeNull();

		botonIniciar().click();
		flushSync();
		expect(dialogo()?.querySelector('h2')?.textContent?.trim()).toBe(
			M.consejos.titulo.primerEntrenamiento
		);
	});
});
