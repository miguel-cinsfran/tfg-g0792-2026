// @vitest-environment jsdom
//
// Página /config/audio/musica: interruptor, volumen (15 % de fábrica)
// y elección de pista, siempre en ese orden.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaMusica from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { musicaActivada } from '$lib/sonido/musica';

const { gotoMock, anunciarPoliteMock } = vi.hoisted(() => ({
	gotoMock: vi.fn(),
	anunciarPoliteMock: vi.fn()
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => gotoMock(...args)
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
	base: ''
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => anunciarPoliteMock(...args),
	anunciarAssertive: vi.fn()
}));

function descubrir(): { interruptor: HTMLButtonElement; deslizador: HTMLInputElement; grupo: HTMLFieldSetElement } {
	const interruptor = document.body.querySelector('button.fila-configuracion') as HTMLButtonElement;
	const deslizador = document.body.querySelector('input[type="range"]') as HTMLInputElement;
	const grupo = document.body.querySelector('fieldset') as HTMLFieldSetElement;
	expect(interruptor).not.toBeNull();
	expect(deslizador).not.toBeNull();
	expect(grupo).not.toBeNull();
	return { interruptor, deslizador, grupo };
}

describe('página de Música', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		gotoMock.mockClear();
		anunciarPoliteMock.mockClear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('el h1 toma el foco y los controles van en el orden fijo', () => {
		instancia = mount(PaginaMusica, { target: document.body });
		flushSync();

		expect(document.title).toBe(M.configuracion.audio.musica);
		const h1 = document.body.querySelector('h1');
		expect(h1?.textContent?.trim()).toBe(M.configuracion.audio.musica);
		expect(document.activeElement).toBe(h1);
		expect(document.body.querySelectorAll('h2')).toHaveLength(0);

		const { interruptor, deslizador, grupo } = descubrir();
		expect(interruptor.getAttribute('role')).toBe('switch');
		expect(interruptor.getAttribute('aria-checked')).toBe('true');
		expect(interruptor.textContent).toContain(M.configuracion.audio.musica);
		expect(deslizador.getAttribute('aria-label')).toBe(M.configuracion.audio.volumenMusica.grupo);
		expect(deslizador.getAttribute('aria-valuetext')).toBe('15 %');
		expect(grupo.querySelector('legend')?.textContent?.trim()).toBe(M.configuracion.audio.musicaDeFondo);
		expect(interruptor.compareDocumentPosition(deslizador) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(deslizador.compareDocumentPosition(grupo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	it('mover el volumen guarda sin mover el foco', () => {
		instancia = mount(PaginaMusica, { target: document.body });
		flushSync();

		const { deslizador } = descubrir();
		deslizador.focus();
		deslizador.value = '40';
		deslizador.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		deslizador.dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();

		expect(localStorage.getItem('volumen-musica')).toBe('0.4');
		expect(deslizador.getAttribute('aria-valuetext')).toBe('40 %');
		expect(document.activeElement).toBe(deslizador);
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
	});

	it('elegir la pista la guarda y activar o apagar avisa una sola vez', () => {
		instancia = mount(PaginaMusica, { target: document.body });
		flushSync();

		const electronica = document.body.querySelector('input[value="fondo-electronica.ogg"]') as HTMLInputElement;
		electronica.click();
		flushSync();
		expect(localStorage.getItem('pista-fondo')).toBe('fondo-electronica.ogg');

		const { interruptor } = descubrir();
		interruptor.click();
		flushSync();
		expect(musicaActivada()).toBe(false);
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(1);
		expect(anunciarPoliteMock).toHaveBeenCalledWith(M.configuracion.audio.estadoMusica.desactivado);
	});

	it('el botón Atrás vuelve a Sonido y música', () => {
		instancia = mount(PaginaMusica, { target: document.body });
		flushSync();

		const volver = [...document.body.querySelectorAll('button')].find(
			(b) => b.getAttribute('aria-label') === M.componentes.botonVolver.atras
		);
		volver?.click();
		flushSync();
		expect(gotoMock).toHaveBeenCalledWith('/config/audio');
	});
});
