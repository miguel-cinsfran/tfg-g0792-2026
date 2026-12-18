// @vitest-environment jsdom

import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { mount, unmount, flushSync } from 'svelte';
import FiguraEjercicio from './FiguraEjercicio.svelte';

const ID = 'ej-001-push-h-flexion-pared';

function respuestaMedia(matches: boolean, consulta: string) {
	return {
		matches,
		media: consulta,
		onchange: null,
		addListener: vi.fn(),
		removeListener: vi.fn(),
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
		dispatchEvent: vi.fn(),
	};
}

function centroVertical(svg: SVGElement): { dibujo: number; cuadro: number } {
	const ys: number[] = [];
	for (const path of svg.querySelectorAll('path')) {
		const d = path.getAttribute('d') ?? '';
		const fichas = d.match(/[MLHVmlhv]|-?\d+(?:\.\d+)?/g) ?? [];
		for (let i = 0; i < fichas.length; i++) {
			const ficha = fichas[i];
			if (ficha === 'M' || ficha === 'L' || ficha === 'm' || ficha === 'l') {
				i += 2;
				ys.push(Number(fichas[i]));
			} else if (ficha === 'V' || ficha === 'v') {
				i += 1;
				ys.push(Number(fichas[i]));
			} else if (ficha === 'H' || ficha === 'h') {
				i += 1;
			}
		}
	}
	for (const circulo of svg.querySelectorAll('circle')) {
		const cy = Number(circulo.getAttribute('cy'));
		const r = Number(circulo.getAttribute('r'));
		ys.push(cy - r, cy + r);
	}
	for (const rect of svg.querySelectorAll('rect')) {
		const y = Number(rect.getAttribute('y'));
		const alto = Number(rect.getAttribute('height'));
		ys.push(y, y + alto);
	}
	const cuadro = (svg.getAttribute('viewBox') ?? '').split(/\s+/).map(Number);
	return {
		dibujo: (Math.min(...ys) + Math.max(...ys)) / 2,
		cuadro: cuadro[1]! + cuadro[3]! / 2,
	};
}

describe('FiguraEjercicio', () => {
	let instancia: ReturnType<typeof mount>;

	afterEach(() => {
		if (instancia) unmount(instancia);
		localStorage.clear();
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it('sin panel, el dibujo entero queda centrado en altura', () => {
		for (const id of ['ej-070-core-plancha', 'ej-040-squat-sentadilla']) {
			document.body.innerHTML = '';
			instancia = mount(FiguraEjercicio, { target: document.body, props: { id } });
			flushSync();
			const svg = document.body.querySelector('svg') as SVGElement;
			const centros = centroVertical(svg);
			expect(Math.abs(centros.dibujo - centros.cuadro), `figura ${id}`).toBeLessThan(3);
			unmount(instancia);
		}
		instancia = undefined as unknown as ReturnType<typeof mount>;
	});

	it('queda fuera del árbol accesible y con un id sin figura no dibuja', () => {
		instancia = mount(FiguraEjercicio, { target: document.body, props: { id: ID } });
		flushSync();

		const svg = document.querySelector('svg');
		expect(svg?.getAttribute('aria-hidden')).toBe('true');
		expect(svg?.getAttribute('role')).toBeNull();
		expect(svg?.querySelector('title')).toBeNull();
		expect(svg?.querySelectorAll('path, rect, circle').length).toBeGreaterThan(0);

		unmount(instancia);
		instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: 'ej-sin-figura' },
		});
		flushSync();
		expect(document.querySelector('svg')).toBeNull();
	});

	it('con movimiento reducido no cambia y sin él cambia', async () => {
		vi.useFakeTimers();
		const matchMedia = vi.fn((consulta: string) => respuestaMedia(true, consulta));
		vi.stubGlobal('matchMedia', matchMedia);
		const props = { id: ID, panel: true, animada: true };

		instancia = mount(FiguraEjercicio, { target: document.body, props });
		flushSync();
		const alMontar = document.querySelector('svg')?.outerHTML;
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();
		expect(document.querySelector('svg')?.outerHTML).toBe(alMontar);

		unmount(instancia);
		matchMedia.mockImplementation((consulta: string) => respuestaMedia(false, consulta));
		instancia = mount(FiguraEjercicio, { target: document.body, props });
		flushSync();
		const primero = document.querySelector('svg')?.outerHTML;
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();
		expect(document.querySelector('svg')?.outerHTML).not.toBe(primero);
	});

	it('con quitar animaciones en la app y el sistema sin reducir, la figura queda fija', async () => {
		vi.useFakeTimers();
		localStorage.setItem('quitar-animaciones', '1');
		const matchMedia = vi.fn((consulta: string) => respuestaMedia(false, consulta));
		vi.stubGlobal('matchMedia', matchMedia);
		const props = { id: ID, panel: true, animada: true };

		instancia = mount(FiguraEjercicio, { target: document.body, props });
		flushSync();
		const alMontar = document.querySelector('svg')?.outerHTML;
		await vi.advanceTimersByTimeAsync(2000);
		flushSync();
		expect(document.querySelector('svg')?.outerHTML).toBe(alMontar);
	});
});

describe('la figura sobre la tarima', () => {
	const fuente = readFileSync('src/lib/components/FiguraEjercicio.svelte', 'utf-8');

	it('el separador del brazo toma el fondo y el apoyo toma su superficie', () => {
		expect(fuente).toMatch(/\.sep\s*\{[^}]*stroke:\s*var\(--figura-fondo,\s*var\(--color-surface-alt\)\)/);
		expect(fuente).toMatch(/\.sol\s*\{[^}]*fill:\s*var\(--figura-apoyo,\s*var\(--color-surface-raised\)\)/);
	});
});
