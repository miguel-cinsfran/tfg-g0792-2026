// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync, createRawSnippet } from 'svelte';
import { anunciarPolite } from '$lib/a11y/live-region';
import { CALI_DE_PIE_ID } from '$lib/figuras/poses-cali';
import KinConGlobo from './KinConGlobo.svelte';

vi.mock('$lib/a11y/live-region', () => ({ anunciarPolite: vi.fn() }));

const anunciarPoliteMock = vi.mocked(anunciarPolite);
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

describe('KinConGlobo', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	function montar(props: { id?: string; kin?: ReturnType<typeof createRawSnippet> } = {}): void {
		instancia = mount(KinConGlobo, {
			target: document.body,
			props: { texto: 'Todavía no hay sesiones.', ...props },
		});
		flushSync();
	}

	function rect(element: Element, top: number, bottom: number): void {
		element.getBoundingClientRect = () => ({ top, bottom }) as DOMRect;
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		medir = null;
		anunciarPoliteMock.mockClear();
		localStorage.clear();
		vi.useFakeTimers();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		vi.useRealTimers();
	});

	it('sin snippet pone a Kin de pie como imagen con su nombre, sin botón', () => {
		montar();
		const figura = document.querySelector('[data-figura]')!;
		expect(figura.getAttribute('data-figura')).toBe(CALI_DE_PIE_ID);
		expect(figura.getAttribute('role')).toBe('img');
		expect(figura.getAttribute('aria-label')).toBe('Kin, de pie');
		expect(document.querySelector('button')).toBeNull();
		expect(document.querySelector('.globo')?.textContent).toContain('Todavía no hay sesiones.');
	});

	it('con snippet pone lo recibido en lugar de Kin', () => {
		const kin = createRawSnippet(() => ({
			render: () => '<button type="button">Kin</button>',
		}));
		montar({ kin });
		expect(document.querySelector('button')?.textContent).toBe('Kin');
		expect(document.querySelector('[data-figura]')).toBeNull();
	});

	it('el id opcional nombra el párrafo del globo', () => {
		montar({ id: 'consejos-descripcion' });
		expect(document.querySelector('#consejos-descripcion')?.textContent).toBe(
			'Todavía no hay sesiones.',
		);
		expect(document.querySelector('#consejos-descripcion')?.tagName).toBe('P');
	});

	it('la punta pasa de izquierda a arriba cuando el globo baja de línea', () => {
		montar();
		const figura = document.querySelector('.figura')!;
		const burbuja = document.querySelector('.burbuja')!;
		const globo = document.querySelector('.globo')!;

		rect(figura, 0, 50);
		rect(burbuja, 10, 80);
		medir!([] as ResizeObserverEntry[], {} as ResizeObserver);
		flushSync();
		expect(globo.className).not.toContain('arriba');

		rect(burbuja, 60, 130);
		medir!([] as ResizeObserverEntry[], {} as ResizeObserver);
		flushSync();
		expect(globo.className).toContain('arriba');
	});

	it('los gestos de Kin no se anuncian', async () => {
		montar();
		await vi.advanceTimersByTimeAsync(9000);
		flushSync();
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
	});
});
