// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import FiguraEjercicio, { cuadroRecortadoDe } from './FiguraEjercicio.svelte';
import { POSICIONES_KIN, KIN_DE_PIE_ID } from '$lib/figuras/poses-kin';

let instancia: ReturnType<typeof mount> | undefined;

const CUADRO = cuadroRecortadoDe([POSICIONES_KIN[KIN_DE_PIE_ID]!]);

function dibujar(semanas: number): SVGSVGElement {
	if (instancia) unmount(instancia);
	document.body.innerHTML = '';
	instancia = mount(FiguraEjercicio, {
		target: document.body,
		props: {
			id: KIN_DE_PIE_ID,
			panel: true,
			encuadrar: true,
			cuadroFijo: CUADRO,
			pila: semanas,
		},
	});
	flushSync();
	return document.querySelector('svg')!;
}

function bordeInferior(svg: SVGSVGElement): number {
	const [, y, , alto] = (svg.getAttribute('viewBox') ?? '').split(/\s+/).map(Number);
	return y! + alto!;
}

function alturasDeCara(svg: SVGSVGElement): [number, number] {
	const puntos = svg.querySelector('polygon.cara')?.getAttribute('points');
	expect(puntos, 'la pila tiene cara en la baldosa de arriba').not.toBeNull();
	const ys = puntos!.split(' ').map((p) => Number(p.split(',')[1]));
	return [Math.min(...ys), Math.max(...ys)];
}

function suela(svg: SVGSVGElement): number {
	const piezas = [...svg.querySelectorAll<SVGPathElement>('path.pieza.short')];
	const ultima = piezas.at(-1)!.getAttribute('d')!;
	const ys = [...ultima.matchAll(/-?[\d.]+ (-?[\d.]+)/g)].map((m) => Number(m[1]));
	return Math.max(...ys);
}

describe('la pila de baldosas de la racha', () => {
	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		document.body.innerHTML = '';
	});

	it('una, seis y nueve semanas dan una, seis y seis baldosas', () => {
		for (const [semanas, baldosas] of [[1, 1], [6, 6], [9, 6]] as const) {
			const svg = dibujar(semanas);
			expect(svg.querySelectorAll('rect.baldosa'), `${semanas} semanas`).toHaveLength(baldosas);
			expect(svg.querySelectorAll('polygon.cara'), `${semanas} semanas`).toHaveLength(1);
			expect(bordeInferior(svg), `${semanas} semanas`).toBe(91 + 6 * baldosas + 1);
			const ultima = [...svg.querySelectorAll('rect.baldosa')].at(-1)!;
			const bordeConTrazo = Number(ultima.getAttribute('y'))
				+ Number(ultima.getAttribute('height')) + 0.4;
			expect(bordeConTrazo, `${semanas} semanas`).toBeLessThanOrEqual(bordeInferior(svg));
		}
	});

	it('la suela queda a la altura de la cara de arriba con una, seis y nueve semanas', () => {
		const suelas: number[] = [];
		for (const semanas of [1, 6, 9]) {
			const svg = dibujar(semanas);
			const [arriba, abajo] = alturasDeCara(svg);
			const pie = suela(svg);
			expect(pie, `${semanas} semanas`).toBeGreaterThanOrEqual(arriba);
			expect(pie, `${semanas} semanas`).toBeLessThanOrEqual(abajo);
			suelas.push(pie);
		}
		expect(new Set(suelas).size).toBe(1);
	});

	it('la pila va antes del cuerpo y no lleva animación', () => {
		const svg = dibujar(3);
		const cuerpo = svg.querySelector('g[transform]');
		const baldosas = [...svg.querySelectorAll('rect.baldosa')];
		expect(baldosas.length).toBeGreaterThan(0);
		expect(cuerpo).not.toBeNull();
		expect(baldosas[0]!.compareDocumentPosition(cuerpo!) & Node.DOCUMENT_POSITION_FOLLOWING)
			.toBe(Node.DOCUMENT_POSITION_FOLLOWING);
	});
});
