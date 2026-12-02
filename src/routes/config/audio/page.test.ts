// @vitest-environment jsdom
//
// Página /config/audio: el grupo de tema guarda al instante y suena la
// muestra de ese tema; el botón nuevo lleva a elegir qué sonidos suenan.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaAudio from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { temaSonidos } from '$lib/sonido/reproducir';

const { muestraMock, gotoMock } = vi.hoisted(() => ({
	muestraMock: vi.fn(),
	gotoMock: vi.fn()
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => gotoMock(...args)
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
	base: ''
}));

vi.mock('$lib/sonido/reproducir', async (importOriginal) => {
	const mod = await importOriginal<typeof import('$lib/sonido/reproducir')>();
	return {
		...mod,
		sonar: vi.fn(),
		sonarMuestra: (...args: unknown[]) => muestraMock(...args)
	};
});

function instalarRegiones(): void {
	const polite = document.createElement('div');
	polite.id = 'live-polite';
	document.body.append(polite);
}

function radio(valor: string): HTMLInputElement {
	const input = document.querySelector(`input[value="${valor}"]`);
	expect(input, `existe el radio ${valor}`).not.toBeNull();
	return input as HTMLInputElement;
}

describe('página de efectos y música: tema de sonidos', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		instalarRegiones();
		localStorage.clear();
		muestraMock.mockClear();
		gotoMock.mockClear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('efectos viene marcado de fábrica', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		expect(document.body.querySelector('legend')?.textContent).toContain(
			M.configuracion.audio.temaSonidos
		);
		expect(radio('efectos').checked).toBe(true);
	});

	it('elegir tonos lo guarda y suena la muestra de ese tema', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		radio('tonos').click();
		flushSync();

		expect(temaSonidos()).toBe('tonos');
		expect(muestraMock).toHaveBeenCalledWith('serie-completada', 'tonos');
	});

	it('el botón nuevo lleva a elegir qué sonidos suenan', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		const boton = Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === M.configuracion.audio.elegirSonidos
		);
		expect(boton, 'existe el botón de elegir sonidos').toBeDefined();
		boton?.click();
		flushSync();

		expect(gotoMock).toHaveBeenCalledWith('/config/audio/sonidos');
	});
});
