// @vitest-environment jsdom

import { describe, it, expect, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import CelebracionKin from './CelebracionKin.svelte';
import { M } from '$lib/mensajes/ui';
import { LLEGADA_MS } from '$lib/figuras/celebracion';

const señales = vi.hoisted(() => ({ terminar: vi.fn() }));

vi.mock('$lib/sesion/acompanar', () => ({ acompanante: { compasVisible: () => null } }));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

function montar() {
	return mount(CelebracionKin, {
		target: document.body,
		props: { alTerminar: () => señales.terminar() },
	});
}

function capa(): HTMLElement {
	return document.querySelector<HTMLElement>('[data-celebracion="kin"]')!;
}

function anchoFigura(): number {
	return Number(document.querySelector<SVGElement>('[data-celebracion="kin"] svg[viewBox="0 0 100 100"]')
		?.getAttribute('width')?.replace('px', ''));
}

describe('la capa de la celebración', () => {
	let instancia: ReturnType<typeof mount>;

	afterEach(() => {
		if (instancia) unmount(instancia);
		document.body.innerHTML = '';
		señales.terminar.mockReset();
		vi.useRealTimers();
	});

	it('ocupa la pantalla, queda fuera del lector y no se roba el foco', async () => {
		vi.useFakeTimers();
		const boton = document.createElement('button');
		document.body.append(boton);
		boton.focus();
		instancia = montar();
		flushSync();

		expect(capa().getAttribute('aria-hidden')).toBe('true');
		expect(capa().querySelector('button')?.getAttribute('tabindex')).toBe('-1');
		expect(document.activeElement).toBe(boton);
	});

	it('la figura crece con el reloj y se va al terminar', async () => {
		vi.useFakeTimers();
		instancia = montar();
		flushSync();
		const chico = anchoFigura();

		await vi.advanceTimersByTimeAsync(LLEGADA_MS);
		flushSync();
		const grande = anchoFigura();
		expect(grande).toBeGreaterThan(chico * 2);
		expect(document.querySelector('.sonrisa')).not.toBeNull();

		await vi.advanceTimersByTimeAsync(1000);
		flushSync();
		expect(capa().style.opacity).toBe('0');
		expect(señales.terminar).toHaveBeenCalledTimes(1);
	});

	it('un toque la corta, pero un pointerdown no', () => {
		instancia = montar();
		flushSync();
		const superficie = capa().querySelector('button')!;
		superficie.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
		expect(señales.terminar).not.toHaveBeenCalled();
		superficie.click();
		expect(señales.terminar).toHaveBeenCalledTimes(1);
	});

	it('dibuja los estallidos detrás de la figura y nunca texto', async () => {
		vi.useFakeTimers();
		instancia = montar();
		await vi.advanceTimersByTimeAsync(LLEGADA_MS + 50);
		flushSync();
		const svg = capa().querySelector('svg[data-estallido="celebracion"]')!;
		expect(svg.querySelectorAll('circle[data-capa="borde"]')).toHaveLength(2);
		expect(svg.querySelectorAll('circle[data-capa="relleno"]')).toHaveLength(2);
		expect(svg.querySelectorAll('path[data-capa="borde"]')).toHaveLength(1);
		expect(svg.querySelectorAll('path[data-capa="relleno"]')).toHaveLength(1);
		expect(capa().textContent?.trim()).toBe('');
		expect(M.kin.festeja).toBe('Kin festeja con los brazos en alto');
	});
});
