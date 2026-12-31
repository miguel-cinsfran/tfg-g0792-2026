// @vitest-environment jsdom
// La guía es decorativa: se mira, no se oye. Cada barra y cada cambio se
// reconocen por data-estado.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import Guia from './Guia.svelte';
import type { EstadoSerie } from '$lib/sesion/recorrido';

function montar(grupos: EstadoSerie[][]): ReturnType<typeof mount> {
	const instancia = mount(Guia, { target: document.body, props: { grupos } });
	flushSync();
	return instancia;
}

function piezas(): HTMLElement[] {
	return Array.from(document.querySelectorAll<HTMLElement>('[data-estado]'));
}

describe('Guia', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
	});

	it('un solo grupo no lleva puntos de cambio', () => {
		instancia = montar([['hecha', 'actual', 'falta']]);
		expect(piezas().map((p) => p.dataset.estado)).toEqual(['hecha', 'actual', 'falta']);
		expect(document.querySelectorAll('[data-estado="cambio"]')).toHaveLength(0);
	});

	it('los tres estados llevan borde para que todas las barras midan igual', () => {
		instancia = montar([['hecha', 'actual', 'falta']]);
		for (const barra of piezas()) {
			expect(barra.classList.contains('border-2')).toBe(true);
		}
		expect(piezas()[0]?.classList.contains('border-logro-borde')).toBe(true);
		expect(piezas()[1]?.classList.contains('border-acento')).toBe(true);
		expect(piezas()[2]?.classList.contains('border-border-strong')).toBe(true);
	});

	it('tres grupos llevan dos cambios entre ellos', () => {
		instancia = montar([
			['hecha'],
			['actual', 'falta'],
			['falta', 'falta'],
		]);
		expect(piezas().map((p) => p.dataset.estado)).toEqual([
			'hecha',
			'cambio',
			'actual',
			'falta',
			'cambio',
			'falta',
			'falta',
		]);
	});

	it('el dibujo queda oculto al lector y no aporta texto', () => {
		instancia = montar([['hecha', 'falta'], ['falta']]);
		const dibujo = piezas()[0]?.parentElement;
		expect(dibujo?.getAttribute('aria-hidden')).toBe('true');
		expect(dibujo?.textContent?.trim()).toBe('');
	});

	it('el tamaño de siempre mantiene barras y puntos pequeños', () => {
		instancia = montar([['hecha', 'actual', 'falta'], ['falta']]);
		const barras = piezas().filter((p) => p.dataset.estado !== 'cambio');
		expect(barras).toHaveLength(4);
		expect(barras[0]?.classList.contains('h-3')).toBe(true);
		expect(barras[1]?.classList.contains('h-[1.125rem]')).toBe(true);
		expect(barras[2]?.classList.contains('h-3')).toBe(true);
		expect(barras.every((b) => b.classList.contains('max-w-[2.75rem]'))).toBe(true);
		const puntos = [...document.querySelectorAll('[data-estado="cambio"] span')];
		expect(puntos).toHaveLength(6);
		expect(puntos.every((p) => p.classList.contains('h-1') && p.classList.contains('w-1'))).toBe(true);
		expect(piezas()[0]?.parentElement?.className).toContain('gap-[min(5px,1vw)]');
	});
});
