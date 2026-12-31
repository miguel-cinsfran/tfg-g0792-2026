// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync, createRawSnippet } from 'svelte';
import KinConGlobo from './KinConGlobo.svelte';
import GloboKin from './GloboKin.svelte';

vi.mock('$lib/a11y/live-region', () => ({ anunciarPolite: vi.fn() }));

let medir: ResizeObserverCallback | null = null;

class ResizeObserverStub {
	constructor(callback: ResizeObserverCallback) {
		medir = callback;
	}
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

function rect(elemento: Element, top: number, bottom: number): void {
	const height = bottom - top;
	elemento.getBoundingClientRect = () => ({
		top,
		bottom,
		height,
		left: 0,
		right: 0,
		width: 0,
		x: 0,
		y: top,
		toJSON: () => ({}),
	}) as DOMRect;
}

describe('la cola del globo apunta a Kin', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
		medir = null;
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		document.body.innerHTML = '';
	});

	function montarEscena(): void {
		const kin = createRawSnippet(() => ({
			render: () => '<svg><circle class="cab"></circle></svg>',
		}));
		instancia = mount(KinConGlobo, {
			target: document.body,
			props: { texto: 'Hola', kin },
		});
		flushSync();
	}

	function medirCon(globoTop: number, globoBottom: number, cabezaTop: number, cabezaBottom: number, figuraTop = 100): void {
		rect(document.querySelector('.figura')!, figuraTop, figuraTop + 100);
		rect(document.querySelector('.burbuja')!, globoTop, globoBottom);
		rect(document.querySelector('.globo')!, globoTop, globoBottom);
		rect(document.querySelector('circle.cab')!, cabezaTop, cabezaBottom);
		medir!([] as ResizeObserverEntry[], {} as ResizeObserver);
		flushSync();
	}

	function centroDeLaCola(): number {
		const cola = document.querySelector<HTMLElement>('.cola')!;
		return Number.parseFloat(cola.style.top) + 7;
	}

	it('con Kin al lado, la cola queda a la altura del centro de la cabeza', () => {
		montarEscena();
		medirCon(20, 220, 130, 170);
		expect(document.querySelector('.globo')!.className).not.toContain('abajo');
		expect(centroDeLaCola()).toBeCloseTo(130, 5);
	});

	it('nunca deja la cola a menos de 24 píxeles de los bordes del globo', () => {
		montarEscena();
		medirCon(20, 220, 22, 42);
		expect(centroDeLaCola()).toBeCloseTo(24, 5);

		medirCon(20, 220, 358, 398);
		expect(centroDeLaCola()).toBeCloseTo(176, 5);
		expect(220 - 20 - centroDeLaCola()).toBeCloseTo(24, 5);
	});

	it('con el globo apilado debajo de Kin no lleva altura', () => {
		montarEscena();
		medirCon(-80, -10, -60, -20, 0);
		expect(document.querySelector('.globo')!.className).toContain('abajo');
		const cola = document.querySelector<HTMLElement>('.cola')!;
		expect(cola.style.top).toBe('');
	});

	it('con la punta arriba o abajo, la altura no mueve la cola', () => {
		const children = createRawSnippet(() => ({ render: () => 'Hola' }));
		for (const punta of ['arriba', 'abajo'] as const) {
			instancia = mount(GloboKin, { target: document.body, props: { punta, altura: 80, children } });
			flushSync();
			const cola = document.querySelector<HTMLElement>('.cola')!;
			expect(cola.style.top).toBe('');
			unmount(instancia);
			instancia = undefined;
			document.body.innerHTML = '';
		}
	});
});
