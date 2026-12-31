// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import { cadaCuadro, SEPARACION_SERIE } from './cuadros';
import FiguraEjercicio from '../components/FiguraEjercicio.svelte';

const reloj = vi.hoisted(() => ({
	ahora: 0,
	cola: [] as FrameRequestCallback[],
}));

function instalarReloj(): void {
	reloj.ahora = 0;
	reloj.cola = [];
	vi.spyOn(performance, 'now').mockImplementation(() => reloj.ahora);
	vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback): number => {
		reloj.cola.push(cb);
		return reloj.cola.length;
	});
	vi.stubGlobal('cancelAnimationFrame', (id: number): void => {
		const indice = reloj.cola.findIndex((_, i) => i + 1 === id);
		if (indice >= 0) reloj.cola.splice(indice, 1);
	});
}

function avanzar(ms: number): void {
	reloj.ahora += ms;
	const cb = reloj.cola.shift();
	cb?.(reloj.ahora);
}

describe('el bucle compartido de las animaciones por cuadros', () => {
	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	function contar(cuadros: number, pasoMs: number, separacion?: number): number {
		instalarReloj();
		let llamadas = 0;
		cadaCuadro(() => { llamadas += 1; }, separacion);
		for (let i = 0; i < cuadros; i += 1) avanzar(pasoMs);
		return llamadas;
	}

	it('el primer cuadro siempre corre', () => {
		instalarReloj();
		const pasado: number[] = [];
		cadaCuadro((ahora) => { pasado.push(ahora); });
		avanzar(1);
		expect(pasado).toEqual([1]);
	});

	it('a ocho milisegundos por cuadro trabaja la mitad de las veces', () => {
		expect(contar(20, 8)).toBe(10);
	});

	it('a dieciséis milisegundos por cuadro trabaja en cada cuadro', () => {
		expect(contar(20, 16)).toBe(20);
	});

	it('con la separación de la serie dibuja treinta veces por segundo en cualquier pantalla', () => {
		for (const hercios of [60, 90, 120]) {
			expect(contar(hercios, 1000 / hercios, SEPARACION_SERIE)).toBe(30);
		}
	});

	it('se detiene cuando el paso devuelve false', () => {
		instalarReloj();
		let llamadas = 0;
		cadaCuadro(() => {
			llamadas += 1;
			return llamadas < 3;
		});
		for (let i = 0; i < 20; i += 1) avanzar(16);
		expect(llamadas).toBe(3);
		expect(reloj.cola).toHaveLength(0);
	});

	it('la función devuelta cancela los cuadros que quedaban', () => {
		instalarReloj();
		const cancelar = cadaCuadro(() => {});
		cancelar();
		expect(reloj.cola).toHaveLength(0);
	});
});

describe('la figura libre en el bucle compartido', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		document.body.innerHTML = '';
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	function cambiosDePostura(pasoMs: number): number {
		instalarReloj();
		instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: {
				id: 'ej-001-push-h-flexion-pared', panel: true, ritmo: 'libre', segPorRep: 2,
			},
		});
		flushSync();
		const trayo = document.querySelector<SVGPathElement>('path.tro')!;
		let anterior = trayo.getAttribute('d');
		let cambios = 0;
		for (let i = 0; i < 20; i += 1) {
			avanzar(pasoMs);
			flushSync();
			const actual = trayo.getAttribute('d');
			if (actual !== anterior) {
				cambios += 1;
				anterior = actual;
			}
		}
		return cambios;
	}

	it('durante la serie redibuja un cuadro de cada dos a dieciséis milisegundos', () => {
		const cambios = cambiosDePostura(16);
		expect(cambios).toBeGreaterThan(5);
		expect(cambios).toBeLessThanOrEqual(10);
	});
});
