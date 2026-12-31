// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import FiguraEjercicio, { cuadroRecortadoDe } from './FiguraEjercicio.svelte';
import EscenarioKin from './EscenarioKin.svelte';
import { idDeGesto } from '$lib/figuras/gestos-kin';
import { POSICIONES_KIN, KIN_DE_PIE_ID } from '$lib/figuras/poses-kin';
import type { EscenaKin } from '$lib/kin/escena';

vi.mock('$lib/a11y/live-region', () => ({ anunciarPolite: vi.fn(), anunciarAssertive: vi.fn() }));
vi.mock('$lib/sonido/reproducir', () => ({ sonar: vi.fn(), precargar: vi.fn() }));

let instancia: ReturnType<typeof mount> | undefined;

const CUADRO = cuadroRecortadoDe([POSICIONES_KIN[KIN_DE_PIE_ID]!]);

function dibujar(pila: number): SVGSVGElement {
	if (instancia) unmount(instancia);
	document.body.innerHTML = '';
	instancia = mount(FiguraEjercicio, {
		target: document.body,
		props: {
			id: KIN_DE_PIE_ID,
			panel: true,
			encuadrar: true,
			cuadroFijo: CUADRO,
			pila,
		},
	});
	flushSync();
	return document.querySelector('svg')!;
}

function escena(semana?: { hechas: number; meta: number }, pila = 0, gestos = [idDeGesto('semana', 'contar')]): EscenaKin {
	return {
		clave: 'escalera', texto: 'Hola', espera: KIN_DE_PIE_ID,
		gestos,
		saludo: { tipo: 'gesto', id: idDeGesto('semana', 'contar') },
		respuestas: [], voz: 'kin-inicio', pila, semana,
	};
}

function montar(escenaActual: EscenaKin): SVGSVGElement {
	if (instancia) unmount(instancia);
	document.body.innerHTML = '';
	instancia = mount(EscenarioKin, { target: document.body, props: { escena: escenaActual } });
	flushSync();
	return document.querySelector('svg')!;
}

function bordeInferior(svg: SVGSVGElement): number {
	const [, y, , alto] = (svg.getAttribute('viewBox') ?? '').split(/\s+/).map(Number);
	return y! + alto!;
}

function alturasDeCara(escalon: Element): [number, number] {
	const puntos = escalon.querySelector('polygon.cara')?.getAttribute('points');
	expect(puntos, 'el escalón tiene cara').not.toBeNull();
	const ys = puntos!.split(' ').map((p) => Number(p.split(',')[1]));
	return [Math.min(...ys), Math.max(...ys)];
}

function suela(svg: SVGSVGElement): number {
	const piezas = [...svg.querySelectorAll<SVGPathElement>('path.pieza.short')];
	const ultima = piezas.at(-1)!.getAttribute('d')!;
	const ys = [...ultima.matchAll(/-?[\d.]+ (-?[\d.]+)/g)].map((m) => Number(m[1]));
	return Math.max(...ys);
}

function limitesDeEscalon(escalon: Element): { izquierda: number; derecha: number; inferior: number } {
	const frente = escalon.querySelector('rect.frente')!;
	const x = Number(frente.getAttribute('x'));
	const y = Number(frente.getAttribute('y'));
	const ancho = Number(frente.getAttribute('width'));
	const alto = Number(frente.getAttribute('height'));
	const medioTrazo = 0.8 / 2;
	return { izquierda: x - medioTrazo, derecha: x + ancho + medioTrazo, inferior: y + alto + medioTrazo };
}

function anchoDeBloque(g: Element): number {
	return Number(g.querySelector('rect.frente')!.getAttribute('width'));
}

