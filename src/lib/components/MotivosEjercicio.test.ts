// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import MotivosEjercicio from './MotivosEjercicio.svelte';

describe('MotivosEjercicio', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function frases(): string[] {
		return Array.from(document.querySelectorAll('li')).map((li) => li.textContent?.trim() ?? '');
	}

	it('muestra el título y las frases de los motivos en el orden que llegan', () => {
		instancia = mount(MotivosEjercicio, {
			target: document.body,
			props: { motivos: ['R-SEL-01', 'R-CAN-03'] },
		});
		flushSync();

		expect(document.querySelector('h3')?.textContent).toBe('Por qué este ejercicio');
		expect(frases()).toEqual([
			'No estuvo en tus últimas 2 sesiones.',
			'La cantidad se calcula a partir de la que hacías en este ejercicio.',
		]);
	});

	it('un motivo sin frase no deja un elemento vacío', () => {
		instancia = mount(MotivosEjercicio, {
			target: document.body,
			props: { motivos: ['R-CAN-01', 'R-CAN-02'] },
		});
		flushSync();

		expect(frases()).toEqual(['La cantidad se calcula a partir de la inicial de este ejercicio.']);
		expect(document.querySelector('ul')?.children.length).toBe(1);
	});

	it('sin motivos no muestra ni el título ni la lista', () => {
		instancia = mount(MotivosEjercicio, {
			target: document.body,
			props: { motivos: [] },
		});
		flushSync();

		expect(document.querySelector('h3')).toBeNull();
		expect(document.querySelector('ul')).toBeNull();
	});
});
