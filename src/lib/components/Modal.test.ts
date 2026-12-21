// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { mount, unmount, flushSync, createRawSnippet } from 'svelte';
import EnvolturaModalTest from './EnvolturaModalTest.svelte';
import EnvolturaModalCondicionalTest from './EnvolturaModalCondicionalTest.svelte';
import { M } from '$lib/mensajes/ui';

const contenidoSnippet = createRawSnippet(() => ({
	render: () => '<span>Contenido del modal</span>',
}));

describe('Modal: animaciones del diálogo', () => {
	const fuente = readFileSync('src/lib/components/Modal.svelte', 'utf-8');
	const estilo = fuente.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';

	it('los keyframes del diálogo solo escalan y funden, sin desplazar', () => {
		for (const nombre of ['dialogo-entrar', 'dialogo-salir']) {
			const bloque = estilo.match(
				new RegExp(`@keyframes ${nombre}\\s*\\{([\\s\\S]*?)\\}`)
			);
			expect(bloque, `keyframes ${nombre}`).not.toBeNull();
			expect(bloque![1], `keyframes ${nombre}`).not.toMatch(/translate/i);
			expect(bloque![1], `keyframes ${nombre}`).toMatch(/scale\(/);
		}
	});
});

describe('Modal', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) {
			unmount(instancia);
		}
	});

	it('al abrir, el foco va al h2', () => {
		// Crear botón externo y enfocarlo
		const botonExterno = document.createElement('button');
		botonExterno.id = 'btn-externo';
		document.body.appendChild(botonExterno);
		botonExterno.focus();

		instancia = mount(EnvolturaModalTest, {
			target: document.body,
			props: { children: contenidoSnippet, titulo: 'Confirmar' },
		});
		flushSync();

		// Hacer clic en el botón externo para abrir el modal
		const btnAbrir = document.getElementById('btn-abrir-externo') as HTMLButtonElement;
		btnAbrir.click();
		flushSync();

		const h2 = document.body.querySelector('h2');
		expect(h2).not.toBeNull();
		// Verificar que el h2 fue enfocado (mover o spy)
		expect(document.activeElement).toBe(h2);
	});

	it('Escape llama alCerrar', () => {
		instancia = mount(EnvolturaModalTest, {
			target: document.body,
			props: { children: contenidoSnippet },
		});
		flushSync();

		// Abrir el modal
		const btnAbrir = document.getElementById('btn-abrir-externo') as HTMLButtonElement;
		btnAbrir.click();
		flushSync();

		// Presionar Escape
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
		flushSync();

		// Verificar que el modal se cerró: el diálogo ya no está en el DOM
		const dialogo = document.body.querySelector('[role="dialog"]');
		expect(dialogo).toBeNull();
	});

	it('Tab desde ultimo focusable envuelve al primero', () => {
		instancia = mount(EnvolturaModalTest, {
			target: document.body,
			props: { children: contenidoSnippet },
		});
		flushSync();

		// Abrir el modal
		const btnAbrir = document.getElementById('btn-abrir-externo') as HTMLButtonElement;
		btnAbrir.click();
		flushSync();

		const dialogo = document.body.querySelector('[role="dialog"]') as HTMLElement;
		const focusables = dialogo.querySelectorAll<HTMLElement>(
			'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
		);
		expect(focusables.length).toBeGreaterThan(0);

		const ultimo = focusables[focusables.length - 1];
		ultimo.focus();
		flushSync();

		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
		flushSync();

		expect(document.activeElement).toBe(focusables[0]);
	});

	it('Shift+Tab desde el primer focusable envuelve al ultimo', () => {
		instancia = mount(EnvolturaModalTest, {
			target: document.body,
			props: { children: contenidoSnippet },
		});
		flushSync();

		const btnAbrir = document.getElementById('btn-abrir-externo') as HTMLButtonElement;
		btnAbrir.click();
		flushSync();

		const dialogo = document.body.querySelector('[role="dialog"]') as HTMLElement;
		const focusables = dialogo.querySelectorAll<HTMLElement>(
			'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
		);
		focusables[0].focus();
		flushSync();

		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true }));
		flushSync();

		expect(document.activeElement).toBe(focusables[focusables.length - 1]);
	});

	it('Tab con el foco en el h2 va al primer focusable', () => {
		instancia = mount(EnvolturaModalTest, {
			target: document.body,
			props: { children: contenidoSnippet },
		});
		flushSync();

		const btnAbrir = document.getElementById('btn-abrir-externo') as HTMLButtonElement;
		btnAbrir.click();
		flushSync();

		// Al abrir, el foco quedó en el h2 (tabindex -1, fuera de la lista
		// de focusables): Tab debe entrar al primer focusable del diálogo.
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
		flushSync();

		const dialogo = document.body.querySelector('[role="dialog"]') as HTMLElement;
		const focusables = dialogo.querySelectorAll<HTMLElement>(
			'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
		);
		expect(document.activeElement).toBe(focusables[0]);
	});

	it('al cerrar, restaura el foco al elemento previo', () => {
		// Montar la envoltura
		instancia = mount(EnvolturaModalTest, {
			target: document.body,
			props: { children: contenidoSnippet },
		});
		flushSync();

		// Enfocar el botón externo (que es parte del wrapper)
		const btnAbrir = document.getElementById('btn-abrir-externo') as HTMLButtonElement;
		btnAbrir.focus();
		flushSync();

		// Abrir el modal
		btnAbrir.click();
		flushSync();

		// Cerrar el modal con Escape
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
		flushSync();

		expect(document.activeElement).toBe(btnAbrir);
	});

	it('sin acciones, dos cierres con nombres accesibles distintos', () => {
		instancia = mount(EnvolturaModalTest, {
			target: document.body,
			props: { children: contenidoSnippet },
		});
		flushSync();

		const btnAbrir = document.getElementById('btn-abrir-externo') as HTMLButtonElement;
		btnAbrir.click();
		flushSync();

		const botones = Array.from(document.body.querySelectorAll('button'));
		const cerrar = botones.find((b) => b.getAttribute('aria-label') === M.modal.cerrar);
		const volver = botones.find((b) => b.textContent?.trim() === M.modal.volver);
		expect(cerrar, 'cierre del encabezado con M.modal.cerrar').toBeDefined();
		expect(volver, 'cierre inferior por defecto con M.modal.volver').toBeDefined();
		expect(M.modal.cerrar).not.toBe(M.modal.volver);
		expect(cerrar).not.toBe(volver);
	});

	it('el cierre del encabezado llama alCerrar', () => {
		instancia = mount(EnvolturaModalTest, {
			target: document.body,
			props: { children: contenidoSnippet },
		});
		flushSync();

		const btnAbrir = document.getElementById('btn-abrir-externo') as HTMLButtonElement;
		btnAbrir.click();
		flushSync();

		const cerrar = Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.getAttribute('aria-label') === M.modal.cerrar,
		) as HTMLButtonElement;
		expect(cerrar).toBeDefined();
		cerrar.click();
		flushSync();

		expect(document.body.querySelector('[role="dialog"]')).toBeNull();
	});
});

