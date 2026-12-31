// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import axe from 'axe-core';
import GrupoSeleccion from './GrupoSeleccion.svelte';

function nombreAccesible(input: HTMLInputElement): string {
	(axe.utils as unknown as { getFlattenedTree: (raiz: Node) => unknown[] }).getFlattenedTree(
		document.body
	);
	return axe.commons.text.accessibleText(input).trim();
}

describe('GrupoSeleccion', () => {
	let instancia: ReturnType<typeof mount>;

	const OPCIONES = [
		{ valor: 'a', etiqueta: 'A', descripcion: 'primera' },
		{ valor: 'b', etiqueta: 'B' }
	];

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('renderiza legend y un radio por opcion', () => {
		instancia = mount(GrupoSeleccion, {
			target: document.body,
			props: { leyenda: 'Elige', nombre: 'g', opciones: OPCIONES, valor: null }
		});
		flushSync();
		expect(document.body.querySelector('legend')?.textContent).toBe('Elige');
		const radios = document.body.querySelectorAll('input[type="radio"]');
		expect(radios).toHaveLength(2);
	});

	it('el radio con descripcion dice primero el nombre y lleva su estado', () => {
		instancia = mount(GrupoSeleccion, {
			target: document.body,
			props: { leyenda: 'Elige', nombre: 'g', opciones: OPCIONES, valor: 'a' }
		});
		flushSync();
		const radios = document.body.querySelectorAll(
			'input[type="radio"]'
		) as NodeListOf<HTMLInputElement>;
		expect(radios[0].type).toBe('radio');
		expect(radios[0].checked).toBe(true);
		expect(nombreAccesible(radios[0])).toBe('A. primera');
		expect(nombreAccesible(radios[1])).toBe('B');
	});

	it('marca checked el radio cuyo valor coincide', () => {
		instancia = mount(GrupoSeleccion, {
			target: document.body,
			props: { leyenda: 'Elige', nombre: 'g', opciones: OPCIONES, valor: 'b' }
		});
		flushSync();
		const radios = document.body.querySelectorAll(
			'input[type="radio"]'
		) as NodeListOf<HTMLInputElement>;
		expect(radios[0].checked).toBe(false);
		expect(radios[1].checked).toBe(true);
	});

	it('los radios llevan nombres distintos y al elegir uno se desmarca el otro', () => {
		instancia = mount(GrupoSeleccion, {
			target: document.body,
			props: { leyenda: 'Elige', nombre: 'g', opciones: OPCIONES, valor: 'a' }
		});
		flushSync();
		const radios = document.body.querySelectorAll(
			'input[type="radio"]'
		) as NodeListOf<HTMLInputElement>;
		expect(radios[0].name).not.toBe(radios[1].name);
		expect(radios[0].checked).toBe(true);
		expect(radios[1].checked).toBe(false);

		radios[1].click();
		flushSync();
		expect(radios[1].checked).toBe(true);
		expect(radios[0].checked).toBe(false);

		radios[0].click();
		flushSync();
		expect(radios[0].checked).toBe(true);
		expect(radios[1].checked).toBe(false);
	});

	it('al cambiar un radio, invoca el setter del bindable con el valor elegido', () => {
		const setter = vi.fn();
		let actual: string | null = null;
		instancia = mount(GrupoSeleccion, {
			target: document.body,
			props: {
				leyenda: 'Elige',
				nombre: 'g',
				opciones: OPCIONES,
				get valor() {
					return actual;
				},
				set valor(v: string | null) {
					actual = v;
					setter(v);
				}
			}
		});
		flushSync();
		const radios = document.body.querySelectorAll(
			'input[type="radio"]'
		) as NodeListOf<HTMLInputElement>;
		radios[1].dispatchEvent(new Event('change', { bubbles: true }));
		expect(setter).toHaveBeenCalledWith('b');
	});

	it('muestra el mensaje de error y asocia aria-describedby cuando hay error', () => {
		instancia = mount(GrupoSeleccion, {
			target: document.body,
			props: {
				leyenda: 'Elige',
				nombre: 'g',
				opciones: OPCIONES,
				valor: null,
				error: 'Falta elegir',
				id: 'grupo-x'
			}
		});
		flushSync();
		const fieldset = document.body.querySelector('fieldset');
		expect(fieldset?.getAttribute('aria-describedby')).toBe('grupo-x-error');
		const mensaje = document.body.querySelector('#grupo-x-error');
		expect(mensaje?.textContent).toBe('Falta elegir');
		expect(mensaje?.hasAttribute('role')).toBe(false);
	});

	it('sin error, no expone aria-describedby', () => {
		instancia = mount(GrupoSeleccion, {
			target: document.body,
			props: { leyenda: 'Elige', nombre: 'g', opciones: OPCIONES, valor: null }
		});
		flushSync();
		const fieldset = document.body.querySelector('fieldset');
		expect(fieldset?.hasAttribute('aria-describedby')).toBe(false);
	});

	it('con descripcionId, el fieldset la referencia aunque no haya error', () => {
		instancia = mount(GrupoSeleccion, {
			target: document.body,
			props: {
				leyenda: 'Elige',
				nombre: 'g',
				opciones: OPCIONES,
				valor: null,
				descripcionId: 'explicacion'
			}
		});
		flushSync();
		const fieldset = document.body.querySelector('fieldset');
		expect(fieldset?.getAttribute('aria-describedby')).toBe('explicacion');
	});

	it('con descripcionId y error, referencia ambas con la explicacion primero', () => {
		instancia = mount(GrupoSeleccion, {
			target: document.body,
			props: {
				leyenda: 'Elige',
				nombre: 'g',
				opciones: OPCIONES,
				valor: null,
				error: 'Falta elegir',
				id: 'grupo-x',
				descripcionId: 'explicacion'
			}
		});
		flushSync();
		const fieldset = document.body.querySelector('fieldset');
		expect(fieldset?.getAttribute('aria-describedby')).toBe('explicacion grupo-x-error');
	});

	it('el mensaje de error usa el tamaño del texto normal', () => {
		instancia = mount(GrupoSeleccion, {
			target: document.body,
			props: {
				leyenda: 'Elige',
				nombre: 'g',
				opciones: OPCIONES,
				valor: null,
				error: 'Falta elegir',
				id: 'grupo-x'
			}
		});
		flushSync();
		const mensaje = document.body.querySelector('#grupo-x-error') as HTMLElement;
		expect(mensaje).not.toBeNull();
		expect(mensaje.className).not.toMatch(/text-sm|text-xs/);
	});

	it('con etiquetadoPor, el fieldset toma el nombre del titulo y no hay legend', () => {
		const titulo = document.createElement('h1');
		titulo.id = 'titulo-pantalla';
		titulo.textContent = 'Objetivo';
		document.body.append(titulo);
		instancia = mount(GrupoSeleccion, {
			target: document.body,
			props: {
				etiquetadoPor: 'titulo-pantalla',
				nombre: 'g',
				opciones: OPCIONES,
				valor: null
			}
		});
		flushSync();
		const fieldset = document.body.querySelector('fieldset');
		expect(fieldset?.getAttribute('aria-labelledby')).toBe('titulo-pantalla');
		expect(document.body.querySelector('legend')).toBeNull();
	});
});
