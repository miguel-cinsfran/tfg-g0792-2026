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

	it('es un interruptor con el nombre solo, el estado en aria-checked y el visible oculto al lector', () => {
		const onclick = vi.fn();
		instancia = mount(FilaInterruptor, {
			target: document.body,
			props: {
				nombre: 'Anuncios de los gestos de Kin',
				estado: 'Activados',
				activado: true,
				onclick
			}
		});
		flushSync();

		const fila = document.body.querySelector('button.fila-configuracion');
		expect(fila?.getAttribute('role')).toBe('switch');
		expect(fila?.getAttribute('aria-checked')).toBe('true');
		expect(fila?.hasAttribute('aria-label')).toBe(false);
		expect(fila?.hasAttribute('aria-pressed')).toBe(false);
		const hijos = [...(fila?.children ?? [])].map((h) => h.textContent?.trim());
		expect(hijos[0]).toBe('Anuncios de los gestos de Kin');
		expect(hijos[1]).toBe('Activados');
		expect(fila?.children[1]?.querySelector('.text-text-secondary')?.getAttribute('aria-hidden')).toBe('true');

		(fila as HTMLButtonElement).click();
		expect(onclick).toHaveBeenCalledOnce();
	});

	it('el estado visible y aria-checked cambian con la preferencia que recibe', () => {
		instancia = mount(FilaInterruptor, {
			target: document.body,
			props: {
				nombre: 'Efectos de sonido',
				estado: 'Desactivados',
				activado: false,
				onclick: () => {}
			}
		});
		flushSync();

		const fila = document.body.querySelector('button.fila-configuracion');
		expect(fila?.getAttribute('role')).toBe('switch');
		expect(fila?.getAttribute('aria-checked')).toBe('false');
		expect(fila?.querySelector('.text-text-secondary')?.textContent?.trim()).toBe('Desactivados');
		const pista = fila?.querySelector('.interruptor-pista');
		expect(pista?.getAttribute('class')).toContain('bg-surface-alt');
	});
});
