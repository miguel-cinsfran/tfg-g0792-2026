// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync, createRawSnippet } from 'svelte';
import { readFileSync } from 'node:fs';
import Cabecera from './Cabecera.svelte';

const codigo = readFileSync('src/lib/components/Cabecera.svelte', 'utf-8');

function snippetTitulo(texto: string) {
	return createRawSnippet(() => ({ render: () => `<h1>${texto}</h1>` }));
}

describe('Cabecera', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('el boton de retroceso va inmediatamente antes del h1 en el DOM', () => {
		instancia = mount(Cabecera, {
			target: document.body,
			props: { onclick: () => {}, children: snippetTitulo('Ayuda') },
		});
		flushSync();

		const enOrden = Array.from(document.body.querySelectorAll('button, h1'));
		expect(enOrden.length).toBe(2);
		expect(enOrden[0].tagName).toBe('BUTTON');
		expect(enOrden[1].tagName).toBe('H1');
	});

	it('el aria-label por defecto del boton es "Atrás"', () => {
		instancia = mount(Cabecera, {
			target: document.body,
			props: { onclick: () => {}, children: snippetTitulo('Ayuda') },
		});
		flushSync();

		const boton = document.body.querySelector('button');
		expect(boton?.getAttribute('aria-label')).toBe('Atrás');
	});

	it('pasa la etiqueta al boton de retroceso', () => {
		instancia = mount(Cabecera, {
			target: document.body,
			props: { onclick: () => {}, etiqueta: 'Volver al inicio', children: snippetTitulo('Sesión') },
		});
		flushSync();

		const boton = document.body.querySelector('button');
		expect(boton?.getAttribute('aria-label')).toBe('Volver al inicio');
	});

	it('el click del boton dispara el onclick provisto', () => {
		const fn = vi.fn();
		instancia = mount(Cabecera, {
			target: document.body,
			props: { onclick: fn, children: snippetTitulo('Ayuda') },
		});
		flushSync();

		(document.body.querySelector('button') as HTMLButtonElement).click();
		expect(fn).toHaveBeenCalledOnce();
	});

	it('el h1 de la pantalla se renderiza dentro de la barra', () => {
		instancia = mount(Cabecera, {
			target: document.body,
			props: { onclick: () => {}, children: snippetTitulo('Ayuda') },
		});
		flushSync();

		const h1 = document.body.querySelector('h1');
		expect(h1?.textContent).toBe('Ayuda');
	});
});

// jsdom no mide anchos: la estructura se fija leyendo el componente, como
// en estilos-globales.test.ts. Con la letra al 200 %, el título no ensancha
// la fila: si su palabra más larga no cabe al lado del botón, baja de renglón.
describe('Cabecera - ancho del título con letra agrandada', () => {
	it('la fila envuelve y el h1 crece sin ser un elemento flexible', () => {
		const fila = codigo.match(/<header[^>]*>/)?.[0] ?? '';
		expect(fila).toMatch(/flex-wrap/);

		const estilo = codigo.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
		const h1 = estilo.match(/\.cabecera :global\(h1\)\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		expect(h1).toMatch(/flex:\s*1 1 min-content/);
		expect(h1).toMatch(/min-width:\s*0/);
		expect(h1).toMatch(/max-width:\s*100%/);
		expect(h1).toMatch(/margin:\s*0/);
		expect(h1).toMatch(/padding-top:\s*0\.35rem/);
		expect(h1).not.toMatch(/display:/);
		expect(h1).not.toMatch(/align-items:/);
		expect(h1).not.toMatch(/min-height:/);
	});
});
