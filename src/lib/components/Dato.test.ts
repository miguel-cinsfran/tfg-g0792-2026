// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import Dato from './Dato.svelte';
import Bandera from './iconos/Bandera.svelte';

describe('Dato', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		document.body.innerHTML = '';
	});

	function montar(props: { texto: string; icono?: typeof Bandera }): void {
		instancia = mount(Dato, { target: document.body, props });
		flushSync();
	}

	function textoDelLector(): string | null {
		return document.body.querySelector('p > .sr-only')?.textContent ?? null;
	}

	function textosVisibles(): string[] {
		const visible = document.body.querySelector('p > [aria-hidden="true"]');
		const nodos: string[] = [];
		function visitar(nodo: Node): void {
			if (nodo.nodeType === Node.TEXT_NODE) {
				const parte = (nodo.textContent ?? '').trim();
				if (parte !== '') nodos.push(parte);
			}
			for (const hijo of Array.from(nodo.childNodes)) visitar(hijo);
		}
		if (visible) visitar(visible);
		return nodos;
	}

	it('con número y unidad separa el nombre del valor', () => {
		montar({ texto: 'Mejor racha: 3 semanas', icono: Bandera });

		expect(textoDelLector()).toBe('Mejor racha: 3 semanas');
		expect(textosVisibles()).toEqual(['Mejor racha', '3 semanas']);
		expect(document.body.querySelector('p > [aria-hidden="true"]')?.getAttribute('aria-hidden')).toBe('true');
		expect(document.body.querySelector('p > [aria-hidden="true"] svg')?.getAttribute('aria-hidden')).toBe('true');
	});

	it('con número solo no inventa una unidad', () => {
		montar({ texto: 'Sesiones completadas: 1', icono: Bandera });

		expect(textoDelLector()).toBe('Sesiones completadas: 1');
		expect(textosVisibles()).toEqual(['Sesiones completadas', '1']);
	});

	it('sin número muestra ninguna con mayúscula inicial en el lugar del número', () => {
		montar({ texto: 'Racha actual: ninguna', icono: Bandera });

		expect(textoDelLector()).toBe('Racha actual: ninguna');
		expect(textosVisibles()).toEqual(['Racha actual', 'Ninguna']);
	});

	it('sin dos puntos muestra la frase entera', () => {
		const frase = 'Tu plan no incluye los ejercicios que involucran esas zonas.';
		montar({ texto: frase });

		expect(textoDelLector()).toBe(frase);
		expect(textosVisibles()).toEqual([frase]);
	});

	it('con una segunda pareja de dos puntos la conserva dentro del valor', () => {
		montar({ texto: 'Horario: 12:30', icono: Bandera });

		expect(textoDelLector()).toBe('Horario: 12:30');
		expect(textosVisibles()).toEqual(['Horario', '12:30']);
	});
});
