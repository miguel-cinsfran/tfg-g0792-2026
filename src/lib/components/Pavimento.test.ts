// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { mount, unmount, flushSync } from 'svelte';
import Pavimento from './Pavimento.svelte';
import type { EstadoSerie } from '$lib/sesion/recorrido';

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

function montar(grupos: EstadoSerie[][]): ReturnType<typeof mount> {
	const instancia = mount(Pavimento, { target: document.body, props: { grupos } });
	flushSync();
	return instancia;
}

function baldosas(): HTMLElement[] {
	return Array.from(document.querySelectorAll<HTMLElement>('[data-baldosa]'));
}

function retardos(): number[] {
	return baldosas()
		.filter((b) => b.dataset.baldosa === 'hecha')
		.map((b) => Number(/animation-delay:\s*([\d.]+)ms/.exec(b.getAttribute('style') ?? '')?.[1]));
}

describe('Pavimento', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		vi.stubGlobal('matchMedia', vi.fn((consulta: string) => respuestaMedia(false, consulta)));
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		localStorage.clear();
		vi.unstubAllGlobals();
	});

	it('dibuja una baldosa por serie y una de seis puntos entre ejercicios, en orden', () => {
		instancia = montar([
			['hecha', 'hecha', 'hecha'],
			['hecha', 'hecha', 'falta'],
			['hecha'],
		]);

		expect(baldosas().map((b) => b.dataset.baldosa)).toEqual([
			'hecha',
			'hecha',
			'hecha',
			'seis-puntos',
			'hecha',
			'hecha',
			'omitida',
			'seis-puntos',
			'hecha',
		]);
		expect(baldosas().filter((b) => b.dataset.baldosa === 'hecha')).toHaveLength(6);
		expect(baldosas().filter((b) => b.dataset.baldosa === 'omitida')).toHaveLength(1);
		expect(baldosas().filter((b) => b.dataset.baldosa === 'seis-puntos')).toHaveLength(2);
	});

	it('es decorativo: oculto al lector, sin texto y sin paradas', () => {
		instancia = montar([['hecha'], ['falta']]);

		const raiz = document.body.firstElementChild as HTMLElement;
		expect(raiz.getAttribute('aria-hidden')).toBe('true');
		expect(raiz.textContent?.trim()).toBe('');
		expect(raiz.querySelector('a, button, input, select, textarea, [tabindex]')).toBeNull();
	});

	it('la hecha sobresale con diez copias y dos barras en relieve, la omitida queda al ras en contorno', () => {
		instancia = montar([['hecha'], ['falta']]);

		const [hecha, seis, omitida] = baldosas();
		expect(hecha?.querySelectorAll('.capa')).toHaveLength(10);
		expect(seis?.querySelectorAll('.capa')).toHaveLength(4);
		expect(omitida?.querySelectorAll('.capa')).toHaveLength(2);

		expect(hecha?.querySelectorAll('.barra')).toHaveLength(2);
		expect(hecha?.querySelectorAll('.barra .barra-capa')).toHaveLength(6);
		expect(omitida?.querySelectorAll('.barra')).toHaveLength(2);
		expect(omitida?.querySelectorAll('.barra .barra-capa')).toHaveLength(2);
		expect(seis?.querySelectorAll('.punto')).toHaveLength(6);

		const caras = [...(hecha?.querySelectorAll('.capa') ?? [])];
		expect(caras[9]?.getAttribute('style')).toContain('var(--color-surface-raised)');
		expect(caras[0]?.getAttribute('style')).toContain(
			'color-mix(in oklch, var(--color-surface-raised) 72%, black)',
		);
		const barras = [...(hecha?.querySelectorAll('.barra-capa') ?? [])];
		expect(barras[2]?.getAttribute('style')).toContain('background: var(--color-logro)');
		expect(barras[2]?.getAttribute('style')).toContain(
			'border: 1px solid var(--color-logro-borde)',
		);
		expect(barras[0]?.getAttribute('style')).toContain(
			'color-mix(in oklch, var(--color-logro-borde) 65%, black)',
		);
		expect(omitida?.querySelector('.barra-capa')?.getAttribute('style')).toContain(
			'var(--color-border-strong)',
		);
	});

	it('todo se ve en perspectiva, sin degradados ni sombras', () => {
		instancia = montar([['hecha'], ['falta']]);

		const raiz = document.body.firstElementChild as HTMLElement;
		const piso = raiz.firstElementChild as HTMLElement;
		expect(raiz.getAttribute('style')).toContain('perspective: 700px');
		expect(raiz.getAttribute('style')).toContain('overflow: hidden');
		expect(piso.getAttribute('style')).toContain('rotateX(48deg)');
		expect(piso.getAttribute('style')).toContain('transform-style: preserve-3d');
		expect(piso.getAttribute('style')).toContain('max-width: 330px');
		expect(piso.getAttribute('style')).toContain('flex-wrap: wrap');
		expect(piso.getAttribute('style')).toContain('gap: 6px');

		const fuente = readFileSync('src/lib/components/Pavimento.svelte', 'utf-8');
		expect(fuente).not.toMatch(/gradient|box-shadow|text-shadow|filter:/);
	});

	it('las hechas suben una tras otra, de 60 en 60 ms, con la duración y curva compartidas', () => {
		instancia = montar([
			['hecha', 'hecha', 'hecha'],
			['hecha', 'hecha', 'falta'],
			['hecha'],
		]);

		expect(retardos()).toEqual([0, 60, 120, 180, 240, 300]);
		for (const baldosa of baldosas().filter((b) => b.dataset.baldosa === 'hecha')) {
			const estilo = baldosa.getAttribute('style') ?? '';
			expect(estilo).toContain('animation-name: subir-baldosa');
			expect(estilo).toContain('var(--duracion-media)');
			expect(estilo).toContain('var(--curva-respuesta)');
		}
		for (const baldosa of baldosas().filter((b) => b.dataset.baldosa !== 'hecha')) {
			expect(baldosa.getAttribute('style') ?? '').not.toMatch(/animation/);
		}
	});

	it('con una sola baldosa hecha no hay retraso', () => {
		instancia = montar([['hecha']]);
		expect(retardos()).toEqual([0]);
	});

	it('con veinte hechas el último retraso sigue sin pasar de 950 ms', () => {
		instancia = montar([Array.from({ length: 20 }, (): EstadoSerie => 'hecha')]);

		const lista = retardos();
		expect(lista).toHaveLength(20);
		expect(lista[0]).toBe(0);
		expect(lista[19]).toBeLessThanOrEqual(950);
		for (let i = 1; i < lista.length; i++) {
			expect(lista[i]!).toBeGreaterThan(lista[i - 1]!);
		}
	});

	it('sin movimiento en la app o en el teléfono, las baldosas aparecen ya en su lugar', () => {
		localStorage.setItem('animaciones', 'desactivadas');
		instancia = montar([['hecha', 'falta'], ['hecha']]);
		for (const baldosa of baldosas()) {
			const estilo = baldosa.getAttribute('style') ?? '';
			expect(estilo).not.toMatch(/animation/);
			expect(estilo).not.toMatch(/delay/);
		}

		unmount(instancia);
		instancia = undefined;
		localStorage.clear();
		localStorage.setItem('animaciones', 'sistema');
		vi.stubGlobal('matchMedia', vi.fn((consulta: string) => respuestaMedia(true, consulta)));
		instancia = montar([['hecha', 'falta'], ['hecha']]);
		for (const baldosa of baldosas()) {
			const estilo = baldosa.getAttribute('style') ?? '';
			expect(estilo).not.toMatch(/animation/);
			expect(estilo).not.toMatch(/delay/);
		}
	});

	it('con 24 series caben cuatro filas y el dibujo sigue acotado', () => {
		const grupos = Array.from({ length: 4 }, () =>
			Array.from({ length: 6 }, (): EstadoSerie => 'hecha'),
		);
		instancia = montar(grupos);

		const porFila = Math.floor((330 + 6) / (40 + 6));
		expect(Math.ceil(baldosas().length / porFila)).toBeLessThanOrEqual(4);
		expect(document.body.querySelectorAll('*').length).toBeLessThanOrEqual(500);
	});
});