describe('la escalera de la racha y el escalón de la semana', () => {
	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		document.body.innerHTML = '';
		localStorage.clear();
		vi.restoreAllMocks();
	});

	it('una, seis y nueve semanas dan uno, seis y seis escalones que crecen de a cinco a la izquierda', () => {
		for (const [semanas, escalones] of [[1, 1], [6, 6], [9, 6]] as const) {
			const svg = dibujar(semanas);
			const pasos = [...svg.querySelectorAll<SVGGElement>('g.escalon')];
			expect(pasos, `${semanas} semanas`).toHaveLength(escalones);
			const xs = pasos.map((g) => Number(g.querySelector('rect.frente')!.getAttribute('x')));
			for (let j = 1; j < xs.length; j += 1) {
				expect(xs[j]! - xs[j - 1]!, `${semanas} semanas, escalón ${j}`).toBe(5);
			}
		}
	});

	it('la suela de Kin queda dentro de la cara del escalón de arriba', () => {
		const suelas: number[] = [];
		for (const semanas of [1, 6, 9]) {
			const svg = dibujar(semanas);
			const escalones = [...svg.querySelectorAll<SVGGElement>('g.escalon')];
			const [arriba, abajo] = alturasDeCara(escalones.at(-1)!);
			const pie = suela(svg);
			expect(pie, `${semanas} semanas`).toBeGreaterThanOrEqual(arriba);
			expect(pie, `${semanas} semanas`).toBeLessThanOrEqual(abajo);
			suelas.push(pie);
		}
		expect(new Set(suelas).size).toBe(1);
	});

	it('el cuadro de EscenarioKin contiene todos los escalones con su trazo, con y sin semana', () => {
		for (const conSemana of [true, false]) {
			for (const pila of [1, 2, 6, 9]) {
				const svg = montar(escena(conSemana ? { hechas: 1, meta: 3 } : undefined, pila, []));
				const [vx, , vw] = svg.getAttribute('viewBox')!.split(/\s+/).map(Number);
				const derecha = vx! + vw!;
				const abajo = bordeInferior(svg);
				const escalones = [...svg.querySelectorAll<SVGGElement>('g.escalon')];
				expect(escalones.length, `pila ${pila}, semana ${conSemana}`).toBeGreaterThan(0);
				for (const escalon of escalones) {
					const limites = limitesDeEscalon(escalon);
					const caso = `pila ${pila}, semana ${conSemana}`;
					expect(limites.izquierda, `izquierda ${caso}`).toBeGreaterThanOrEqual(vx! - 0.001);
					expect(limites.derecha, `derecha ${caso}`).toBeLessThanOrEqual(derecha + 0.001);
					expect(limites.inferior, `inferior ${caso}`).toBeLessThanOrEqual(abajo + 0.001);
				}
				if (conSemana) expect(derecha, `borde derecho pila ${pila}`).toBe(110);
			}
		}
	});

	it('los bloques y el contorno dicen cuántos días hay hechos y cuántos faltan', () => {
		const casos = [
			[0, 3, 0, true],
			[2, 3, 2, true],
			[3, 4, 3, true],
			[4, 3, 3, false],
		] as const;
		for (const [hechas, meta, bloques, hayFaltan] of casos) {
			const svg = montar(escena({ hechas, meta }));
			const caso = `${hechas} de ${meta}`;
			expect(svg.querySelectorAll('g.bloque'), `${caso} bloques`).toHaveLength(bloques);
			expect(svg.querySelector('path.faltan') !== null, `${caso} contorno`).toBe(hayFaltan);
		}
	});

	it('el ancho de los bloques cambia con la meta', () => {
		const primero = montar(escena({ hechas: 1, meta: 2 })).querySelector<SVGGElement>('g.bloque')!;
		const anchoDos = anchoDeBloque(primero);
		const segundo = montar(escena({ hechas: 1, meta: 4 })).querySelector<SVGGElement>('g.bloque')!;
		const anchoCuatro = anchoDeBloque(segundo);
		expect(anchoDos).toBe(17.5);
		expect(anchoCuatro).toBe(8.75);
		expect(anchoDos).not.toBe(anchoCuatro);
	});

	it('los bloques apoyan en el escalón de arriba y los escalones llegan hasta su borde derecho', () => {
		const svg = montar(escena({ hechas: 1, meta: 3 }, 2));
		const escalones = [...svg.querySelectorAll<SVGGElement>('g.escalon')];
		const cantoSuperior = Number(escalones.at(-1)!.querySelector('rect.frente')!.getAttribute('y'));
		const bloque = svg.querySelector<SVGGElement>('g.bloque')!;
		const frente = bloque.querySelector('rect.frente')!;
		const fondo = Number(frente.getAttribute('y')) + Number(frente.getAttribute('height'));
		expect(fondo).toBe(cantoSuperior);
		for (const escalon of escalones) {
			const rect = escalon.querySelector('rect.frente')!;
			expect(Number(rect.getAttribute('x')) + Number(rect.getAttribute('width'))).toBe(108);
		}
		const sinSemana = montar(escena(undefined, 2));
		expect(sinSemana.querySelector('g.bloque')).toBeNull();
		expect(sinSemana.querySelector('path.faltan')).toBeNull();
		for (const escalon of sinSemana.querySelectorAll<SVGGElement>('g.escalon')) {
			const rect = escalon.querySelector('rect.frente')!;
			expect(Number(rect.getAttribute('x')) + Number(rect.getAttribute('width'))).toBe(71);
		}
	});

	it('sin racha y sin semana no dibuja escalones ni bloques ni contorno', () => {
		const svg = montar(escena(undefined, 0));
		expect(svg.querySelectorAll('g.escalon')).toHaveLength(0);
		expect(svg.querySelectorAll('g.bloque')).toHaveLength(0);
		expect(svg.querySelector('path.faltan')).toBeNull();
	});

	it('los escalones van antes del cuerpo en el documento', () => {
		const svg = dibujar(3);
		const cuerpo = svg.querySelector('g[transform]');
		const escalones = [...svg.querySelectorAll('g.escalon')];
		expect(escalones.length).toBeGreaterThan(0);
		expect(cuerpo).not.toBeNull();
		expect(escalones[0]!.compareDocumentPosition(cuerpo!) & Node.DOCUMENT_POSITION_FOLLOWING)
			.toBe(Node.DOCUMENT_POSITION_FOLLOWING);
	});
});