describe('Modal: zona con desplazamiento enfocable con teclado (WCAG 2.1.1)', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) {
			unmount(instancia);
		}
	});

	function abrirConTitulo(titulo: string): HTMLElement {
		instancia = mount(EnvolturaModalTest, {
			target: document.body,
			props: { children: contenidoSnippet, titulo },
		});
		flushSync();

		const btnAbrir = document.getElementById('btn-abrir-externo') as HTMLButtonElement;
		btnAbrir.click();
		flushSync();

		return document.body.querySelector('[role="dialog"]') as HTMLElement;
	}

	it.each([['Cómo se hace'], ['Elige los días']])(
		'con título "%s" y contenido que desborda, la zona es enfocable y no lleva nombre',
		(titulo) => {
			const dialogo = abrirConTitulo(titulo);
			const zona = dialogo.querySelector('div.overflow-y-auto') as HTMLElement | null;
			expect(zona, 'zona con desplazamiento del Modal').not.toBeNull();
			Object.defineProperty(zona, 'scrollHeight', { value: 500, configurable: true });
			Object.defineProperty(zona, 'clientHeight', { value: 200, configurable: true });
			window.dispatchEvent(new Event('resize'));
			flushSync();
			expect(zona?.getAttribute('tabindex')).toBe('0');
			expect(zona?.getAttribute('role')).toBeNull();
			expect(zona?.getAttribute('aria-labelledby')).toBeNull();
			zona?.focus();
			expect(document.activeElement).toBe(zona);
		}
	);

	it('el cuerpo desplazable puede achicarse dentro de la columna del diálogo', () => {
		const dialogo = abrirConTitulo('Elige los días');
		const zona = dialogo.querySelector('div.overflow-y-auto') as HTMLElement | null;
		expect(zona, 'zona con desplazamiento del Modal').not.toBeNull();
		expect(zona?.className).toContain('min-h-0');
	});

	it('sin desborde, la zona no lleva tabindex', () => {
		const dialogo = abrirConTitulo('Confirmar');
		const zona = dialogo.querySelector('div.overflow-y-auto') as HTMLElement | null;
		expect(zona, 'zona con desplazamiento del Modal').not.toBeNull();
		Object.defineProperty(zona, 'scrollHeight', { value: 200, configurable: true });
		Object.defineProperty(zona, 'clientHeight', { value: 200, configurable: true });
		window.dispatchEvent(new Event('resize'));
		flushSync();
		expect(zona?.getAttribute('tabindex')).toBeNull();
		expect(zona?.getAttribute('role')).toBeNull();
		expect(zona?.getAttribute('aria-labelledby')).toBeNull();
	});

	it('con el modal abierto, el fondo queda inerte salvo las regiones vivas', () => {
		instancia = mount(EnvolturaModalTest, {
			target: document.body,
			props: { children: contenidoSnippet },
		});
		flushSync();

		const viva = document.createElement('div');
		viva.setAttribute('aria-live', 'polite');
		document.body.appendChild(viva);

		const btnAbrir = document.getElementById('btn-abrir-externo') as HTMLButtonElement;
		btnAbrir.click();
		flushSync();

		expect(btnAbrir.hasAttribute('inert')).toBe(true);
		expect(viva.hasAttribute('inert')).toBe(false);
	});

	it('al cerrar, el fondo vuelve y lo previo inerte sigue inerte', () => {
		instancia = mount(EnvolturaModalTest, {
			target: document.body,
			props: { children: contenidoSnippet },
		});
		flushSync();

		const viva = document.createElement('div');
		viva.setAttribute('aria-live', 'polite');
		document.body.appendChild(viva);

		const previo = document.createElement('button');
		previo.id = 'btn-previo-inerte';
		previo.setAttribute('inert', '');
		document.body.appendChild(previo);

		const btnAbrir = document.getElementById('btn-abrir-externo') as HTMLButtonElement;
		btnAbrir.click();
		flushSync();
		expect(btnAbrir.hasAttribute('inert')).toBe(true);

		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
		flushSync();

		expect(btnAbrir.hasAttribute('inert')).toBe(false);
		expect(viva.hasAttribute('inert')).toBe(false);
		expect(previo.hasAttribute('inert')).toBe(true);
	});
});

