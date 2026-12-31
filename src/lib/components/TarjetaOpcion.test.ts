// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import axe from 'axe-core';
import TarjetaOpcion from './TarjetaOpcion.svelte';

function nombreAccesible(input: HTMLInputElement): string {
	(axe.utils as unknown as { getFlattenedTree: (raiz: Node) => unknown[] }).getFlattenedTree(
		document.body
	);
	return axe.commons.text.accessibleText(input).trim();
}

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

	it('con descripcion, el nombre accesible es el nombre, un punto y la descripcion', () => {
		instancia = mount(TarjetaOpcion, {
			target: document.body,
			props: {
				tipo: 'radio',
				nombre: 'g',
				valor: 'a',
				etiqueta: 'Fuerza',
				descripcion: 'Pocas repeticiones...',
				elegida: false,
				alCambiar: () => {}
			}
		});
		flushSync();
		const input = document.body.querySelector('input') as HTMLInputElement;
		expect(nombreAccesible(input)).toBe('Fuerza. Pocas repeticiones...');
		expect(nombreAccesible(input).startsWith('Fuerza')).toBe(true);
	});

	it('sin descripcion, el nombre accesible es solo el nombre', () => {
		instancia = mount(TarjetaOpcion, {
			target: document.body,
			props: {
				tipo: 'radio',
				nombre: 'g',
				valor: 'a',
				etiqueta: 'Fuerza',
				elegida: false,
				alCambiar: () => {}
			}
		});
		flushSync();
		const input = document.body.querySelector('input') as HTMLInputElement;
		expect(nombreAccesible(input)).toBe('Fuerza');
	});

	it('con descripcion, el input no usa aria-describedby', () => {
		instancia = mount(TarjetaOpcion, {
			target: document.body,
			props: {
				tipo: 'radio',
				nombre: 'g',
				valor: 'a',
				etiqueta: 'Fuerza',
				descripcion: 'Pocas repeticiones...',
				elegida: false,
				alCambiar: () => {}
			}
		});
		flushSync();
		const input = document.body.querySelector('input') as HTMLInputElement;
		expect(input.hasAttribute('aria-describedby')).toBe(false);
	});

	it('el punto del nombre es solo para el lector y el nombre sigue arriba de la descripcion', () => {
		instancia = mount(TarjetaOpcion, {
			target: document.body,
			props: {
				tipo: 'radio',
				nombre: 'g',
				valor: 'a',
				etiqueta: 'Fuerza',
				descripcion: 'Pocas repeticiones...',
				elegida: false,
				alCambiar: () => {}
			}
		});
		flushSync();
		const ids = (document.body.querySelector('input') as HTMLInputElement)
			.getAttribute('aria-labelledby')
			?.split(' ');
		const nombre = document.getElementById(ids?.[0] as string) as HTMLElement;
		const descripcion = document.getElementById(ids?.[1] as string) as HTMLElement;
		expect(nombre.compareDocumentPosition(descripcion) & Node.DOCUMENT_POSITION_FOLLOWING).toBeGreaterThan(0);
		expect(nombre.querySelector('span.sr-only')?.textContent).toBe('.');
		expect(nombre.textContent).toBe('Fuerza.');
		expect(descripcion.textContent).toBe('Pocas repeticiones...');
		expect(descripcion.querySelector('.sr-only')).toBeNull();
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

	it.each(['radio', 'checkbox'] as const)(
		'con tipo %s el input cubre toda la tarjeta y es invisible',
		(tipo) => {
			instancia = mount(TarjetaOpcion, {
				target: document.body,
				props: {
					tipo,
					nombre: 'g',
					valor: 'a',
					etiqueta: 'Empieza una serie',
					elegida: false,
					alCambiar: () => {}
				}
			});
			flushSync();
			const tarjeta = document.body.querySelector('label') as HTMLLabelElement;
			const input = tarjeta.querySelector('input') as HTMLInputElement;
			expect(tarjeta.classList.contains('relative')).toBe(true);
			expect(input.classList.contains('sr-only')).toBe(false);
			for (const clase of ['absolute', 'inset-0', 'm-0', 'size-full', 'opacity-0', 'cursor-pointer']) {
				expect(input.classList.contains(clase)).toBe(true);
			}
		}
	);

	it.each(['radio', 'checkbox'] as const)(
		'con tipo %s siguen el nombre, el estado, el anillo de foco y el hundido',
		(tipo) => {
			instancia = mount(TarjetaOpcion, {
				target: document.body,
				props: {
					tipo,
					nombre: 'g',
					valor: 'a',
					etiqueta: 'Fuerza',
					descripcion: 'Pocas repeticiones...',
					elegida: true,
					alCambiar: () => {}
				}
			});
			flushSync();
			const tarjeta = document.body.querySelector('label') as HTMLLabelElement;
			const input = tarjeta.querySelector('input') as HTMLInputElement;
			expect(input.type).toBe(tipo);
			expect(input.checked).toBe(true);
			expect(nombreAccesible(input)).toBe('Fuerza. Pocas repeticiones...');
			expect(tarjeta.classList.contains('focus-within:ring-2')).toBe(true);
			expect(tarjeta.classList.contains('hundirse')).toBe(true);
			expect(tarjeta.querySelector('div[aria-hidden="true"]')).not.toBeNull();
		}
	);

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

	it('la descripción de la opción elegida no lleva opacidad', () => {
		instancia = mount(TarjetaOpcion, {
			target: document.body,
			props: {
				tipo: 'radio',
				nombre: 'g',
				valor: 'a',
				etiqueta: 'Empieza una serie',
				descripcion: 'Suena al empezar',
				elegida: true,
				alCambiar: () => {}
			}
		});
		flushSync();
		const input = document.body.querySelector('input') as HTMLInputElement;
		const idDescripcion = input.getAttribute('aria-labelledby')?.split(' ')[1];
		const descripcion = document.getElementById(idDescripcion as string) as HTMLElement;
		expect(descripcion.className).toContain('text-text-secondary');
		expect(descripcion.className).not.toMatch(/text-acento|opacity/);
	});

	it('el relleno lateral en píxeles compensa el borde y el texto no se mueve al elegir', () => {
		const propsBase = {
			tipo: 'radio' as const,
			nombre: 'g',
			valor: 'a',
			etiqueta: 'Empieza una serie',
			alCambiar: () => {}
		};
		instancia = mount(TarjetaOpcion, {
			target: document.body,
			props: { ...propsBase, elegida: false }
		});
		flushSync();
		const sinElegir = document.body.querySelector('label') as HTMLElement;
		expect(sinElegir.className).toMatch(/px-\[\d+px\]/);

		unmount(instancia);
		document.body.innerHTML = '';
		instancia = mount(TarjetaOpcion, {
			target: document.body,
			props: { ...propsBase, elegida: true }
		});
		flushSync();
		const elegida = document.body.querySelector('label') as HTMLElement;
		expect(elegida.className).toMatch(/px-\[\d+px\]/);

		const distanciaAlTexto = (tarjeta: HTMLElement): number =>
			Number(tarjeta.className.match(/px-\[(\d+)px\]/)?.[1]) +
			(tarjeta.className.includes('border-2') ? 2 : 1);
		expect(distanciaAlTexto(sinElegir)).toBe(17);
		expect(distanciaAlTexto(elegida)).toBe(17);
	});

	it('la etiqueta lleva relative para que el input invisible quede dentro de la tarjeta', () => {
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
		const tarjeta = document.body.querySelector('label') as HTMLElement;
		expect(tarjeta.classList.contains('relative')).toBe(true);
	});

	it.each([false, true])('con tipo checkbox la casilla se ve siempre, elegida=%s', (elegida) => {
		instancia = mount(TarjetaOpcion, {
			target: document.body,
			props: {
				tipo: 'checkbox',
				nombre: 'g',
				valor: 'a',
				etiqueta: 'Empieza una serie',
				elegida,
				alCambiar: () => {}
			}
		});
		flushSync();
		const svg = document.body.querySelector('label > svg');
		expect(svg).not.toBeNull();
		expect(svg?.getAttribute('aria-hidden')).toBe('true');
		expect(svg?.getAttribute('width')).toBe('1.65em');
		const rect = svg?.querySelector('rect');
		expect(rect?.getAttribute('fill')).toBe(elegida ? 'var(--color-acento)' : 'none');
		expect(rect?.getAttribute('stroke')).toBe(
			elegida ? 'var(--color-acento)' : 'var(--color-border-strong)'
		);
		const tilde = svg?.querySelector('path');
		if (elegida) expect(tilde?.getAttribute('fill')).toBe('var(--color-surface)');
		else expect(tilde).toBeNull();
	});

	it.each([false, true])('con tipo radio la marca solo se ve al elegir, elegida=%s', (elegida) => {
		instancia = mount(TarjetaOpcion, {
			target: document.body,
			props: {
				tipo: 'radio',
				nombre: 'g',
				valor: 'a',
				etiqueta: 'Empieza una serie',
				elegida,
				alCambiar: () => {}
			}
		});
		flushSync();
		const svg = document.body.querySelector('label > svg');
		if (elegida) expect(svg?.getAttribute('aria-hidden')).toBe('true');
		else expect(svg).toBeNull();
	});

	it('sin idError ni entrada el input no añade atributos de error', () => {
		instancia = mount(TarjetaOpcion, {
			target: document.body,
			props: {
				tipo: 'checkbox',
				nombre: 'aviso',
				valor: 'acepto',
				etiqueta: 'He leído y entiendo el aviso médico.',
				elegida: false,
				alCambiar: () => {}
			}
		});
		flushSync();
		const input = document.body.querySelector('input') as HTMLInputElement;
		expect(input.hasAttribute('aria-invalid')).toBe(false);
		expect(input.hasAttribute('aria-describedby')).toBe(false);
	});

	it('con idError el input queda inválido y descrito por el error', () => {
		instancia = mount(TarjetaOpcion, {
			target: document.body,
			props: {
				tipo: 'checkbox',
				nombre: 'aviso',
				valor: 'acepto',
				etiqueta: 'He leído y entiendo el aviso médico.',
				elegida: false,
				idError: 'error-disclaimer',
				alCambiar: () => {}
			}
		});
		flushSync();
		const input = document.body.querySelector('input') as HTMLInputElement;
		expect(input.getAttribute('aria-invalid')).toBe('true');
		expect(input.getAttribute('aria-describedby')).toBe('error-disclaimer');
		expect(nombreAccesible(input)).toBe('He leído y entiendo el aviso médico.');
	});

	it('entrada enlazada expone el input y permite darle el foco', () => {
		let entrada: HTMLInputElement | undefined;
		instancia = mount(TarjetaOpcion, {
			target: document.body,
			props: {
				tipo: 'checkbox',
				nombre: 'aviso',
				valor: 'acepto',
				etiqueta: 'He leído y entiendo el aviso médico.',
				elegida: false,
				alCambiar: () => {},
				get entrada() { return entrada; },
				set entrada(elemento: HTMLInputElement | undefined) { entrada = elemento; }
			}
		});
		flushSync();
		expect(entrada).toBe(document.body.querySelector('input'));
		entrada?.focus();
		expect(document.activeElement).toBe(entrada);
	});
});
