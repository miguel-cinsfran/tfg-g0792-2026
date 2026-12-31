// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import AvanceSesion from './AvanceSesion.svelte';
import type { EstadoSerie } from '$lib/sesion/recorrido';

describe('AvanceSesion', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
	});

	it('dibuja una barra por ejercicio con una parte por serie', () => {
		const grupos: EstadoSerie[][] = [
			['hecha', 'hecha'],
			['actual', 'falta', 'falta'],
			['falta'],
		];
		instancia = mount(AvanceSesion, { target: document.body, props: { grupos } });
		flushSync();

		const barras = Array.from(document.body.querySelectorAll('.ejercicio'));
		expect(barras).toHaveLength(3);
		expect(barras.map((barra) => barra.children.length)).toEqual([2, 3, 1]);
		expect(barras.map((barra) => barra.querySelectorAll('[data-estado="actual"]').length))
			.toEqual([0, 1, 0]);
		expect(document.body.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
	});

	it('marca la barra actual más alta y con el color de acento solo en la segunda', () => {
		const grupos: EstadoSerie[][] = [
			['hecha', 'hecha'],
			['actual', 'falta', 'falta'],
			['falta'],
		];
		instancia = mount(AvanceSesion, { target: document.body, props: { grupos } });
		flushSync();

		const barras = Array.from(document.body.querySelectorAll('.ejercicio'));
		expect(barras[1]?.className).toContain('border-acento');
		expect(barras[1]?.className).toContain('h-5');
		expect(barras[0]?.className).not.toContain('border-acento');
		expect(barras[2]?.className).not.toContain('border-acento');
	});

	it('sin series pendientes todas las barras quedan completas y ninguna actual', () => {
		const grupos: EstadoSerie[][] = [['hecha'], ['hecha', 'hecha']];
		instancia = mount(AvanceSesion, { target: document.body, props: { grupos } });
		flushSync();

		const barras = Array.from(document.body.querySelectorAll('.ejercicio'));
		expect(barras).toHaveLength(2);
		expect(document.body.querySelectorAll('[data-estado="actual"]')).toHaveLength(0);
		expect(barras[0]?.className).toContain('border-logro-borde');
	});
});
