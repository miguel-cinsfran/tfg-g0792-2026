// @vitest-environment jsdom

import { describe, it, expect, afterEach, vi } from 'vitest';
import { SvelteMap } from 'svelte/reactivity';
import { mount, unmount, flushSync } from 'svelte';
import { FIGURAS, type Punto } from '$lib/figuras/figuras';
import CabezaPersonaje from './CabezaPersonaje.svelte';
import { esqueleto } from '$lib/figuras/esqueleto';
import { personaje } from '$lib/figuras/personaje';
import { guardarAnimaciones } from '$lib/aspecto/movimiento';

const FIGURA = FIGURAS['ej-001-push-h-flexion-pared']!;
const CINTA = 1;

let ahora = 0;
let pedidos = 0;
let marcos = new Map<number, FrameRequestCallback>();
let siguiente = 1;
let instancia: ReturnType<typeof mount> | undefined;

function instalarReloj(): void {
	ahora = 0;
	pedidos = 0;
	marcos = new Map();
	siguiente = 1;
	vi.spyOn(performance, 'now').mockImplementation(() => ahora);
	vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
		pedidos += 1;
		const id = siguiente;
		siguiente += 1;
		marcos.set(id, fn);
		return id;
	});
	vi.stubGlobal('cancelAnimationFrame', (id: number) => {
		marcos.delete(id);
	});
}

function avanzar(ms = 16): void {
	ahora += ms;
	const corriendo = [...marcos.values()];
	marcos.clear();
	for (const fn of corriendo) fn(ahora);
	flushSync();
}

function redondear(p: Punto): Punto {
	return [+p[0].toFixed(1), +p[1].toFixed(1)];
}

function reposo(k: number): { control: Punto; fin: Punto } {
	const c = personaje(esqueleto(FIGURA, k), FIGURA).cintas[CINTA]!;
	return { control: redondear(c.control), fin: redondear(c.fin) };
}

function vertice(path: Element, indice: number): Punto {
	const numeros = (path.getAttribute('d') ?? '').match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
	return [numeros[indice * 2]!, numeros[indice * 2 + 1]!];
}

function puntosCinta(): { control: Punto; fin: Punto } {
	const path = document.querySelectorAll('path.cinta')[CINTA]!;
	return { control: vertice(path, 1), fin: vertice(path, 2) };
}

function distancia(a: Punto, b: Punto): number {
	return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function montar(movimiento: boolean, k = 1): SvelteMap<string, number | boolean> {
	const valores = new SvelteMap<string, number | boolean>([
		['k', k],
		['movimiento', movimiento],
	]);
	instancia = mount(CabezaPersonaje, {
		target: document.body,
		props: {
			get z() { return esqueleto(FIGURA, valores.get('k') as number); },
			f: FIGURA,
			get movimiento() { return valores.get('movimiento') as boolean; },
			nivel: 'grande',
		},
	});
	flushSync();
	return valores;
}

function conAtraso(): SvelteMap<string, number | boolean> {
	const valores = montar(true, 1);
	ahora = 16;
	valores.set('k', 0);
	flushSync();
	return valores;
}

afterEach(() => {
	if (instancia) unmount(instancia);
	instancia = undefined;
	document.body.innerHTML = '';
	localStorage.clear();
	vi.useRealTimers();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe('la caída de las cintas al terminar el movimiento', () => {
	it('la punta sigue desde donde está hasta el reposo, sin saltar ni retroceder', () => {
		instalarReloj();
		const valores = conAtraso();
		const inicial = puntosCinta().fin;
		const destino = reposo(0).fin;
		expect(inicial).not.toEqual(destino);

		ahora = 516;
		valores.set('movimiento', false);
		flushSync();
		avanzar();
		const primero = puntosCinta().fin;
		expect(distancia(primero, destino)).toBeGreaterThan(0);
		expect(distancia(primero, destino)).toBeLessThan(distancia(inicial, destino));

		let anterior = primero;
		for (let i = 0; i < 80 && puntosCinta().fin !== destino; i += 1) {
			avanzar();
			const actual = puntosCinta().fin;
			expect(distancia(actual, destino)).toBeLessThanOrEqual(distancia(anterior, destino));
			anterior = actual;
		}
		expect(puntosCinta().fin).toEqual(destino);
		expect(puntosCinta().control).toEqual(reposo(0).control);
	});

	it('al llegar al reposo no queda ningún cuadro pedido', () => {
		instalarReloj();
		const valores = conAtraso();
		valores.set('movimiento', false);
		flushSync();
		const antes = pedidos;
		for (let i = 0; i < 80 && marcos.size > 0; i += 1) avanzar();
		expect(puntosCinta().fin).toEqual(reposo(0).fin);
		expect(marcos.size).toBe(0);
		const alLlegar = pedidos;
		expect(alLlegar).toBeGreaterThan(antes);
		avanzar(1000);
		expect(pedidos).toBe(alLlegar);
	});

	it('un gesto nuevo a mitad de la caída sigue desde donde están', () => {
		instalarReloj();
		const valores = conAtraso();
		valores.set('movimiento', false);
		flushSync();
		avanzar();
		avanzar();
		const mitad = puntosCinta();
		expect(mitad.fin).not.toEqual(reposo(0).fin);

		valores.set('movimiento', true);
		flushSync();
		expect(puntosCinta()).toEqual(mitad);
		expect(marcos.size).toBe(0);

		avanzar();
		valores.set('k', 1);
		flushSync();
		expect(distancia(puntosCinta().fin, reposo(1).fin))
			.toBeLessThan(distancia(mitad.fin, reposo(1).fin));
		expect(puntosCinta().fin).not.toEqual(reposo(1).fin);
	});

	it('sin animaciones van al reposo desde el primer dibujo y no piden cuadros', () => {
		guardarAnimaciones('desactivadas');
		instalarReloj();
		const valores = montar(false, 0);
		expect(puntosCinta()).toEqual(reposo(0));
		expect(pedidos).toBe(0);

		valores.set('movimiento', true);
		flushSync();
		avanzar();
		valores.set('k', 1);
		flushSync();
		valores.set('movimiento', false);
		flushSync();
		expect(puntosCinta()).toEqual(reposo(1));
		expect(pedidos).toBe(0);
	});

	it('al desmontarse a mitad de la caída cancela el bucle', () => {
		instalarReloj();
		const valores = conAtraso();
		valores.set('movimiento', false);
		flushSync();
		avanzar();
		expect(marcos.size).toBe(1);

		unmount(instancia!);
		instancia = undefined;
		expect(marcos.size).toBe(0);
		const alDesmontar = pedidos;
		avanzar(100);
		expect(pedidos).toBe(alDesmontar);
	});
});
