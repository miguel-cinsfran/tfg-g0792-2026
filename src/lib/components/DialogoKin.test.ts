// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { mount, unmount, flushSync, tick } from 'svelte';
import DialogoKin from './DialogoKin.svelte';
import { idDeGesto } from '$lib/figuras/gestos-kin';

const fuente = readFileSync('src/lib/components/DialogoKin.svelte', 'utf-8');

vi.mock('$lib/sonido/reproducir', () => ({ sonar: vi.fn() }));

type Pagina = { texto: string; gesto?: string };

const PAGINAS: Pagina[] = [
	{ texto: 'Primera página de Kin', gesto: idDeGesto('pie', 'saludar') },
	{ texto: 'Segunda página de Kin' },
];

describe('DialogoKin', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	function montar(
		paginas: Pagina[] = PAGINAS,
		textoFinal = 'Terminar',
		alTerminar = vi.fn(),
	): void {
		instancia = mount(DialogoKin, {
			target: document.body,
			props: { paginas, postura: 'pie', textoFinal, alTerminar },
		});
		flushSync();
	}

	function boton(texto: string): HTMLButtonElement | undefined {
		return [...document.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === texto,
		);
	}

	function globo(): HTMLElement {
		return document.querySelector('[data-globo]') as HTMLElement;
	}

	async function tocar(texto: string): Promise<void> {
		boton(texto)!.click();
		await tick();
		await tick();
	}

	function nombreKin(): string | null {
		return document.querySelector('[data-figura]')?.getAttribute('aria-label') ?? null;
	}

	function tarima(): HTMLElement {
		return document.querySelector('[style*="--figura-fondo"]') as HTMLElement;
	}

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
	});

	it('la primera página no tiene Anterior, muestra el indicador y hace saludar a Kin', () => {
		montar();
		expect(boton('Anterior')).toBeUndefined();
		expect(boton('Siguiente')).toBeDefined();
		expect(globo().textContent).toContain('Primera página de Kin');
		expect(nombreKin()).toBe('Kin saluda con una sonrisa');

		const indicador = document.querySelector('[data-indicador]');
		expect(indicador?.getAttribute('aria-hidden')).toBe('true');
		expect(indicador?.textContent).toContain('1');
		expect(indicador?.textContent).toContain('2');
	});

	it('el globo está en la tarima, arriba de Kin en la vista, con cola hacia abajo y el orden del DOM intacto', () => {
		const escenaCss = fuente.match(/\.escena\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		expect(escenaCss).toMatch(/flex-direction:\s*column/);
		expect(fuente).toMatch(/\.escena > :global\(\.globo\)\s*\{[^}]*order:\s*-1/);
		montar();
		const burbuja = document.querySelector('.globo')!;
		const escena = tarima().querySelector('.escena')!;

		expect(tarima().contains(burbuja)).toBe(true);
		expect(escena.querySelector('[data-figura]')).not.toBeNull();
		expect(escena.firstElementChild?.classList.contains('kin')).toBe(true);
		expect(escena.lastElementChild).toBe(burbuja);
		expect(burbuja.classList.contains('abajo')).toBe(true);
		expect(burbuja.querySelector('.cola')?.getAttribute('aria-hidden')).toBe('true');
		expect(globo().tagName).toBe('P');
		expect(document.querySelector('h2')).toBeNull();
	});

	it('todas las páginas comparten celda y solo la activa se lee y recibe el foco', async () => {
		montar();
		const textos = [...document.querySelectorAll('.celda .texto')];

		expect(textos).toHaveLength(PAGINAS.length);
		expect(document.querySelectorAll('[data-globo]')).toHaveLength(1);
		expect(textos[0].classList.contains('activa')).toBe(true);
		expect(textos[0].getAttribute('tabindex')).toBe('-1');
		expect(textos[0].getAttribute('aria-hidden')).toBe('false');
		expect(textos[1].classList.contains('activa')).toBe(false);
		expect(textos[1].getAttribute('tabindex')).toBe('-1');
		expect(textos[1].getAttribute('aria-hidden')).toBe('true');

		await tocar('Siguiente');
		const actualizados = [...document.querySelectorAll('.celda .texto')];
		expect(actualizados[0].getAttribute('aria-hidden')).toBe('true');
		expect(actualizados[1].getAttribute('aria-hidden')).toBe('false');
		expect(document.activeElement).toBe(globo());
		expect(globo().tagName).toBe('P');
	});

	it('Siguiente muestra la página nueva, mueve el foco a su texto y reinicia el gesto', async () => {
		montar();
		await tocar('Siguiente');

		expect(globo().textContent).toContain('Segunda página de Kin');
		expect(document.activeElement).toBe(globo());
		expect(nombreKin()).toBe('Kin, de pie');
		expect(boton('Anterior')).toBeDefined();
	});

	it('Anterior vuelve a la página anterior y también enfoca su texto', async () => {
		montar();
		await tocar('Siguiente');
		await tocar('Anterior');

		expect(globo().textContent).toContain('Primera página de Kin');
		expect(document.activeElement).toBe(globo());
		expect(nombreKin()).toBe('Kin saluda con una sonrisa');
	});

	it('en la última página el botón final reemplaza a Siguiente y llama a alTerminar', async () => {
		const alTerminar = vi.fn();
		montar(PAGINAS, 'Empezar', alTerminar);
		await tocar('Siguiente');

		expect(boton('Siguiente')).toBeUndefined();
		const final = boton('Empezar');
		expect(final).toBeDefined();
		final!.click();
		expect(alTerminar).toHaveBeenCalledOnce();
	});

	it('la celda del globo tiene una sola columna que no se ensancha con la palabra más larga', () => {
		const celda = fuente.match(/\.celda\s*\{([\s\S]*?)\}/)?.[1] ?? '';

		expect(celda).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)/);
		montar();
		expect(globo().className).toContain('break-words');
	});

	it('Kin mide hasta 30vh y baja con la letra sin dividir longitudes en calc', () => {
		const regla = fuente.match(/\.kin :global\(svg\)\s*\{([\s\S]*?)\}/)?.[1] ?? '';

		expect(regla).toMatch(/height:\s*clamp\(120px,\s*calc\(45vh - 8\.6rem\),\s*30vh\)/);
		expect(regla).not.toMatch(/\d+(?:rem|px|em|vh)\s*\/\s*\d+(?:rem|px|em|vh)/);
		expect(regla).not.toMatch(/max-height/);
	});

	it('los botones bajan de línea cuando con letra grande no caben juntos', () => {
		const botones = fuente.match(/\.botones\s*\{([\s\S]*?)\}/)?.[1] ?? '';

		expect(botones).toMatch(/flex-wrap:\s*wrap/);
		montar();
		expect(boton('Anterior')).toBeUndefined();
		expect(boton('Siguiente')).toBeDefined();
	});
});
