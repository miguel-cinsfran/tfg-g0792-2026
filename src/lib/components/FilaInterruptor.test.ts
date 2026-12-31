// @vitest-environment jsdom
//
// La fila conmutable deja la preferencia y el aviso a quien la usa: aquí
// solo deciden el nombre, el estado visible y el estado del interruptor.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import FilaInterruptor from './FilaInterruptor.svelte';

describe('FilaInterruptor', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
	});

	it('muestra el nombre y el estado, y llama a onclick al tocar la fila', () => {
		const onclick = vi.fn();
		instancia = mount(FilaInterruptor, {
			target: document.body,
			props: {
				nombre: 'Anuncios de los gestos de Kin',
				etiqueta: 'Anuncios de los gestos de Kin: activados',
				estado: 'Activados',
				activado: true,
				onclick
			}
		});
		flushSync();

		const fila = document.body.querySelector('button.fila-configuracion');
		expect(fila?.getAttribute('aria-label')).toBe('Anuncios de los gestos de Kin: activados');
		const hijos = [...(fila?.children ?? [])].map((h) => h.textContent?.trim());
		expect(hijos[0]).toBe('Anuncios de los gestos de Kin');
		expect(hijos[1]).toBe('Activados');
		expect(fila?.querySelector('[aria-hidden="true"]')?.getAttribute('aria-hidden')).toBe('true');
		expect(fila?.hasAttribute('aria-pressed')).toBe(false);

		(fila as HTMLButtonElement).click();
		expect(onclick).toHaveBeenCalledOnce();
	});

	it('el estado visible cambia con la preferencia que recibe', () => {
		instancia = mount(FilaInterruptor, {
			target: document.body,
			props: {
				nombre: 'Efectos de sonido',
				etiqueta: 'Efectos de sonido: desactivados',
				estado: 'Desactivados',
				activado: false,
				onclick: () => {}
			}
		});
		flushSync();

		const fila = document.body.querySelector('button.fila-configuracion');
		expect(fila?.getAttribute('aria-label')).toBe('Efectos de sonido: desactivados');
		expect(fila?.querySelector('.text-text-secondary')?.textContent?.trim()).toBe('Desactivados');
		const pista = fila?.querySelector('.interruptor-pista');
		expect(pista?.getAttribute('class')).toContain('bg-surface-alt');
	});
});
