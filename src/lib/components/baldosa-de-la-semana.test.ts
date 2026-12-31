// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import EscenarioKin from './EscenarioKin.svelte';
import { idDeGesto } from '$lib/figuras/gestos-kin';
import { KIN_DE_PIE_ID } from '$lib/figuras/poses-kin';
import type { EscenaKin } from '$lib/kin/escena';

vi.mock('$lib/a11y/live-region', () => ({ anunciarPolite: vi.fn(), anunciarAssertive: vi.fn() }));
vi.mock('$lib/sonido/reproducir', () => ({ sonar: vi.fn(), precargar: vi.fn() }));

function escena(semana?: { hechas: number; meta: number }, pila = 0): EscenaKin {
	return {
		clave: 'semana', texto: 'Hola', espera: KIN_DE_PIE_ID,
		gestos: [idDeGesto('semana', 'contar')],
		saludo: { tipo: 'gesto', id: idDeGesto('semana', 'contar') },
		respuestas: [], voz: 'kin-inicio', pila, semana,
	};
}

let instancia: ReturnType<typeof mount> | undefined;

afterEach(() => {
	if (instancia) unmount(instancia);
	instancia = undefined;
	document.body.innerHTML = '';
	localStorage.clear();
	vi.restoreAllMocks();
});

function montar(escenaActual: EscenaKin): void {
	instancia = mount(EscenarioKin, { target: document.body, props: { escena: escenaActual } });
	flushSync();
}

function svg(): SVGSVGElement {
	return document.querySelector('svg')!;
}

function marco(): SVGPolygonElement | null {
	return svg().querySelector<SVGPolygonElement>('polygon.marco-semana');
}

function lugares(): SVGRectElement[] {
	return [...svg().querySelectorAll<SVGRectElement>('rect.lugar-semana')];
}

describe('la baldosa de la semana junto a Kin', () => {
	it('con 1 de 3 dibuja un lugar lleno y dos vacíos sobre el marco', () => {
		montar(escena({ hechas: 1, meta: 3 }));
		expect(marco()?.getAttribute('points')).toBe('76,83 104,83 108,90.4 72,90.4');
		expect(marco()?.getAttribute('style')).toContain('stroke-dasharray: 2.6 1.6');
		const rects = lugares();
		expect(rects).toHaveLength(3);
		expect(rects.map((r) => r.getAttribute('class'))).toEqual([
			'lugar-semana hecho', 'lugar-semana', 'lugar-semana',
		]);
		expect(rects.map((r) => Number(r.getAttribute('y')))).toEqual([84.4, 84.4, 84.4]);
		expect(rects.every((r) => r.getAttribute('height') === '4.6'
			&& r.getAttribute('rx') === '0.9' && r.getAttribute('width') === '6')).toBe(true);
		expect(rects[0]!.getAttribute('style')).toContain('fill: var(--color-logro)');
		expect(rects[1]!.getAttribute('style')).toContain('fill: none');
		expect(rects[1]!.getAttribute('style')).toContain('stroke: var(--color-border-strong)');
	});

	it('con 4 de 3 llena los tres lugares y no dibuja ninguno de más', () => {
		montar(escena({ hechas: 4, meta: 3 }));
		expect(lugares()).toHaveLength(3);
		expect(lugares().every((r) => r.getAttribute('class') === 'lugar-semana hecho'
			&& r.getAttribute('style')?.includes('fill: var(--color-logro)'))).toBe(true);
	});

	it('sin semana no dibuja ninguna baldosa a medio armar', () => {
		montar(escena());
		expect(marco()).toBeNull();
		expect(lugares()).toHaveLength(0);
	});

	it('con pila de 2 el marco apoya donde apoya la pila', () => {
		montar(escena({ hechas: 1, meta: 3 }, 2));
		const puntos = marco()!.getAttribute('points')!.split(' ').map((p) => Number(p.split(',')[1]));
		const baldosas = [...svg().querySelectorAll('rect.baldosa')];
		const abajoPila = Math.max(...baldosas.map((b) =>
			Number(b.getAttribute('y')) + Number(b.getAttribute('height'))));
		expect(puntos[3]).toBe(102.4);
		expect(abajoPila).toBe(103.4);
		expect(Math.abs(abajoPila - puntos[3]!)).toBeLessThanOrEqual(1);
		expect(Number(lugares()[0]!.getAttribute('y'))).toBe(96.4);
	});

	it('el cuadro del svg deja ver la baldosa hasta el borde de 110', () => {
		montar(escena({ hechas: 1, meta: 3 }));
		const [x, , ancho] = svg().getAttribute('viewBox')!.split(/\s+/).map(Number);
		expect(x! + ancho!).toBe(110);
	});
});
