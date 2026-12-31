// @vitest-environment jsdom
//
// La bienvenida pone el título arriba y deja que Kin hable en dos páginas.
// El recorrido del lector sigue con Kin, el texto del globo y los botones.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync, tick } from 'svelte';
import { M } from '$lib/mensajes/ui';
import PaginaBienvenida from './+page.svelte';

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

const estadoMock = vi.hoisted(() => ({
	actualizarMock: vi.fn(),
	gotoMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	sonarMock: vi.fn()
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args)
}));

vi.mock('$lib/onboarding/estado', () => ({
	actualizar: (...args: unknown[]) => estadoMock.actualizarMock(...args),
	pasoPendiente: () => '/onboarding/disclaimer',
	puedeVisitar: () => true
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args),
	anunciarAssertive: (...args: unknown[]) => estadoMock.anunciarAssertiveMock(...args)
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args)
}));

const TITULO = '¡Hola! Soy Kin';
const PAGINA_1 =
	'¡Te doy la bienvenida a Kinalan! Aquí armo tus entrenamientos con el peso del cuerpo, sin pesas ni máquinas, y te guío con sonidos y voz en cada serie. Kinalan está pensada para usarse con un lector de pantalla, ¡pero también puedes usarla si no tienes problemas de visión!';
const PAGINA_2 =
	'Antes de entrenar, necesito conocerte un poco: unas preguntas sobre ti, tu objetivo y tu tiempo, y cuatro pruebas cortas para medir tu nivel. Son unos diez minutos. ¿Empezamos?';

function antes(a: Element, b: Element): boolean {
	return Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
}

function boton(texto: string): HTMLButtonElement | undefined {
	return [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto);
}

async function tocar(texto: string): Promise<void> {
	boton(texto)!.click();
	await tick();
	await tick();
}

describe('Pagina de bienvenida', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		for (const mock of [
			estadoMock.actualizarMock,
			estadoMock.gotoMock,
			estadoMock.anunciarPoliteMock,
			estadoMock.anunciarAssertiveMock,
			estadoMock.sonarMock
		]) {
			mock.mockClear();
		}
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.useRealTimers();
	});

	it('muestra el título, Kin saludando y la primera página en ese orden', () => {
		instancia = mount(PaginaBienvenida, { target: document.body });
		flushSync();

		expect(M.onboarding.bienvenida.titulo).toBe(TITULO);
		expect(M.kin.dialogo.bienvenida.pagina1).toBe(PAGINA_1);
		expect(M.kin.dialogo.bienvenida.pagina2).toBe(PAGINA_2);
		expect(M.onboarding.bienvenida.botonEmpezar).toBe('Empezar');

		const titulo = document.body.querySelector('h1')!;
		expect(titulo.textContent?.trim()).toBe(TITULO);
		expect(document.activeElement).toBe(titulo);

		const kin = document.body.querySelector('[data-figura]')!;
		expect(kin.getAttribute('aria-label')).toBe('Kin saluda');
		const globo = document.body.querySelector('[data-globo]')!;
		expect(globo.textContent).toContain(PAGINA_1);
		expect(antes(titulo, kin)).toBe(true);
		expect(antes(kin, globo)).toBe(true);

		expect(boton('Anterior')).toBeUndefined();
		expect(boton('Siguiente')).toBeDefined();
		expect(estadoMock.anunciarPoliteMock).not.toHaveBeenCalled();
		expect(estadoMock.anunciarAssertiveMock).not.toHaveBeenCalled();
	});

	it('Siguiente muestra la segunda página y mueve el foco a su texto', async () => {
		instancia = mount(PaginaBienvenida, { target: document.body });
		flushSync();
		await tocar('Siguiente');

		const globo = document.body.querySelector('[data-globo]')!;
		expect(globo.textContent).toContain(PAGINA_2);
		expect(document.activeElement).toBe(globo);
		expect(boton('Empezar')).toBeDefined();
		expect(boton('Siguiente')).toBeUndefined();
	});

	it('Kin se ríe a los 1400 ms de entrar y no al volver de la segunda página', async () => {
		vi.useFakeTimers();
		instancia = mount(PaginaBienvenida, { target: document.body });
		flushSync();
		await vi.advanceTimersByTimeAsync(1399);
		flushSync();
		expect(estadoMock.sonarMock).not.toHaveBeenCalledWith('kin-feliz');
		await vi.advanceTimersByTimeAsync(1);
		flushSync();
		const risas = () => estadoMock.sonarMock.mock.calls.filter((c) => c[0] === 'kin-feliz');
		expect(risas()).toHaveLength(1);
		await tocar('Siguiente');
		await tocar('Anterior');
		await vi.advanceTimersByTimeAsync(3000);
		flushSync();
		expect(risas()).toHaveLength(1);
	});

	it('Empezar marca la bienvenida como vista y lleva al aviso', async () => {
		instancia = mount(PaginaBienvenida, { target: document.body });
		flushSync();
		await tocar('Siguiente');
		boton('Empezar')!.click();
		flushSync();

		expect(estadoMock.actualizarMock).toHaveBeenCalledWith({ bienvenida_vista: true });
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/onboarding/disclaimer');
	});
});
