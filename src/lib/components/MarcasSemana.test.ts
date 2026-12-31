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

	function marcas(): HTMLElement[] {
		return [...document.body.querySelectorAll<HTMLElement>('span.rounded-lg')];
	}

	it('con 1 de 2 dibuja dos lugares, uno lleno con tilde y otro sin relleno', () => {
		instancia = mount(MarcasSemana, { target: document.body, props: { hechas: 1, meta: 2 } });
		flushSync();

		const circulos = marcas();
		expect(circulos).toHaveLength(2);
		expect(circulos[0]!.className).toContain('bg-logro');
		expect(circulos[0]!.className).toContain('border-logro-borde');
		expect(circulos[0]!.querySelectorAll('svg path')).toHaveLength(1);
		expect(circulos[1]!.className).not.toContain('bg-logro');
		expect(circulos[1]!.className).toContain('border-border-strong');
		expect(circulos[1]!.querySelector('svg')).toBeNull();
	});

	it('con más días hechos que los del plan llena todos y no dibuja ninguno de más', () => {
		instancia = mount(MarcasSemana, { target: document.body, props: { hechas: 3, meta: 2 } });
		flushSync();

		const circulos = marcas();
		expect(circulos).toHaveLength(2);
		expect(circulos.every((c) => c.className.includes('bg-logro'))).toBe(true);
		expect(circulos.every((c) => c.querySelector('svg path') !== null)).toBe(true);
	});

	it('el conjunto es decorativo y el lector no lo recorre', () => {
		instancia = mount(MarcasSemana, { target: document.body, props: { hechas: 1, meta: 2 } });
		flushSync();

		expect(document.body.querySelector('[aria-hidden="true"]')?.contains(marcas()[0]!)).toBe(true);
	});
});
