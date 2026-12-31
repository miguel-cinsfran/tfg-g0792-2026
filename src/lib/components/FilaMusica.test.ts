// @vitest-environment jsdom
//
// La fila de musica es la misma en Configuracion y en la sesion: un
// interruptor con su nombre, aviso y preferencia persistida.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import FilaMusica from './FilaMusica.svelte';
import { M } from '$lib/mensajes/ui';

const avisarMock = vi.hoisted(() => vi.fn());

vi.mock('$lib/a11y/avisar.svelte', () => ({
	avisar: (...args: unknown[]) => avisarMock(...args)
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: () => {}
}));

vi.mock('$app/paths', () => ({
	base: ''
}));

function fila(): HTMLButtonElement {
	const boton = document.body.querySelector('button.fila-configuracion');
	expect(boton, 'existe la fila de musica').not.toBeNull();
	return boton as HTMLButtonElement;
}

describe('FilaMusica', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		avisarMock.mockReset();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
	});

	it('el estado del interruptor cambia al tocar y el foco queda en la fila', () => {
		instancia = mount(FilaMusica, { target: document.body });
		flushSync();

		expect(fila().getAttribute('role')).toBe('switch');
		expect(fila().getAttribute('aria-checked')).toBe('true');
		expect(fila().textContent).toContain(M.configuracion.audio.musica);
		expect(fila().hasAttribute('aria-label')).toBe(false);
		fila().focus();
		fila().click();
		flushSync();

		expect(fila().getAttribute('aria-checked')).toBe('false');
		expect(document.activeElement).toBe(fila());
	});

	it('avisa el estado nuevo y guarda la preferencia', () => {
		instancia = mount(FilaMusica, { target: document.body });
		flushSync();

		fila().click();
		flushSync();

		expect(avisarMock).toHaveBeenCalledWith(M.configuracion.audio.estadoMusica.desactivado, 'exito');
		expect(localStorage.getItem('musica-activada')).toBe('0');

		fila().click();
		flushSync();

		expect(avisarMock).toHaveBeenCalledWith(M.configuracion.audio.estadoMusica.activado, 'exito');
		expect(localStorage.getItem('musica-activada')).toBe('1');
	});
});
