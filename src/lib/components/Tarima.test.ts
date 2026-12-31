// @vitest-environment jsdom

import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createRawSnippet, mount, unmount, flushSync } from 'svelte';
import 'fake-indexeddb/auto';
import Tarima from './Tarima.svelte';
import CierreSesion from './CierreSesion.svelte';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import type { SesionCompletada } from '$lib/motor/schema';
import type { EstadoSerie } from '$lib/sesion/recorrido';

vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
vi.mock('$app/paths', () => ({ resolve: (ruta: string) => ruta }));
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: vi.fn(),
	anunciarAssertive: vi.fn(),
}));
vi.mock('$lib/sonido/reproducir', () => ({ sonar: vi.fn() }));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

function montarCierre(completada: SesionCompletada): ReturnType<typeof mount> {
	return mount(CierreSesion, {
		target: document.body,
		props: {
			cerrando: false,
			errorCerrar: null,
			completada,
			rachaCierre: null,
			progresoCierre: null,
			vistaPreviaCierre: null,
			sugerencias: [],
			objetivo: undefined,
			recorrido: [['hecha', 'falta']] as EstadoSerie[][],
			sonido: null,
			onReintentar: () => Promise.resolve(),
		},
	});
}

describe('Tarima', () => {
	let instancia: ReturnType<typeof mount>;

	afterEach(() => {
		if (instancia) unmount(instancia);
		document.body.innerHTML = '';
	});

	it('sale del relleno lateral, con pared, trapecio y canto, sin líneas de borde', () => {
		instancia = mount(Tarima, {
			target: document.body,
			props: { children: createRawSnippet(() => ({ render: () => '<span>Contenido</span>' })) },
		});
		flushSync();

		const tarima = document.body.firstElementChild as HTMLElement;
		expect(tarima.textContent).toContain('Contenido');
		for (const clase of ['-mx-4', 'px-4', 'mb-4']) {
			expect(tarima.classList.contains(clase), `falta ${clase}`).toBe(true);
		}
		expect(tarima.className).not.toMatch(/rounded|border-y-2/);
		expect(tarima.querySelector('.pared')?.classList.contains('bg-tarima')).toBe(true);
		expect(tarima.querySelector('.plataforma')?.getAttribute('aria-hidden')).toBe('true');
		expect(tarima.querySelector('.cara polygon')?.getAttribute('points')).toBe('34,0 378,0 402,36 10,36');
		expect(tarima.querySelector('.canto')).not.toBeNull();
		expect(tarima.getAttribute('style')).toContain('--figura-fondo: var(--color-tarima)');
		expect(tarima.getAttribute('style')).toContain('--figura-apoyo: var(--color-surface-alt)');
		expect(tarima.getAttribute('style')).toContain('--pista-anillo: var(--color-tarima-piso)');
	});

	it('el pie va debajo del canto, fuera de la escena', () => {
		instancia = mount(Tarima, {
			target: document.body,
			props: {
				children: createRawSnippet(() => ({ render: () => '<span>Contenido</span>' })),
				pie: createRawSnippet(() => ({ render: () => '<span>Al pie</span>' })),
			},
		});
		flushSync();

		const tarima = document.body.firstElementChild as HTMLElement;
		const cuerpo = tarima.querySelector('.cuerpo') as HTMLElement;
		const pie = tarima.querySelector('.pie') as HTMLElement;
		expect(cuerpo.textContent).toContain('Contenido');
		expect(cuerpo.textContent).not.toContain('Al pie');
		expect(pie.textContent).toContain('Al pie');
		expect(tarima.lastElementChild).toBe(pie);
	});

	it('con piso false queda la franja de hoy, sin trapecio ni canto', () => {
		instancia = mount(Tarima, {
			target: document.body,
			props: {
				piso: false,
				children: createRawSnippet(() => ({ render: () => '<span>Contenido</span>' })),
			},
		});
		flushSync();

		const tarima = document.body.firstElementChild as HTMLElement;
		for (const clase of ['bg-tarima', '-mx-4', 'px-4', 'py-5', 'mb-4', 'border-y-2', 'border-borde-bloque']) {
			expect(tarima.classList.contains(clase), `falta ${clase}`).toBe(true);
		}
		expect(tarima.querySelector('.pared')).toBeNull();
		expect(tarima.querySelector('.plataforma')).toBeNull();
	});

	it('activa cambia los tres colores de la tarima, y sin pedirlo queda la de siempre', () => {
		const children = createRawSnippet(() => ({ render: () => '<span>Contenido</span>' }));
		for (const activa of [true, false]) {
			instancia = mount(Tarima, { target: document.body, props: { children, activa } });
			flushSync();
			expect(document.querySelector('.tarima')?.classList.contains('activa')).toBe(activa);
			if (activa) unmount(instancia);
		}
		const regla = readFileSync('src/lib/components/Tarima.svelte', 'utf-8').match(/\.activa\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		for (const parte of ['', '-piso', '-canto']) {
			expect(regla).toContain(`--color-tarima${parte}: var(--color-tarima-activa${parte})`);
		}
	});

	it('no dice nada ni crea paradas para el lector', () => {
		instancia = mount(Tarima, {
			target: document.body,
			props: { children: createRawSnippet(() => ({ render: () => '<span>Contenido</span>' })) },
		});
		flushSync();

		const tarima = document.body.firstElementChild as HTMLElement;
		expect(tarima.getAttribute('aria-live')).toBeNull();
		expect(tarima.getAttribute('role')).toBeNull();
		expect(tarima.getAttribute('tabindex')).toBeNull();
		expect(tarima.querySelector('a, button, input, select, textarea, [tabindex]')).toBeNull();
		expect(tarima.querySelectorAll('[aria-hidden="true"]')).toHaveLength(2);
	});

	it('la pared y la plataforma quedan detrás de la escena, sin tapar a Kin', () => {
		const css = readFileSync('src/lib/components/Tarima.svelte', 'utf-8');
		const cuerpo = css.match(/\.cuerpo\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		const pared = css.match(/\.pared\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		const plataforma = css.match(/\.plataforma\s*\{([\s\S]*?)\}/)?.[1] ?? '';

		expect(cuerpo).toMatch(/isolation:\s*isolate/);
		expect(pared).toMatch(/z-index:\s*-2/);
		expect(plataforma).toMatch(/z-index:\s*-1/);
		expect(css).not.toMatch(/\.cuerpo\s*>\s*\S+\s*\{[^}]*z-index/);
	});

	it('la pista del reloj toma el color de la tarima', () => {
		const fuente = readFileSync('src/lib/components/AnilloTiempo.svelte', 'utf-8');
		expect(fuente).toMatch(/stroke="var\(--pista-anillo, var\(--color-border\)\)"/);
	});
});

describe('la tarima al cerrar la sesión', () => {
	let instancia: ReturnType<typeof mount>;

	afterEach(() => {
		if (instancia) unmount(instancia);
		document.body.innerHTML = '';
	});

	it('con la sesión hecha, el título va primero y la tarima lleva el pavimento, no la guía', () => {
		instancia = montarCierre(sesionBase({ cancelada_por_dolor: false }));
		flushSync();

		expect(document.body.firstElementChild?.tagName).toBe('H1');
		const tarima = document.querySelector('.bg-tarima');
		expect(tarima).not.toBeNull();
		expect(tarima?.children).toHaveLength(1);
		expect(tarima?.querySelector('svg')).toBeNull();
		expect(tarima?.querySelector('[data-estado]')).toBeNull();
		const pavimento = tarima?.firstElementChild as HTMLElement;
		expect(pavimento.getAttribute('aria-hidden')).toBe('true');
		expect(pavimento.querySelectorAll('[data-baldosa]')).toHaveLength(2);
	});

	it('interrumpida por dolor, no hay tarima ni pavimento', () => {
		instancia = montarCierre(sesionBase({ cancelada_por_dolor: true }));
		flushSync();

		expect(document.querySelector('.bg-tarima')).toBeNull();
		expect(document.querySelector('[data-baldosa]')).toBeNull();
	});
});
