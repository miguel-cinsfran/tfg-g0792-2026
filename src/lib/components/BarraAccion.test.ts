// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { mount, unmount, flushSync, createRawSnippet } from 'svelte';
import BarraAccion from './BarraAccion.svelte';

// jsdom no aplica media queries: la condición de pantalla baja se fija
// sobre el texto del componente, no sobre el layout renderizado.
const fuente = readFileSync('src/lib/components/BarraAccion.svelte', 'utf-8');

// jsdom no trae ResizeObserver, que Svelte usa para bind:clientHeight
// (la medición del espaciador). El stub permite disparar la medición cuando
// cambia el alto simulado de la barra.
const observadores: ResizeObserverStub[] = [];

class ResizeObserverStub {
	private objetivos = new Map<Element, ResizeObserverEntry>();

	constructor(private readonly callback: ResizeObserverCallback) {
		observadores.push(this);
	}

	observe(target: Element): void {
		this.objetivos.set(target, { target } as ResizeObserverEntry);
	}

	unobserve(target: Element): void {
		this.objetivos.delete(target);
	}

	disconnect(): void {
		this.objetivos.clear();
	}

	notificar(): void {
		if (this.objetivos.size > 0) {
			this.callback([...this.objetivos.values()], this as unknown as ResizeObserver);
		}
	}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

function snippetBoton(texto: string) {
	return createRawSnippet(() => ({ render: () => `<button>${texto}</button>` }));
}

describe('BarraAccion', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('renderiza la accion primaria dentro de un contenedor con aria-label', () => {
		instancia = mount(BarraAccion, {
			target: document.body,
			props: { primaria: snippetBoton('Continuar') },
		});
		flushSync();

		const region = document.body.querySelector('[role="region"]');
		expect(region).not.toBeNull();
		expect(region?.getAttribute('aria-label')).toBe('Acciones de la pantalla');
	});

	it('no deja un espaciador en el flujo antes de la barra', () => {
		instancia = mount(BarraAccion, {
			target: document.body,
			props: { primaria: snippetBoton('Continuar') },
		});
		flushSync();

		const region = document.body.querySelector('[role="region"]') as HTMLElement;
		expect(region.previousElementSibling).toBeNull();
	});

	it('la region usa posicion fija al pie (bottom-0) y respeta safe-area-inset-bottom', () => {
		instancia = mount(BarraAccion, {
			target: document.body,
			props: { primaria: snippetBoton('Continuar') },
		});
		flushSync();

		const region = document.body.querySelector('[role="region"]');
		const clase = region?.className ?? '';
		// fixed bottom-0 left-0 right-0
		expect(clase).toMatch(/fixed/);
		expect(clase).toMatch(/bottom-0/);
		expect(clase).toMatch(/left-0/);
		expect(clase).toMatch(/right-0/);
		// safe area
		expect(clase).toMatch(/pb-\[env\(safe-area-inset-bottom\)\]/);
		// borde superior + bg surface
		expect(clase).toMatch(/border-t/);
		expect(clase).toMatch(/border-border/);
		expect(clase).toMatch(/bg-surface/);
	});

	it('el contenido interno esta centrado y limitado al max-w-lg', () => {
		instancia = mount(BarraAccion, {
			target: document.body,
			props: { primaria: snippetBoton('Continuar') },
		});
		flushSync();

		const region = document.body.querySelector('[role="region"]') as HTMLElement;
		const contenedor = region.querySelector('div') as HTMLElement;
		expect(contenedor.className).toMatch(/mx-auto/);
		expect(contenedor.className).toMatch(/max-w-lg/);
	});

	it('en ventana baja el aire va fuera de la línea y el relleno interior sigue siendo py-3', () => {
		instancia = mount(BarraAccion, {
			target: document.body,
			props: { primaria: snippetBoton('Continuar') },
		});
		flushSync();

		const region = document.body.querySelector('[role="region"]') as HTMLElement;
		const contenido = region.firstElementChild as HTMLElement;
		expect(region.className).toContain('[@media(max-height:640px)]:mt-4');
		expect(contenido.className).not.toContain('[@media(max-height:640px)]:mt-4');
		expect(contenido.className).toContain('py-3');
		expect(contenido.className).toContain('[@media(max-height:640px)]:px-0');
	});

	it('renderiza la primaria si la secundaria no se provee', () => {
		instancia = mount(BarraAccion, {
			target: document.body,
			props: { primaria: snippetBoton('Continuar') },
		});
		flushSync();

		const botones = document.body.querySelectorAll('button');
		expect(botones.length).toBe(1);
		expect(botones[0].textContent).toBe('Continuar');
	});

	it('renderiza secundaria cuando se provee', () => {
		instancia = mount(BarraAccion, {
			target: document.body,
			props: {
				primaria: snippetBoton('Continuar'),
				secundaria: snippetBoton('Atrás'),
			},
		});
		flushSync();

		const botones = document.body.querySelectorAll('button');
		expect(botones.length).toBe(2);
		expect(botones[0].textContent).toBe('Continuar');
		expect(botones[1].textContent).toBe('Atrás');
	});

	it('la primaria aparece ANTES que la secundaria en orden de lectura (DOM)', () => {
		instancia = mount(BarraAccion, {
			target: document.body,
			props: {
				primaria: snippetBoton('PRIMARIA'),
				secundaria: snippetBoton('SECUNDARIA'),
			},
		});
		flushSync();

		const todos = Array.from(document.body.querySelectorAll('button')).map(
			(b) => b.textContent,
		);
		const idxPrimaria = todos.indexOf('PRIMARIA');
		const idxSecundaria = todos.indexOf('SECUNDARIA');
		expect(idxPrimaria).toBeLessThan(idxSecundaria);
	});
});

