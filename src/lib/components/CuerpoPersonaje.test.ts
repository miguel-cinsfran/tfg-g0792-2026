// @vitest-environment jsdom

import { describe, it, expect, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import FiguraEjercicio from './FiguraEjercicio.svelte';
import CabezaPersonaje from './CabezaPersonaje.svelte';
import { partituraDeRitmo, type Golpe } from '$lib/sonido/partitura';
import { FIGURAS } from '$lib/figuras/figuras';
import { esqueleto } from '$lib/figuras/esqueleto';
import { POSICIONES_CALI, CALI_FESTEJO_ID } from '$lib/figuras/poses-cali';

const compas = vi.hoisted(() => ({
	visible: null as { ceroMs: number; golpes: readonly Golpe[] } | null,
}));

vi.mock('$lib/sesion/acompanar', () => ({
	acompanante: {
		compasVisible: () => compas.visible,
	},
}));

function sinMarcasDeCompilacion(svg: SVGElement): string {
	const copia = svg.cloneNode(true) as SVGElement;
	const estilo = (copia.getAttribute('style') ?? '')
		.split(';')
		.map((parte) => parte.trim())
		.filter((parte) => parte && !parte.startsWith('--'))
		.join(';');
	if (estilo) copia.setAttribute('style', estilo);
	else copia.removeAttribute('style');
	for (const elemento of [copia, ...Array.from(copia.querySelectorAll('*'))]) {
		const clases = (elemento.getAttribute('class') ?? '')
			.split(/\s+/)
			.filter((clase) => clase && !clase.startsWith('svelte-'))
			.join(' ');
		if (clases) elemento.setAttribute('class', clases);
		else elemento.removeAttribute('class');
		const atributos = Array.from(elemento.attributes)
			.map((atributo) => [atributo.name, atributo.value] as const)
			.sort(([a], [b]) => a.localeCompare(b));
		for (const atributo of Array.from(elemento.attributes)) {
			elemento.removeAttribute(atributo.name);
		}
		for (const [nombre, valor] of atributos) elemento.setAttribute(nombre, valor);
	}
	const walker = document.createTreeWalker(copia, NodeFilter.SHOW_COMMENT);
	const comentarios: Comment[] = [];
	while (walker.nextNode()) comentarios.push(walker.currentNode as Comment);
	for (const comentario of comentarios) comentario.remove();
	return copia.outerHTML;
}

function dibujo(props: { id: string; panel?: boolean; animada?: boolean }): string {
	document.body.innerHTML = '';
	const instancia = mount(FiguraEjercicio, { target: document.body, props });
	flushSync();
	const resultado = sinMarcasDeCompilacion(document.querySelector('svg') as SVGElement);
	unmount(instancia);
	return resultado;
}

describe('el cuerpo de Kin y los efectos del golpe', () => {
	afterEach(() => {
		localStorage.clear();
		compas.visible = null;
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it('el SVG de frente, de perfil, quieto y con el golpe sigue siendo el mismo', async () => {
		vi.useFakeTimers();
		compas.visible = { ceroMs: 0, golpes: partituraDeRitmo(1, 2) };

		const dibujos: Record<string, string> = {};
		dibujos.frente = dibujo({ id: 'ej-030-pull-v-dead-hang', panel: true });
		dibujos.perfil = dibujo({ id: 'ej-001-push-h-flexion-pared', panel: true });
		localStorage.setItem('quitar-animaciones', '1');
		dibujos.quieto = dibujo({ id: 'ej-001-push-h-flexion-pared', panel: true, animada: true });
		localStorage.clear();

		document.body.innerHTML = '';
		const instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: 'ej-001-push-h-flexion-pared', panel: true, ritmo: 'ritmo' },
		});
		flushSync();
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();
		const svg = document.querySelector('svg') as SVGElement;
		expect(svg.querySelector('.ritmo-aro')).not.toBeNull();
		expect(svg.querySelector('.ritmo-onda')).not.toBeNull();
		expect(svg.querySelector('.ritmo-chispa')).not.toBeNull();
		dibujos.golpe = sinMarcasDeCompilacion(svg);
		unmount(instancia);

		expect(dibujos).toMatchSnapshot();
	});
});

describe('los lados de Kin al festejar', () => {
	it('los dos brazos y las dos piernas van con el color pleno, sin lados apagados', () => {
		const festejo = dibujo({ id: CALI_FESTEJO_ID, panel: true });
		expect(festejo).not.toMatch(/lejano|short-lejos|ropa-lejos/);
	});

	it('solo la pose de festejo lleva lados iguales: las figuras de frente del catálogo quedan como estaban', () => {
		expect(POSICIONES_CALI[CALI_FESTEJO_ID]!.ladosIguales).toBe(true);
		for (const figura of Object.values(FIGURAS)) expect(figura.ladosIguales).toBeUndefined();
		expect(dibujo({ id: 'ej-030-pull-v-dead-hang', panel: true })).toMatch(/lejano|ropa-lejos/);
	});
});

describe('la sonrisa de Kin al celebrar', () => {
	it('es la única boca y sale solo en la pose de festejo', () => {
		const festejo = POSICIONES_CALI[CALI_FESTEJO_ID]!;
		for (const figura of [...Object.values(FIGURAS), ...Object.values(POSICIONES_CALI)]) {
			if (figura !== festejo) expect(figura.animo).toBeUndefined();
		}
		expect(festejo.animo).toBe('contento');
		expect(document.querySelector('.sonrisa')).toBeNull();
		expect(dibujo({ id: 'ej-030-pull-v-dead-hang', panel: true })).not.toContain('sonrisa');
	});

	it('de frente y en los niveles mediano y grande, dibuja la curva con el fondo de la figura', () => {
		for (const nivel of ['mediano', 'grande'] as const) {
			document.body.innerHTML = '';
			const figura = POSICIONES_CALI[CALI_FESTEJO_ID]!;
			const instancia = mount(CabezaPersonaje, {
				target: document.body,
				props: { z: esqueleto(figura, 1), f: figura, movimiento: false, nivel },
			});
			flushSync();
			const sonrisa = document.querySelector<SVGPathElement>('path.sonrisa');
			expect(sonrisa, nivel).not.toBeNull();
			expect(sonrisa?.getAttribute('d')).toBe('M46.4 17.3Q50 21.3 53.6 17.3');
			expect(sonrisa?.getAttribute('style')).toContain('stroke-width: 1.2');
			unmount(instancia);
		}
	});
});
