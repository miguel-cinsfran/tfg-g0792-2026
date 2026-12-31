// @vitest-environment jsdom
//
// El deslizador solo mueve el valor: avisa al cambiar y al soltar al que
// decide qué guardar, sin escribir preferencias ni anunciar nada.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import DeslizadorVolumen from './DeslizadorVolumen.svelte';

const textoValor = (valor: number) => `${valor} %`;

describe('DeslizadorVolumen', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
	});

	function mover(control: HTMLInputElement, valor: string, evento: string): void {
		control.value = valor;
		control.dispatchEvent(new Event(evento, { bubbles: true }));
		flushSync();
	}

	it('muestra el rótulo y el valor visibles fuera del árbol accesible', () => {
		instancia = mount(DeslizadorVolumen, {
			target: document.body,
			props: {
				rotulo: 'Volumen de los efectos',
				valor: 40,
				textoValor,
				alMover: () => {},
				alSoltar: () => {}
			}
		});
		flushSync();

		const control = document.body.querySelector('input[type="range"]');
		expect(control?.getAttribute('aria-label')).toBe('Volumen de los efectos');
		expect(control?.getAttribute('aria-valuetext')).toBe('40 %');
		const visibles = [...(control?.previousElementSibling?.querySelectorAll('span') ?? [])];
		expect(visibles.map((s) => s.textContent?.trim())).toEqual(['Volumen de los efectos', '40 %']);
		for (const visible of visibles) expect(visible.getAttribute('aria-hidden')).toBe('true');
	});

	it('llama a alMover con el número en cada input y a alSoltar en change', () => {
		const alMover = vi.fn();
		const alSoltar = vi.fn();
		instancia = mount(DeslizadorVolumen, {
			target: document.body,
			props: {
				rotulo: 'Volumen de la música',
				valor: 20,
				textoValor,
				alMover,
				alSoltar
			}
		});
		flushSync();

		const control = document.body.querySelector('input[type="range"]') as HTMLInputElement;
		mover(control, '75', 'input');
		expect(alMover).toHaveBeenCalledWith(75);
		expect(alSoltar).not.toHaveBeenCalled();

		mover(control, '75', 'change');
		expect(alSoltar).toHaveBeenCalledWith(75);
	});
});
