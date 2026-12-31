// @vitest-environment jsdom

import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import DemostracionEjercicio from './DemostracionEjercicio.svelte';
import { M } from '$lib/mensajes/ui';

const ID = 'ej-001-push-h-flexion-pared';

vi.mock('$lib/sesion/acompanar', () => ({
	acompanante: { compasVisible: () => null },
}));
vi.mock('$lib/sonido/reproducir', () => ({ sonar: () => {} }));

function respuestaMedia(matches: boolean, consulta: string) {
	return {
		matches,
		media: consulta,
		onchange: null,
		addListener: vi.fn(),
		removeListener: vi.fn(),
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
		dispatchEvent: vi.fn(),
	};
}

describe('DemostracionEjercicio', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.unstubAllGlobals();
	});

	function botonVer(): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll<HTMLButtonElement>('button')).find(
			(b) => b.textContent?.trim() === M.sesion.verMovimiento,
		);
	}

	it('con movimiento el botón vuelve a montar la figura desde el principio', () => {
		vi.stubGlobal('matchMedia', vi.fn((consulta: string) => respuestaMedia(false, consulta)));
		instancia = mount(DemostracionEjercicio, { target: document.body, props: { id: ID } });
		flushSync();

		const primero = document.body.querySelector('svg');
		expect(primero).not.toBeNull();
		expect(botonVer()).toBeDefined();

		botonVer()?.click();
		flushSync();

		const segundo = document.body.querySelector('svg');
		expect(segundo).not.toBeNull();
		expect(segundo).not.toBe(primero);
	});

	it('sin movimiento el botón no aparece y la figura queda quieta', () => {
		localStorage.setItem('animaciones', 'sistema');
		vi.stubGlobal('matchMedia', vi.fn((consulta: string) => respuestaMedia(true, consulta)));
		instancia = mount(DemostracionEjercicio, { target: document.body, props: { id: ID } });
		flushSync();

		expect(botonVer()).toBeUndefined();
		expect(document.body.querySelector('svg')).not.toBeNull();
	});
});
