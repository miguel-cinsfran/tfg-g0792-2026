// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import TarjetaOpcion from './TarjetaOpcion.svelte';

describe('TarjetaOpcion', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('el nombre accesible del input es la etiqueta con aria-labelledby resuelto', () => {
		instancia = mount(TarjetaOpcion, {
			target: document.body,
			props: {
				tipo: 'radio',
				nombre: 'g',
				valor: 'a',
				etiqueta: 'Empieza una serie',
				elegida: false,
				alCambiar: () => {}
			}
		});
		flushSync();
		const input = document.body.querySelector('input') as HTMLInputElement;
		const idEtiqueta = input.getAttribute('aria-labelledby');
		expect(idEtiqueta).not.toBeNull();
		expect(document.getElementById(idEtiqueta as string)?.textContent).toBe('Empieza una serie');
	});

	it('la descripcion llega por aria-describedby', () => {
		instancia = mount(TarjetaOpcion, {
			target: document.body,
			props: {
				tipo: 'radio',
				nombre: 'g',
				valor: 'a',
				etiqueta: 'Empieza una serie',
				descripcion: 'Suena al empezar',
				elegida: false,
				alCambiar: () => {}
			}
		});
		flushSync();
		const input = document.body.querySelector('input') as HTMLInputElement;
		const idDescripcion = input.getAttribute('aria-describedby');
		expect(idDescripcion).not.toBeNull();
		expect(document.getElementById(idDescripcion as string)?.textContent).toBe('Suena al empezar');
	});

	it('sin descripcion no expone aria-describedby', () => {
		instancia = mount(TarjetaOpcion, {
			target: document.body,
			props: {
				tipo: 'radio',
				nombre: 'g',
				valor: 'a',
				etiqueta: 'Empieza una serie',
				elegida: false,
				alCambiar: () => {}
			}
		});
		flushSync();
		const input = document.body.querySelector('input') as HTMLInputElement;
		expect(input.hasAttribute('aria-describedby')).toBe(false);
	});

	it('el bloque visible tiene aria-hidden true', () => {
		instancia = mount(TarjetaOpcion, {
			target: document.body,
			props: {
				tipo: 'radio',
				nombre: 'g',
				valor: 'a',
				etiqueta: 'Empieza una serie',
				descripcion: 'Suena al empezar',
				elegida: false,
				alCambiar: () => {}
			}
		});
		flushSync();
		const bloque = document.body.querySelector('label > div');
		expect(bloque?.getAttribute('aria-hidden')).toBe('true');
	});

	it('un clic en la tarjeta sigue llamando alCambiar', () => {
		const alCambiar = vi.fn();
		instancia = mount(TarjetaOpcion, {
			target: document.body,
			props: {
				tipo: 'radio',
				nombre: 'g',
				valor: 'a',
				etiqueta: 'Empieza una serie',
				elegida: false,
				alCambiar
			}
		});
		flushSync();
		const tarjeta = document.body.querySelector('label') as HTMLLabelElement;
		tarjeta.click();
		expect(alCambiar).toHaveBeenCalled();
	});
});
