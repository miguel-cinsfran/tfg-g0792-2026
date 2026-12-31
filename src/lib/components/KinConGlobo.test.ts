// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { mount, unmount, flushSync, createRawSnippet } from 'svelte';
import { anunciarPolite } from '$lib/a11y/live-region';
import { GESTOS_PIE, gestoDeId } from '$lib/figuras/gestos-kin';
import { KIN_DE_PIE_ID } from '$lib/figuras/poses-kin';
import { M } from '$lib/mensajes/ui';
import KinConGlobo from './KinConGlobo.svelte';

vi.mock('$lib/a11y/live-region', () => ({ anunciarPolite: vi.fn() }));

const anunciarPoliteMock = vi.mocked(anunciarPolite);
let medir: ResizeObserverCallback | null = null;

class ResizeObserverStub {
	constructor(callback: ResizeObserverCallback) {
		medir = callback;
	}
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

describe('KinConGlobo', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	function montar(
		props: {
			id?: string;
			kin?: ReturnType<typeof createRawSnippet>;
			boton?: boolean;
			nombreBoton?: string;
			alTocar?: () => void;
			reserva?: string[];
		} = {},
	): void {
		instancia = mount(KinConGlobo, {
			target: document.body,
			props: { texto: 'Todavía no hay sesiones.', ...props },
		});
		flushSync();
	}

	function rect(element: Element, top: number, bottom: number): void {
		element.getBoundingClientRect = () => ({ top, bottom }) as DOMRect;
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		medir = null;
		anunciarPoliteMock.mockClear();
		localStorage.clear();
		vi.useFakeTimers();
		vi.spyOn(Math, 'random').mockReturnValue(0);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it('sin snippet pone a Kin de pie oculto al lector, sin botón', () => {
		montar();
		const figura = document.querySelector('[data-figura]')!;
		expect(figura.getAttribute('data-figura')).toBe(KIN_DE_PIE_ID);
		expect(figura.getAttribute('aria-hidden')).toBe('true');
		expect(figura.getAttribute('role')).toBeNull();
		expect(figura.getAttribute('aria-label')).toBeNull();
		expect(document.querySelector('button')).toBeNull();
		expect(document.querySelector('.globo')?.textContent).toContain('Todavía no hay sesiones.');
	});

	it('con snippet pone lo recibido en lugar de Kin', () => {
		const kin = createRawSnippet(() => ({
			render: () => '<span data-prueba="kin"></span>',
		}));
		montar({ kin });
		expect(document.querySelector('[data-prueba="kin"]')).not.toBeNull();
		expect(document.querySelector('[data-figura]')).toBeNull();
	});

	it('sin botón el párrafo lleva el id y un único nodo de texto, sin prefijo ni sr-only', () => {
		montar({ id: 'consejos-descripcion' });
		const parrafo = document.querySelector('.globo p')!;
		expect(parrafo.id).toBe('consejos-descripcion');
		expect(parrafo.childNodes).toHaveLength(1);
		expect(parrafo.firstChild?.nodeType).toBe(Node.TEXT_NODE);
		expect(parrafo.firstChild?.textContent).toBe('Todavía no hay sesiones.');
		expect(parrafo.querySelector('.sr-only')).toBeNull();
		expect(document.getElementById('consejos-descripcion')).toBe(parrafo);
	});

	it('en modo botón encierra a Kin y al globo en un solo control sin párrafos', () => {
		const alTocar = vi.fn();
		montar({ boton: true, nombreBoton: 'Kin: Todavía no hay sesiones.', alTocar });
		const b = document.querySelector('button')!;
		expect(b.getAttribute('aria-label')).toBe('Kin: Todavía no hay sesiones.');
		expect(b.className).toContain('hundirse');
		expect(b.querySelector('[data-figura]')).not.toBeNull();
		expect(b.querySelector('.globo')).not.toBeNull();
		expect(b.querySelectorAll('p, h1, h2, h3')).toHaveLength(0);
		expect(b.querySelector('.globo span:not(.sr-only):not(.cola)')?.tagName).toBe('SPAN');
		expect(b.querySelector('.globo span:not(.sr-only):not(.cola)')?.textContent).toBe(
			'Todavía no hay sesiones.',
		);
		b.click();
		expect(alTocar).toHaveBeenCalledOnce();
	});

	it('con wrap-reverse el globo sube de fila sin cambiar el DOM y la punta baja al apilarse', () => {
		const escena = readFileSync('src/lib/components/KinConGlobo.svelte', 'utf-8');
		const css = escena.match(/\.escena\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		expect(css).toMatch(/flex-wrap:\s*wrap-reverse/);
		expect(css).toMatch(/align-items:\s*flex-start/);
		montar();
		const figura = document.querySelector('.figura')!;
		const burbuja = document.querySelector('.burbuja')!;
		const globo = document.querySelector('.globo')!;
		const contenedor = document.querySelector('.escena')!;
		expect(contenedor.firstElementChild).toBe(figura);
		expect(contenedor.lastElementChild).toBe(burbuja);

		rect(figura, 0, 50);
		rect(burbuja, 10, 80);
		medir!([] as ResizeObserverEntry[], {} as ResizeObserver);
		flushSync();
		expect(globo.className).not.toContain('abajo');

		rect(burbuja, -80, -10);
		medir!([] as ResizeObserverEntry[], {} as ResizeObserver);
		flushSync();
		expect(globo.className).toContain('abajo');
		expect(contenedor.firstElementChild).toBe(figura);
		expect(contenedor.lastElementChild).toBe(burbuja);
	});

	it('la punta no baja del globo que se ve aunque la reserva sea más alta', () => {
		const kin = createRawSnippet(() => ({ render: () => '<svg><circle class="cab"></circle></svg>' }));
		montar({ kin, reserva: ['Una frase mucho más larga.'] });
		const caja = (top: number, height: number) => () => ({ top, height, bottom: top + height }) as DOMRect;
		document.querySelector('.figura')!.getBoundingClientRect = caja(0, 300);
		document.querySelector('.burbuja')!.getBoundingClientRect = caja(0, 250);
		document.querySelector('.globo')!.getBoundingClientRect = caja(0, 100);
		document.querySelector('circle.cab')!.getBoundingClientRect = caja(120, 40);
		medir!([] as ResizeObserverEntry[], {} as ResizeObserver);
		flushSync();
		// 100 de alto menos los 24 del borde redondeado y los 7 de media punta.
		expect((document.querySelector('.globo .cola') as HTMLElement).style.top).toBe('69px');
	});

	it('con «Algunos» los gestos de Kin no se anuncian', async () => {
		localStorage.setItem('kin-anunciar-gestos', 'algunos');
		montar();
		await vi.advanceTimersByTimeAsync(9000);
		flushSync();
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
	});

	it('con «Todos» sin snippet anuncia los movimientos propios de Kin', async () => {
		localStorage.setItem('kin-anunciar-gestos', 'todos');
		montar();
		await vi.advanceTimersByTimeAsync(9000);
		flushSync();
		const gesto = gestoDeId(GESTOS_PIE[0]!)!;
		expect(anunciarPoliteMock).toHaveBeenCalledExactlyOnceWith(M.kin.gestos[gesto]);
	});

	it('con «Todos» y un diálogo modal abierto no anuncia ningún movimiento', async () => {
		localStorage.setItem('kin-anunciar-gestos', 'todos');
		const modal = document.createElement('div');
		modal.setAttribute('aria-modal', 'true');
		document.body.append(modal);
		montar();
		await vi.advanceTimersByTimeAsync(9000);
		flushSync();
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
	});

	it('con «Ninguno» no anuncia ningún movimiento', async () => {
		localStorage.setItem('kin-anunciar-gestos', 'ninguno');
		montar();
		await vi.advanceTimersByTimeAsync(9000);
		flushSync();
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
	});

	it('el botón llega de borde a borde compensando el margen negativo, y su contenido conserva 16 px a cada lado', () => {
		const fuente = readFileSync('src/lib/components/KinConGlobo.svelte', 'utf-8');
		expect(fuente).toMatch(/button\.escena\s*\{\s*width:\s*calc\(100% \+ var\(--spacing\) \* 8\);/);
		montar({ boton: true, nombreBoton: 'Kin: Todavía no hay sesiones.' });
		const b = document.querySelector('button')!;
		expect(b.className).toContain('-mx-4');
		expect(b.className).toContain('px-4');
		expect(fuente).toMatch(/\.burbuja\s*\{[^}]*display:\s*grid/s);
		expect(fuente).toMatch(/\.burbuja\s*\{[^}]*align-items:\s*start/s);
	});

	it('la reserva dibuja cada frase en su propio globo invisible y no cambia el botón', () => {
		const frases = [
			'Una frase corta.',
			'Una frase mucho más larga que marca el alto fijo de la escena.',
			'Otra frase intermedia.',
		];
		montar({ boton: true, nombreBoton: 'Kin: Una frase corta.', reserva: frases });
		const b = document.querySelector('button')!;
		const burbuja = b.querySelector('.burbuja')!;
		const visibles = [...burbuja.children].filter((c) => !c.classList.contains('reserva'));
		expect(visibles).toHaveLength(1);
		expect(visibles[0].textContent).toContain('Todavía no hay sesiones.');
		const reservas = [...burbuja.querySelectorAll('.reserva')];
		expect(reservas.map((r) => r.textContent?.trim())).toEqual(frases);
		for (const r of reservas) {
			expect(r.getAttribute('aria-hidden')).toBe('true');
			expect(r.getAttribute('style')).toContain('visibility: hidden');
			expect(r.querySelector('.globo')).not.toBeNull();
		}
		expect(b.getAttribute('aria-label')).toBe('Kin: Una frase corta.');
	});
});
