// @vitest-environment jsdom
//
// Pantalla de inicio: el botón "Empezar entrenamiento" avisa cuando hay
// una sesión sin terminar. Con sesión guardada se llama "Continuar
// sesión" (M.inicio.botonEmpezarEntrenamientoSesion); sin sesión,
// conserva el nombre de siempre. La aserción va sobre el nombre
// accesible, nunca sobre clases ni sobre la presencia del SVG.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaInicio from './+page.svelte';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { popularCatalogo } from '$lib/catalogo/cargar';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { M } from '$lib/mensajes/ui';
import type { SesionEnCursoGuardada } from '$lib/db/db';
import type { SesionCompletada } from '$lib/motor/schema';

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	historial: [] as SesionCompletada[],
	sesionEnCurso: null as SesionEnCursoGuardada | null,
	obtenerSesionEnCursoMock: vi.fn(),
	gotoMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarErrorMock: vi.fn(),
	sonarMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args),
}));

vi.mock('$lib/errores/anunciar', () => ({
	anunciarError: (...args: unknown[]) => estadoMock.anunciarErrorMock(...args),
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args),
}));

vi.mock('$lib/db/perfil', () => ({
	obtenerPerfil: () => Promise.resolve(estadoMock.perfil),
}));

vi.mock('$lib/db/estado', () => ({
	obtenerEstadosTodos: () => Promise.resolve([]),
	marcarResuelto: () => Promise.resolve(),
	reprogramarRevision: () => Promise.resolve(),
	PREFIJO_RAZON_DOLOR: 'Dolor en ',
}));

vi.mock('$lib/db/sesiones', () => ({
	obtenerHistorial: () => Promise.resolve(estadoMock.historial),
	obtenerUltimaSesion: () => Promise.resolve(null),
}));

vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: (...args: unknown[]) => estadoMock.obtenerSesionEnCursoMock(...args),
}));

describe('Inicio sin anuncio de llegada', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase();
		estadoMock.historial = [];
		estadoMock.sesionEnCurso = null;
		popularCatalogo(catalogoRaw);
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('no dice Inicio listo al entrar', async () => {
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();
		await vi.waitFor(() => {
			expect(document.body.querySelector('h1')).not.toBeNull();
		});
		await new Promise((r) => setTimeout(r, 50));
		flushSync();

		const anuncios = estadoMock.anunciarPoliteMock.mock.calls.flat().join(' | ');
		expect(anuncios).not.toContain('Inicio listo');
		expect(document.body.textContent).not.toContain('Inicio listo');
		expect(document.body.textContent).not.toContain(M.inicio.progresoTitulo);
	});
});

describe('Inicio - tarjeta Progreso', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase({
			dias_semana: 3,
			fecha_primera_sesion: Date.now() - 15 * 24 * 60 * 60 * 1000,
		});
		estadoMock.historial = [{
			id: 'sesion-hoy',
			fecha: Date.now(),
			tipo: 'FULL_BODY',
			ejercicios: [],
			duracion_minutos: 30,
			cancelada_por_dolor: false,
		}];
		estadoMock.sesionEnCurso = null;
		popularCatalogo(catalogoRaw);
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('la tarjeta dice la frase entera con una sola unidad de días', async () => {
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			expect(document.body.textContent).toContain('Semana 3. Entrenaste 1 de 3 días.');
		});
		expect(document.body.textContent).not.toContain('días días');
	});
});

describe('Boton "Empezar entrenamiento" con sesion en curso', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.perfil = perfilBase();
		estadoMock.historial = [];
		estadoMock.sesionEnCurso = null;
		popularCatalogo(catalogoRaw);
		estadoMock.obtenerSesionEnCursoMock.mockReset();
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(null);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function nombreAccesible(boton: HTMLButtonElement): string {
		return boton.getAttribute('aria-label') ?? boton.textContent?.trim() ?? '';
	}

	it('sin sesion guardada: el boton conserva el nombre de siempre', async () => {
		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();

		const boton = await vi.waitFor(() => {
			const b = Array.from(document.body.querySelectorAll('button')).find(
				(el) => nombreAccesible(el as HTMLButtonElement) === M.inicio.botonEmpezarEntrenamiento,
			);
			expect(b).toBeDefined();
			return b as HTMLButtonElement;
		});

		expect(nombreAccesible(boton)).toBe(M.inicio.botonEmpezarEntrenamiento);
		expect(
			Array.from(document.body.querySelectorAll('button')).some(
				(el) => nombreAccesible(el as HTMLButtonElement) === M.inicio.botonEmpezarEntrenamientoSesion,
			),
		).toBe(false);
	});

	it('con sesion guardada: el nombre accesible avisa y el de siempre desaparece', async () => {
		estadoMock.sesionEnCurso = {
			id: 1,
			guardada_en: Date.now(),
			sesion: {
				tipo: 'FULL_BODY',
				fecha_inicio: Date.now(),
				plan: [],
				indice_ejercicio: 0,
				indice_serie: 0,
				ejecutados: [],
				cancelada_por_dolor: false,
			},
		};
		estadoMock.obtenerSesionEnCursoMock.mockResolvedValue(estadoMock.sesionEnCurso);

		instancia = mount(PaginaInicio, { target: document.body });
		flushSync();

		await vi.waitFor(() => {
			const b = Array.from(document.body.querySelectorAll('button')).find(
				(el) => nombreAccesible(el as HTMLButtonElement) === M.inicio.botonEmpezarEntrenamientoSesion,
			);
			expect(b).toBeDefined();
		});
		expect(
			Array.from(document.body.querySelectorAll('button')).some(
				(el) => nombreAccesible(el as HTMLButtonElement) === M.inicio.botonEmpezarEntrenamiento,
			),
		).toBe(false);
	});
});
