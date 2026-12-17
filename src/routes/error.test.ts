// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import axe from 'axe-core';

const estadoMock = vi.hoisted(() => ({
	status: 404,
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
}));

vi.mock('$app/state', () => ({
	page: {
		get status() {
			return estadoMock.status;
		},
	},
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args),
}));

import PaginaError from './+error.svelte';

const OPCIONES_AXE: axe.RunOptions = {
	runOnly: {
		type: 'tag',
		values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
	},
	rules: {
		'color-contrast': { enabled: false },
		'target-size': { enabled: false },
	},
};

function describirViolaciones(v: axe.Result[]): string {
	return v
		.map(
			(r) =>
				`${r.id}: ${r.help} -> ${r.nodes.map((n) => n.html).join(' | ')}`,
		)
		.join('\n');
}

let instancia: ReturnType<typeof mount> | null = null;

function montar(status: number) {
	estadoMock.status = status;
	instancia = mount(PaginaError, { target: document.body });
	flushSync();
}

async function auditar(): Promise<axe.Result[]> {
	const { violations } = await axe.run(document.body, OPCIONES_AXE);
	return violations;
}

beforeEach(() => {
	document.body.innerHTML = '';
	estadoMock.gotoMock.mockReset();
	estadoMock.sonarMock.mockReset();
});

afterEach(() => {
	if (instancia) unmount(instancia);
	instancia = null;
	document.body.innerHTML = '';
});

describe('Pantalla de error (+error.svelte)', () => {
	it('una ruta inexistente muestra el título propio y vuelve al inicio', async () => {
		montar(404);

		const h1 = document.body.querySelector('h1');
		expect(h1?.textContent?.trim()).toBe('Esta pantalla no existe');
		await vi.waitFor(() => expect(document.activeElement).toBe(h1));
		expect(estadoMock.sonarMock).toHaveBeenCalledWith('error');

		const boton = document.body.querySelector('button');
		expect(boton?.textContent?.trim()).toBe('Volver al inicio');
		boton?.click();
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/');

		expect(document.body.querySelectorAll('h1').length).toBe(1);
		const violaciones = await auditar();
		expect(violaciones, describirViolaciones(violaciones)).toEqual([]);
	});

	it('otro error de ruta muestra el título y el texto propios', async () => {
		montar(500);

		const h1 = document.body.querySelector('h1');
		expect(h1?.textContent?.trim()).toBe('Se produjo un error');
		expect(document.body.textContent).toContain(
			'Vuelve a Inicio e inténtalo de nuevo.',
		);
		await vi.waitFor(() => expect(document.activeElement).toBe(h1));
		expect(estadoMock.sonarMock).toHaveBeenCalledWith('error');

		const boton = document.body.querySelector('button');
		expect(boton?.textContent?.trim()).toBe('Volver al inicio');
		boton?.click();
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/');

		expect(document.body.querySelectorAll('h1').length).toBe(1);
		const violaciones = await auditar();
		expect(violaciones, describirViolaciones(violaciones)).toEqual([]);
	});
});
