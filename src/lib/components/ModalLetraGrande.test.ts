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

let instancia: ReturnType<typeof mount>;

describe('Modal con la letra grande', () => {
	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('el título cede y parte la palabra larga, el cierre nunca se encoge', () => {
		const titulo = fuente.match(/<h2[^>]*>/)?.[0] ?? '';
		const cierre = fuente.match(/<button[^>]*aria-label=\{M\.modal\.cerrar\}[\s\S]*?>/)?.[0] ?? '';

		expect(titulo).toMatch(/\bmin-w-0\b/);
		expect(titulo).toMatch(/\bbreak-words\b/);
		expect(cierre).toMatch(/\bshrink-0\b/);
	});

	it('el texto que entra no se parte a mitad de palabra', () => {
		const titulo = fuente.match(/<h2[^>]*>/)?.[0] ?? '';

		expect(titulo).not.toMatch(/break-all/);
		expect(fuente).not.toMatch(/word-break:\s*break-all|hyphens:\s*auto/);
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