describe('BarraAccion (estructural: pantalla baja por altura)', () => {
	// La condición de la media query se declara sobre la ALTURA, nunca
	// sobre la anchura: la barra vuelve al flujo en horizontal y con
	// fuente agrandada, y el vertical queda intacto.
	it('la barra vuelve al flujo con una media query por max-height', () => {
		expect(fuente).toMatch(/\[@media\(max-height:[^)]*\)\]:static/);
		expect(fuente).not.toMatch(/max-width/);
	});

	it('no queda ningun espaciador con altura en el marcado', () => {
		expect(fuente).not.toMatch(/aria-hidden="true"[^>]*style:height/);
	});

	it('la barra conserva position fixed por defecto (caso vertical intacto)', () => {
		expect(fuente).toMatch(/fixed/);
	});

	it('en ventana baja el contenido no lleva relleno lateral y separa 1 rem arriba', () => {
		expect(fuente).toMatch(/\[@media\(max-height:640px\)\]:px-0/);
		expect(fuente).toMatch(/\[@media\(max-height:640px\)\]:mt-4/);
	});
});

describe('BarraAccion (borde por contenido debajo)', () => {
	let instancia: ReturnType<typeof mount>;

	function region(): HTMLElement {
		return document.body.querySelector('[role="region"]') as HTMLElement;
	}

	function fijarVentana(altoDocumento: number, altoVisible: number, scroll: number): void {
		Object.defineProperty(document.documentElement, 'scrollHeight', {
			value: altoDocumento,
			configurable: true,
		});
		Object.defineProperty(window, 'innerHeight', { value: altoVisible, configurable: true });
		Object.defineProperty(window, 'scrollY', { value: scroll, configurable: true });
	}

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		// @ts-expect-error jsdom no expone estos setters: se borra lo fijado.
		delete document.documentElement.scrollHeight;
		// @ts-expect-error jsdom no expone estos setters: se borra lo fijado.
		delete window.innerHeight;
		// @ts-expect-error jsdom no expone estos setters: se borra lo fijado.
		delete window.scrollY;
	});

	it('con contenido por debajo el borde superior usa border-strong', () => {
		fijarVentana(2000, 500, 0);
		instancia = mount(BarraAccion, {
			target: document.body,
			props: { primaria: snippetBoton('Continuar') },
		});
		flushSync();
		window.dispatchEvent(new Event('scroll'));
		flushSync();
		expect(region().classList.contains('border-t-border-strong')).toBe(true);
		expect(region().classList.contains('border-border')).toBe(false);
	});

	it('al llegar al final el borde superior vuelve a border', () => {
		fijarVentana(2000, 500, 0);
		instancia = mount(BarraAccion, {
			target: document.body,
			props: { primaria: snippetBoton('Continuar') },
		});
		flushSync();
		window.dispatchEvent(new Event('scroll'));
		flushSync();
		expect(region().classList.contains('border-t-border-strong')).toBe(true);

		fijarVentana(2000, 500, 1500);
		window.dispatchEvent(new Event('scroll'));
		flushSync();
		expect(region().classList.contains('border-t-border-strong')).toBe(false);
		expect(region().classList.contains('border-border')).toBe(true);
	});
});

describe('BarraAccion (estructural: jerarquia de las acciones)', () => {
	// La primaria flex-1 crece con el espacio sobrante; si la secundaria
	// no puede comprimirse (flex-shrink-0), se queda ancha y la primaria
	// termina más angosta con texto en dos líneas. Con compresión
	// permitida, la primaria nunca queda más chica que la secundaria.
	// El orden del DOM lo sigue fijando el caso renderizado de arriba.
	it('la primaria conserva flex-1 y la secundaria puede comprimirse (sin flex-shrink-0)', () => {
		expect(fuente).toMatch(/flex-1/);
		expect(fuente).not.toMatch(/sm:flex-shrink-0/);
	});

	it('la barra no lleva ninguna sombra', () => {
		expect(fuente).not.toMatch(/box-shadow/);
		expect(fuente).not.toMatch(/sombra-barra/);
	});
});

