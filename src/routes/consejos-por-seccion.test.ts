// @vitest-environment jsdom
//
// Cada sección muestra su propio consejo la primera vez y no lo repite.
// Se monta la pantalla entera y se recorre el diálogo con botones reales.

import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync, tick } from 'svelte';
import { M } from '$lib/mensajes/ui';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { popularCatalogo } from '$lib/catalogo/cargar';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import PaginaBiblioteca from './biblioteca/+page.svelte';
import PaginaProgreso from './progreso/+page.svelte';
import PaginaPerfil from './perfil/+page.svelte';
import PaginaConfiguracion from './config/+page.svelte';

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

const estadoMock = vi.hoisted(() => ({
	perfil: null as unknown,
	historial: [] as unknown[],
	dolor: [] as unknown[],
	bloqueados: [] as unknown[],
	gotoMock: vi.fn(),
	historialTarde: false,
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args)
}));

vi.mock('$app/paths', () => ({ resolve: (ruta: string) => ruta }));

vi.mock('$lib/a11y/live-region', () => ({ anunciarAssertive: () => {} }));

vi.mock('$lib/sonido/reproducir', () => ({ sonar: () => {}, precargar: () => {} }));

vi.mock('$lib/db/perfil', () => ({
	obtenerPerfil: () => Promise.resolve(estadoMock.perfil)
}));

vi.mock('$lib/db/estado', () => ({
	obtenerEstadosTodos: () => Promise.resolve([]),
	obtenerEstadosBloqueados: () => Promise.resolve(estadoMock.bloqueados),
	marcarResuelto: () => Promise.resolve(),
	reprogramarRevision: () => Promise.resolve(),
	PREFIJO_RAZON_DOLOR: 'Dolor en '
}));

vi.mock('$lib/db/consultas', () => ({
	suscribirPerfil: (alRecibir: (perfil: unknown) => void) => {
		alRecibir(estadoMock.perfil);
		return () => {};
	},
	suscribirBloqueados: (alRecibir: (bloqueados: unknown) => void) => {
		alRecibir([...estadoMock.bloqueados]);
		return () => {};
	},
	suscribirEstados: (alRecibir: (estados: unknown) => void) => {
		alRecibir([]);
		return () => {};
	},
	suscribirHistorial: (alRecibir: (historial: unknown) => void) => {
		const entregar = () => alRecibir([...estadoMock.historial]);
		if (estadoMock.historialTarde) setTimeout(entregar, 20);
		else entregar();
		return () => {};
	},
	suscribirHistorialDolor: (alRecibir: (dolor: unknown) => void) => {
		alRecibir([...estadoMock.dolor]);
		return () => {};
	}
}));

vi.mock('$lib/db/sesiones', () => ({
	obtenerHistorial: () => Promise.resolve(estadoMock.historial),
}));

vi.mock('$lib/db/dolor', () => ({
	obtenerHistorialDolor: () => Promise.resolve(estadoMock.dolor)
}));

const CASOS = [
	{
		id: 'ejercicios' as const,
		pagina: PaginaBiblioteca,
		titulo: M.consejos.titulo.ejercicios,
		primera: M.consejos.paginas.ejercicios('Persona de prueba')[0]
	},
	{
		id: 'progreso' as const,
		pagina: PaginaProgreso,
		titulo: M.consejos.titulo.progreso,
		primera: M.consejos.paginas.progreso('Persona de prueba')[0]
	},
	{
		id: 'perfil' as const,
		pagina: PaginaPerfil,
		titulo: M.consejos.titulo.perfil,
		primera: M.consejos.paginas.perfil('Persona de prueba')[0]
	},
	{
		id: 'configuracion' as const,
		pagina: PaginaConfiguracion,
		titulo: M.consejos.titulo.configuracion,
		primera: M.consejos.paginas.configuracion('Persona de prueba')[0]
	}
];

describe.each(CASOS)('consejo de $id', (caso) => {
	let instancia: ReturnType<typeof mount> | undefined;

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

	function montar(): void {
		instancia = mount(caso.pagina, { target: document.body });
		flushSync();
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		localStorage.setItem('consejos-de-kin', '1');
		localStorage.setItem('consejos-vistos', '[]');
		localStorage.setItem('animaciones', 'desactivadas');
		Element.prototype.scrollIntoView = () => {};
		popularCatalogo(catalogoRaw);
		estadoMock.perfil = perfilBase();
		estadoMock.historial = [];
		estadoMock.dolor = [];
		estadoMock.bloqueados = [];
		estadoMock.gotoMock.mockReset();
		estadoMock.historialTarde = false;
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
	});

	it('muestra su primera página, deja visto solo su id y no vuelve a aparecer', async () => {
		montar();
		await vi.waitFor(() => expect(dialogo()).not.toBeNull());

		expect(dialogo()?.querySelector('h2')?.textContent?.trim()).toBe(caso.titulo);
		expect(dialogo()?.querySelector('[data-globo]')?.textContent).toContain(caso.primera);

		const paginas = M.consejos.paginas[caso.id]('Persona de prueba');
		for (let i = 1; i < paginas.length; i++) {
			boton(M.kin.dialogo.siguiente)?.click();
			flushSync();
			await tick();
			await tick();
		}
		boton(M.consejos.entendido)?.click();
		flushSync();

		expect(dialogo()).toBeNull();
		expect(vistos()).toEqual([caso.id]);

		unmount(instancia!);
		instancia = undefined;
		document.body.innerHTML = '';
		montar();
		flushSync();
		await new Promise((r) => setTimeout(r, 0));
		flushSync();

		expect(dialogo()).toBeNull();
	});

	it('con el consejo abierto no queda ningún botón suelto detrás, aunque el historial llegue tarde', async () => {
		estadoMock.historialTarde = true;
		montar();
		await vi.waitFor(() => expect(dialogo()).not.toBeNull());
		await new Promise((r) => setTimeout(r, 60));
		flushSync();

		const botones = [...document.querySelectorAll('button, a[href]')];
		expect(botones.some((b) => dialogo()!.contains(b))).toBe(true);
		const sueltos = botones.filter((b) => !dialogo()!.contains(b) && b.closest('[inert]') === null);
		expect(sueltos.map((b) => b.getAttribute('aria-label') ?? b.textContent?.trim())).toEqual([]);
	});
});

describe('el consejo de Configuración cuenta que Kin se puede quitar', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		localStorage.setItem('consejos-de-kin', '1');
		localStorage.setItem('consejos-vistos', '[]');
		localStorage.setItem('animaciones', 'desactivadas');
		estadoMock.perfil = perfilBase();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('la segunda página dice que se puede quitar a Kin desde Configuración', async () => {
		instancia = mount(PaginaConfiguracion, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).not.toBeNull());

		const siguiente = [...document.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === M.kin.dialogo.siguiente,
		);
		siguiente?.click();
		flushSync();
		await tick();
		await tick();

		expect(document.querySelector('[data-globo]')?.textContent).toContain(
			'Si prefieres entrenar sin mí, en Configuración puedes quitarme de la pantalla. Yo no me enojo.',
		);
	});
});