describe('Modal montado dentro de un {#if} (como en produccion)', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) {
			unmount(instancia);
		}
	});

	it('al cerrar, restaura el foco al boton que lo abrio', () => {
		instancia = mount(EnvolturaModalCondicionalTest, {
			target: document.body,
			props: { children: contenidoSnippet },
		});
		flushSync();

		const btnAbrir = document.getElementById('btn-abrir-condicional') as HTMLButtonElement;
		btnAbrir.focus();
		flushSync();
		btnAbrir.click();
		flushSync();
		expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();

		// Cerrar con Escape: el {#if} destruye el Modal, no le alcanza
		// la transición de abierto = false.
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
		flushSync();

		expect(document.activeElement).toBe(btnAbrir);
	});

	it('destruido abierto, no deja inert puesto por el modal', () => {
		instancia = mount(EnvolturaModalCondicionalTest, {
			target: document.body,
			props: { children: contenidoSnippet },
		});
		flushSync();

		const btnAbrir = document.getElementById('btn-abrir-condicional') as HTMLButtonElement;
		btnAbrir.click();
		flushSync();
		expect(btnAbrir.hasAttribute('inert')).toBe(true);

		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
		flushSync();

		expect(document.body.querySelector('[role="dialog"]')).toBeNull();
		expect(btnAbrir.hasAttribute('inert')).toBe(false);
		expect(document.body.querySelectorAll('[inert]').length).toBe(0);
	});

	it('con el boton fuera del documento, al cerrar no mueve el foco a ese huerfano', () => {
		instancia = mount(EnvolturaModalCondicionalTest, {
			target: document.body,
			props: { children: contenidoSnippet },
		});
		flushSync();

		const btnAbrir = document.getElementById('btn-abrir-condicional') as HTMLButtonElement;
		btnAbrir.focus();
		flushSync();
		btnAbrir.click();
		flushSync();

		btnAbrir.remove();
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
		flushSync();

		expect(btnAbrir.isConnected).toBe(false);
		expect(document.activeElement).not.toBe(btnAbrir);
	});
});

describe('Modal: marca del pie cuando sigue habiendo contenido', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) {
			unmount(instancia);
		}
	});

	function abrirConAlturaDeContenido(altura: number): HTMLElement {
		instancia = mount(EnvolturaModalTest, {
			target: document.body,
			props: { children: contenidoSnippet, titulo: 'Confirmar' },
		});
		flushSync();

		const btnAbrir = document.getElementById('btn-abrir-externo') as HTMLButtonElement;
		btnAbrir.click();
		flushSync();

		const zona = document.body.querySelector('div.overflow-y-auto') as HTMLElement;
		Object.defineProperty(zona, 'scrollHeight', { value: altura, configurable: true });
		Object.defineProperty(zona, 'clientHeight', { value: 200, configurable: true });
		window.dispatchEvent(new Event('resize'));
		flushSync();

		return zona.nextElementSibling as HTMLElement;
	}

	it('con desborde, el pie lleva el borde superior y ninguna sombra', () => {
		const pie = abrirConAlturaDeContenido(500);
		expect(pie, 'pie del diálogo').not.toBeNull();
		expect(pie.classList.contains('border-t')).toBe(true);
		expect(pie.classList.contains('border-border-strong')).toBe(true);
		expect(pie.classList.contains('sombra-pie-modal')).toBe(false);
	});

	it('sin desborde, el pie no lleva el borde superior', () => {
		const pie = abrirConAlturaDeContenido(200);
		expect(pie, 'pie del diálogo').not.toBeNull();
		expect(pie.classList.contains('border-t')).toBe(false);
		expect(pie.classList.contains('border-border-strong')).toBe(false);
	});
});