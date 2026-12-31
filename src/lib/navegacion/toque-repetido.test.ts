// @vitest-environment jsdom

import { describe, it, expect, beforeEach, vi } from 'vitest';

type Modulo = typeof import('./toque-repetido');

let modulo: Modulo;

beforeEach(async () => {
	document.body.innerHTML = '';
	vi.resetModules();
	modulo = await import('./toque-repetido');
});

function elemento(contenedor: Element = document.body): HTMLButtonElement {
	const boton = document.createElement('button');
	boton.type = 'button';
	contenedor.append(boton);
	return boton;
}

function grupo(): HTMLDivElement {
	const div = document.createElement('div');
	div.setAttribute('data-toques-seguidos', '');
	document.body.append(div);
	return div;
}

// Devuelve si el toque llegó al control; el freno va en la ventana, en
// captura, igual que en el marco de la aplicación.
function tocar(
	objetivo: Element,
	tiempo: number,
	opciones: { x?: number; y?: number; detalle?: number } = {},
): boolean {
	const evento = new MouseEvent('click', {
		bubbles: true,
		cancelable: true,
		detail: opciones.detalle ?? 1,
		clientX: opciones.x ?? 10,
		clientY: opciones.y ?? 10,
	});
	Object.defineProperty(evento, 'timeStamp', { value: tiempo });
	let activo = false;
	const alClic = () => {
		activo = true;
	};
	objetivo.addEventListener('click', alClic);
	window.addEventListener('click', modulo.frenarToqueRepetido, {
		capture: true,
		once: true,
	});
	objetivo.dispatchEvent(evento);
	objetivo.removeEventListener('click', alClic);
	return activo;
}

describe('frenarToqueRepetido', () => {
	it('declara el plazo de 500 ms', () => {
		expect(modulo.PLAZO_TOQUE_REPETIDO_MS).toBe(500);
	});

	it('a 499 ms y en el mismo punto frena; a 500 ms deja pasar', () => {
		const boton = elemento();
		expect(tocar(boton, 1000)).toBe(true);
		expect(tocar(boton, 1499)).toBe(false);
		expect(tocar(boton, 1999)).toBe(true);
	});

	it('a 41 píxeles deja pasar aunque pasen menos de 500 ms; a 40 frena', () => {
		const boton = elemento();
		expect(tocar(boton, 1000, { x: 10, y: 10 })).toBe(true);
		expect(tocar(boton, 1100, { x: 50, y: 10 })).toBe(false);
		expect(tocar(boton, 2000, { x: 10, y: 10 })).toBe(true);
		expect(tocar(boton, 2100, { x: 51, y: 10 })).toBe(true);
	});

	it('tres toques a 300 ms dejan pasar solo el primero', () => {
		const boton = elemento();
		expect(tocar(boton, 1000)).toBe(true);
		expect(tocar(boton, 1300)).toBe(false);
		expect(tocar(boton, 1600)).toBe(false);
	});

	it('detail 0 pasa y no mueve el último toque', () => {
		const boton = elemento();
		expect(tocar(boton, 1000)).toBe(true);
		expect(tocar(boton, 1200, { detalle: 0 })).toBe(true);
		expect(tocar(boton, 1600)).toBe(true);
	});

	it('dos clics con el mismo timeStamp pasan y cuentan como un solo toque', () => {
		const boton = elemento();
		const otro = elemento();
		expect(tocar(boton, 1000)).toBe(true);
		expect(tocar(otro, 1000)).toBe(true);
		expect(tocar(otro, 1200)).toBe(false);
	});

	it('dos toques dentro del mismo [data-toques-seguidos] pasan', () => {
		const contenedor = grupo();
		const primero = elemento(contenedor);
		const segundo = elemento(contenedor);
		expect(tocar(primero, 1000)).toBe(true);
		expect(tocar(segundo, 1100)).toBe(true);
	});

	it('uno afuera seguido de otro adentro se frena', () => {
		const contenedor = grupo();
		const adentro = elemento(contenedor);
		const afuera = elemento();
		expect(tocar(afuera, 1000)).toBe(true);
		expect(tocar(adentro, 1100)).toBe(false);
	});
});