describe('BarraAccion (alto respecto de la ventana)', () => {
	let instancia: ReturnType<typeof mount> | undefined;
	let altoBarraSimulado = 0;

	function region(): HTMLElement {
		return document.body.querySelector('[role="region"]') as HTMLElement;
	}

	function contenido(): HTMLElement {
		return region().firstElementChild as HTMLElement;
	}

	function fijarVentana(alto: number): void {
		Object.defineProperty(window, 'innerHeight', { value: alto, configurable: true });
	}

	function medirBarra(alto: number): void {
		altoBarraSimulado = alto;
		for (const observador of observadores) observador.notificar();
		flushSync();
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		altoBarraSimulado = 0;
		Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
			configurable: true,
			get: () => altoBarraSimulado,
		});
		fijarVentana(915);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		// @ts-expect-error jsdom no expone este setter: se borra lo fijado.
		delete HTMLElement.prototype.clientHeight;
		// @ts-expect-error jsdom no expone este setter: se borra lo fijado.
		delete window.innerHeight;
		document.documentElement.style.removeProperty('--alto-barra-accion');
	});

	it('por encima del 40 por ciento va en el flujo y no reserva relleno', () => {
		instancia = mount(BarraAccion, {
			target: document.body,
			props: { primaria: snippetBoton('Continuar') },
		});
		flushSync();
		medirBarra(586);

		expect(region().classList.contains('fixed')).toBe(false);
		expect(region().classList.contains('static')).toBe(true);
		expect(contenido().classList.contains('px-0')).toBe(true);
		expect(document.documentElement.style.getPropertyValue('--alto-barra-accion')).toBe('');
		expect(region().getAttribute('aria-label')).toBe('Acciones de la pantalla');
		expect(region().querySelector('button')?.textContent).toBe('Continuar');
	});

	it('justo en el 40 por ciento sigue fija', () => {
		instancia = mount(BarraAccion, {
			target: document.body,
			props: { primaria: snippetBoton('Continuar') },
		});
		flushSync();
		medirBarra(366);

		expect(region().classList.contains('fixed')).toBe(true);
		expect(region().classList.contains('bottom-0')).toBe(true);
		expect(contenido().classList.contains('px-4')).toBe(true);
		expect(document.documentElement.style.getPropertyValue('--alto-barra-accion')).toBe('366px');
	});

	it('por debajo del 40 por ciento sigue fija y publica su alto', () => {
		instancia = mount(BarraAccion, {
			target: document.body,
			props: { primaria: snippetBoton('Continuar') },
		});
		flushSync();
		medirBarra(283);

		expect(region().classList.contains('fixed')).toBe(true);
		expect(contenido().classList.contains('px-4')).toBe(true);
		expect(document.documentElement.style.getPropertyValue('--alto-barra-accion')).toBe('283px');
	});

	it('con la letra normal y tres botones la barra no cambia', () => {
		instancia = mount(BarraAccion, {
			target: document.body,
			props: {
				primaria: snippetBoton('Continuar'),
				secundaria: snippetBoton('Atrás'),
			},
		});
		flushSync();
		medirBarra(229);

		expect(region().classList.contains('fixed')).toBe(true);
		expect(region().classList.contains('bottom-0')).toBe(true);
		expect(region().classList.contains('left-0')).toBe(true);
		expect(region().classList.contains('right-0')).toBe(true);
		expect(contenido().classList.contains('px-4')).toBe(true);
		expect(document.documentElement.style.getPropertyValue('--alto-barra-accion')).toBe('229px');
	});

	it('vuelve a ser fija cuando la barra vuelve a caber o crece la ventana, sin alternar', () => {
		instancia = mount(BarraAccion, {
			target: document.body,
			props: { primaria: snippetBoton('Continuar') },
		});
		flushSync();
		medirBarra(586);
		expect(region().classList.contains('static')).toBe(true);
		expect(document.documentElement.style.getPropertyValue('--alto-barra-accion')).toBe('');

		window.dispatchEvent(new Event('resize'));
		flushSync();
		expect(region().classList.contains('static')).toBe(true);

		medirBarra(283);
		expect(region().classList.contains('fixed')).toBe(true);
		expect(document.documentElement.style.getPropertyValue('--alto-barra-accion')).toBe('283px');

		medirBarra(586);
		fijarVentana(1600);
		window.dispatchEvent(new Event('resize'));
		flushSync();
		expect(region().classList.contains('fixed')).toBe(true);
		expect(document.documentElement.style.getPropertyValue('--alto-barra-accion')).toBe('586px');

		fijarVentana(915);
		window.dispatchEvent(new Event('resize'));
		flushSync();
		expect(region().classList.contains('static')).toBe(true);
	});
});
