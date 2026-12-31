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

	it('sale del relleno lateral, sin esquinas, con borde solo en alto contraste', () => {
		instancia = mount(Tarima, {
			target: document.body,
			props: { children: createRawSnippet(() => ({ render: () => '<span>Contenido</span>' })) },
		});
		flushSync();

		const tarima = document.body.firstElementChild as HTMLElement;
		expect(tarima.textContent).toContain('Contenido');
		for (const clase of ['bg-tarima', '-mx-4', 'px-4', 'py-5', 'mb-4', 'border-y-2', 'border-borde-bloque']) {
			expect(tarima.classList.contains(clase), `falta ${clase}`).toBe(true);
		}
		expect(tarima.className).not.toMatch(/rounded/);
		expect(tarima.getAttribute('style')).toContain('--figura-fondo: var(--color-tarima)');
		expect(tarima.getAttribute('style')).toContain('--figura-apoyo: var(--color-surface-alt)');
		expect(tarima.getAttribute('style')).toContain('--pista-anillo: var(--color-surface-alt)');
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
