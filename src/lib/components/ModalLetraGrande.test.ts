// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { mount, unmount, flushSync, createRawSnippet } from 'svelte';
import EnvolturaModalTest from './EnvolturaModalTest.svelte';
import { M } from '$lib/mensajes/ui';

const contenido = createRawSnippet(() => ({
	render: () => '<span>Contenido del modal</span>',
}));

const fuente = readFileSync('src/lib/components/Modal.svelte', 'utf-8');

function abrirConTitulo(titulo: string): void {
	instancia = mount(EnvolturaModalTest, {
		target: document.body,
		props: { children: contenido, titulo },
	});
	flushSync();
	document.getElementById('btn-abrir-externo')?.click();
	flushSync();
}

function partesVisibles() {
	const dialogo = document.body.querySelector('[role="dialog"]') as HTMLElement;
	const cabecera = dialogo.children[0] as HTMLElement;
	const contenido = cabecera.nextElementSibling as HTMLElement;
	const h2 = cabecera.querySelector('h2') as HTMLElement;
	const cerrar = [...cabecera.querySelectorAll('button')].find(
		(b) => b.getAttribute('aria-label') === M.modal.cerrar,
	) as HTMLButtonElement;
	return { cabecera, h2, cerrar, contenido };
}

let instancia: ReturnType<typeof mount>;

describe('Modal con la letra grande', () => {
	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('con la letra al 200 % y 412 px, el título mantiene sus palabras y el cierre queda a su derecha', () => {
		abrirConTitulo('¿Finalizar sesión ahora?');
		const { cabecera, h2, cerrar } = partesVisibles();

		expect(h2.textContent?.trim()).toBe('¿Finalizar sesión ahora?');
		expect(cabecera.classList.contains('flex-wrap')).toBe(true);
		expect(cabecera.classList.contains('gap-[8px]')).toBe(true);
		expect(cabecera.classList.contains('gap-2')).toBe(false);
		expect(h2.classList.contains('grow')).toBe(true);
		expect(h2.classList.contains('shrink-0')).toBe(true);
		expect(h2.classList.contains('basis-[min-content]')).toBe(true);
		expect(h2.classList.contains('min-w-0')).toBe(true);
		expect(h2.classList.contains('max-w-[calc(100%+1rem)]')).toBe(true);
		expect(h2.classList.contains('break-words')).toBe(true);
		expect(h2.classList.contains('flex-1')).toBe(false);
		expect(h2.classList.contains('min-w-min')).toBe(false);
		expect(h2.classList.contains('shrink')).toBe(false);
		expect(h2.classList.contains('max-w-full')).toBe(false);
		expect(h2.classList.contains('max-w-[calc(100%+8px)]')).toBe(false);
		expect(cerrar.classList.contains('ml-auto')).toBe(true);
		expect(cerrar.classList.contains('shrink-0')).toBe(true);
	});

	it('si la palabra más larga no entra al lado del cierre, este baja a la derecha y la palabra sigue entera', () => {
		abrirConTitulo('Configuración');
		const { cabecera, h2, cerrar } = partesVisibles();

		expect(cabecera.classList.contains('flex-wrap')).toBe(true);
		expect(cabecera.classList.contains('gap-[8px]')).toBe(true);
		expect(cabecera.firstElementChild).toBe(h2);
		expect(cabecera.lastElementChild).toBe(cerrar);
		expect(h2.classList.contains('grow')).toBe(true);
		expect(h2.classList.contains('shrink-0')).toBe(true);
		expect(h2.classList.contains('basis-[min-content]')).toBe(true);
		expect(h2.classList.contains('min-w-0')).toBe(true);
		expect(h2.classList.contains('max-w-[calc(100%+1rem)]')).toBe(true);
		expect(h2.classList.contains('break-words')).toBe(true);
		expect(h2.classList.contains('break-all')).toBe(false);
		expect(h2.classList.contains('min-w-min')).toBe(false);
		expect(cerrar.classList.contains('ml-auto')).toBe(true);
		expect(cerrar.classList.contains('shrink-0')).toBe(true);
		expect(fuente).not.toMatch(/word-break:\s*break-all|hyphens:\s*auto/);
	});

	it('con la letra al 100 % el cierre mide al menos 48 px y no cambia el relleno ni el orden', () => {
		abrirConTitulo('Confirmar');
		const { cabecera, h2, cerrar, contenido } = partesVisibles();

		expect(cerrar.classList.contains('min-h-[min(3rem,64px)]')).toBe(true);
		expect(cerrar.classList.contains('min-w-[min(3rem,64px)]')).toBe(true);
		expect(cerrar.classList.contains('min-h-12')).toBe(false);
		expect(cerrar.classList.contains('min-w-12')).toBe(false);
		expect(cerrar.classList.contains('shrink-0')).toBe(true);
		expect(cabecera.className).toContain('px-6 pt-6 pb-4');
		expect(cabecera.classList.contains('gap-[8px]')).toBe(true);
		expect(cabecera.firstElementChild).toBe(h2);
		expect(cabecera.lastElementChild).toBe(cerrar);
		expect(cabecera.nextElementSibling).toBe(contenido);
		expect(document.activeElement).toBe(h2);
	});

	it('con una palabra larga, el cierre sigue con su nombre y el foco va al título', () => {
		abrirConTitulo('Configuración');

		const h2 = document.body.querySelector('h2') as HTMLElement;
		const cerrar = [...document.body.querySelectorAll('button')].find(
			(b) => b.getAttribute('aria-label') === M.modal.cerrar,
		);
		expect(h2?.textContent?.trim()).toBe('Configuración');
		expect(cerrar, 'botón Cerrar presente').toBeDefined();
		expect(document.activeElement).toBe(h2);
	});
});

