// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import MarcasSemana from './MarcasSemana.svelte';

describe('MarcasSemana', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		document.body.innerHTML = '';
	});

	function barras(): HTMLElement[] {
		return [...document.body.querySelectorAll<HTMLElement>('div[aria-hidden="true"] > span')];
	}

	it('con 1 de 3 dibuja tres barras anchas, una llena y ninguna tilde', () => {
		instancia = mount(MarcasSemana, { target: document.body, props: { hechas: 1, meta: 3 } });
		flushSync();

		const marcas = barras();
		expect(marcas).toHaveLength(3);
		expect(marcas.map((m) => m.className.includes('bg-logro'))).toEqual([true, false, false]);
		expect(marcas[0]!.className).toContain('border-logro-borde');
		expect(marcas[0]!.className).toContain('flex-1');
		expect(marcas[0]!.className).toContain('rounded-full');
		expect(marcas[0]!.className).not.toContain('rounded-lg');
		expect(marcas[1]!.className).not.toContain('bg-logro');
		expect(marcas[1]!.className).toContain('border-border-strong');
		expect(document.body.querySelector('svg')).toBeNull();
	});

	it('con más días hechos que los del plan llena todas y no dibuja ninguna de más', () => {
		instancia = mount(MarcasSemana, { target: document.body, props: { hechas: 3, meta: 2 } });
		flushSync();

		const marcas = barras();
		expect(marcas).toHaveLength(2);
		expect(marcas.every((m) => m.className.includes('bg-logro'))).toBe(true);
		expect(document.body.querySelector('svg')).toBeNull();
	});

	it('el conjunto es decorativo y el lector no lo recorre', () => {
		instancia = mount(MarcasSemana, { target: document.body, props: { hechas: 1, meta: 2 } });
		flushSync();

		expect(document.body.querySelector('[aria-hidden="true"]')?.contains(barras()[0]!)).toBe(true);
	});
});
