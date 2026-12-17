// @vitest-environment jsdom
//
// El relleno inferior de <main> debe reservar el alto de la barra de
// accion al final de TODO el contenido, no con un div en medio del flujo.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { mount, unmount, flushSync, createRawSnippet } from 'svelte';
import type { ComponentProps } from 'svelte';

const estadoMock = vi.hoisted(() => ({
	pathname: '/config',
	gotoMock: vi.fn(),
	onNavigateMock: vi.fn(),
	sonarMock: vi.fn(),
	musicaFondoMock: vi.fn(),
	musicaSesionMock: vi.fn(),
	pausarMusicaMock: vi.fn(),
	reanudarMusicaMock: vi.fn(),
	registerSWMock: vi.fn()
}));

vi.mock('$app/state', () => ({
	page: {
		get url() {
			return {
				get pathname() {
					return estadoMock.pathname;
				}
			};
		}
	}
}));

vi.mock('$app/paths', () => ({ resolve: (ruta: string) => ruta }));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args),
	onNavigate: (...args: unknown[]) => estadoMock.onNavigateMock(...args),
	afterNavigate: (fn: (nav: unknown) => void) => fn
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args),
	precargar: () => {}
}));

vi.mock('$lib/sonido/musica', () => ({
	reproducirFondo: (...args: unknown[]) => estadoMock.musicaFondoMock(...args),
	reproducirSesion: (...args: unknown[]) =>
		estadoMock.musicaSesionMock(...args),
	pausar: (...args: unknown[]) => estadoMock.pausarMusicaMock(...args),
	reanudar: (...args: unknown[]) => estadoMock.reanudarMusicaMock(...args)
}));

vi.mock('@capacitor/core', () => ({
	Capacitor: { isNativePlatform: () => false }
}));

vi.mock('virtual:pwa-register', () => ({
	registerSW: (...args: unknown[]) => estadoMock.registerSWMock(...args)
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver =
	ResizeObserverStub as unknown as typeof ResizeObserver;

import Layout from './+layout.svelte';

const perfilMinimo = {
	id: 1 as const,
	nombre: 'Test',
	anio_nacimiento: 1990,
	peso_kg: 70,
	disclaimer_aceptado: true,
	fecha_aceptacion_disclaimer: 1000000,
	objetivo: 'fuerza' as const,
	nivel_experiencia: 'principiante' as const,
	evaluacion_por_patron: {
		PUSH: 'principiante' as const,
		PULL: 'principiante' as const,
		LEGS: 'principiante' as const,
		CORE: 'principiante' as const
	},
	ajuste_desbalance_activo: null,
	fecha_evaluacion: 1000000,
	dias_semana: 3,
	duracion_sesion_min: 30,
	split: 'FULL_BODY' as const,
	zonas_dolor_preexistente: [],
	tiene_anclaje: false,
	fecha_primera_sesion: null
};

// Pagina con una barra de accion y una fila de musica despues, como el
// final de la sesion. La barra real publica su alto en el documento; aca
// el marcado basta para comprobar el sitio del relleno en el <main>.
const children = createRawSnippet(() => ({
	render: () => `
		<div class="pagina">
			<h1>Descanso</h1>
			<div role="region" aria-label="Acciones de la pantalla"><button>Continuar</button></div>
			<p>Musica</p>
		</div>
	`
})) as unknown as ComponentProps<typeof Layout>['children'];

const fuenteLayout = readFileSync('src/routes/+layout.svelte', 'utf-8');
const fuenteBarra = readFileSync('src/lib/components/BarraAccion.svelte', 'utf-8');

describe('Relleno inferior con barra de accion (+layout.svelte)', () => {
	let instancia: ReturnType<typeof mount> | null = null;

	beforeEach(() => {
		document.body.innerHTML = '';
		document.documentElement.style.removeProperty('--alto-barra-accion');
		estadoMock.gotoMock.mockReset();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = null;
		document.documentElement.style.removeProperty('--alto-barra-accion');
	});

	it('el relleno de <main> incluye el alto de la barra mas 1,5rem', () => {
		instancia = mount(Layout, {
			target: document.body,
			props: { data: { perfil: perfilMinimo }, children }
		});
		flushSync();

		const main = document.body.querySelector('main') as HTMLElement;
		const relleno = main.getAttribute('style') ?? '';
		expect(relleno).toContain('var(--alto-barra-accion, 0px)');
		expect(relleno).toContain('1.5rem');
		expect(relleno).toContain('max(');
	});

	it('la fila de musica va despues de la barra y no queda un espaciador en medio', () => {
		instancia = mount(Layout, {
			target: document.body,
			props: { data: { perfil: perfilMinimo }, children }
		});
		flushSync();

		const main = document.body.querySelector('main') as HTMLElement;
		const barra = main.querySelector('[role="region"]') as HTMLElement;
		const musica = Array.from(main.querySelectorAll('p')).find(
			(p) => p.textContent === 'Musica'
		) as HTMLElement;
		expect(barra.nextElementSibling).toBe(musica);
		expect(main.querySelector('[aria-hidden="true"][style*="height"]')).toBeNull();
		expect(fuenteBarra).not.toMatch(/aria-hidden="true"[^>]*style:height/);
	});

	it('con 640 px de alto o menos no se reserva el alto de la barra', () => {
		expect(fuenteLayout).toMatch(/@media\s*\(max-height:\s*640px\)/);
		const bloque =
			fuenteLayout.match(/@media\s*\(max-height:\s*640px\)\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		expect(bloque).toMatch(/--alto-barra-accion:\s*0px/);
	});
});