describe('Modal: cuando al contenido no le queda lugar', () => {
	let instancia: ReturnType<typeof mount>;

	type Partes = {
		dialogo: HTMLElement;
		cabecera: HTMLElement;
		zona: HTMLElement;
		pie: HTMLElement;
	};

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function abrir(): Partes {
		instancia = mount(EnvolturaModalTest, {
			target: document.body,
			props: { children: contenido, titulo: 'Confirmar' },
		});
		flushSync();
		document.getElementById('btn-abrir-externo')?.click();
		flushSync();
		const dialogo = document.querySelector('[role="dialog"]') as HTMLElement;
		return {
			dialogo,
			cabecera: dialogo.children[0] as HTMLElement,
			zona: dialogo.children[1] as HTMLElement,
			pie: dialogo.children[2] as HTMLElement,
		};
	}

	function medir(
		partes: Partes,
		altoDialogo: number,
		altoCabecera: number,
		altoPie: number,
		contenidoVisible: number,
		altoContenido: number,
	): void {
		Object.defineProperty(partes.dialogo, 'clientHeight', { value: altoDialogo, configurable: true });
		Object.defineProperty(partes.cabecera, 'offsetHeight', { value: altoCabecera, configurable: true });
		Object.defineProperty(partes.pie, 'offsetHeight', { value: altoPie, configurable: true });
		Object.defineProperty(partes.zona, 'clientHeight', { value: contenidoVisible, configurable: true });
		Object.defineProperty(partes.zona, 'scrollHeight', { value: altoContenido, configurable: true });
		window.dispatchEvent(new Event('resize'));
		flushSync();
	}

	it('apretado: se desplaza el diálogo entero y el pie no lleva raya', () => {
		const partes = abrir();
		medir(partes, 600, 250, 200, 150, 500);

		expect(partes.dialogo.className).toContain('overflow-y-auto');
		expect(partes.dialogo.className).not.toContain('overflow-hidden');
		expect(partes.zona.className).not.toContain('overflow-y-auto');
		expect(partes.zona.className).not.toContain('min-h-0');
		expect(partes.zona.className).toContain('shrink-0');
		expect(partes.zona.getAttribute('tabindex')).toBeNull();
		expect(partes.pie.className).not.toContain('border-t');
	});

	it('sin apretado, con desborde, la zona sigue desplazándose y el pie queda visible', () => {
		const partes = abrir();
		medir(partes, 600, 100, 100, 400, 500);

		expect(partes.dialogo.className).toContain('overflow-hidden');
		expect(partes.dialogo.className).not.toContain('overflow-y-auto');
		expect(partes.zona.className).toContain('overflow-y-auto');
		expect(partes.zona.className).toContain('min-h-0');
		expect(partes.zona.getAttribute('tabindex')).toBe('0');
		expect(partes.pie.className).toContain('border-t');
	});

	it('al redimensionar se pasa de holgado a apretado y vuelve', () => {
		const partes = abrir();
		medir(partes, 600, 100, 100, 400, 500);
		expect(partes.dialogo.className).toContain('overflow-hidden');

		medir(partes, 600, 350, 100, 150, 500);
		expect(partes.dialogo.className).toContain('overflow-y-auto');
		expect(partes.zona.getAttribute('tabindex')).toBeNull();

		medir(partes, 600, 100, 100, 400, 500);
		expect(partes.dialogo.className).toContain('overflow-hidden');
		expect(partes.zona.getAttribute('tabindex')).toBe('0');
	});
});
