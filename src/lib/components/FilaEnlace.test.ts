// @vitest-environment jsdom
//
// La fila que navega decide si pinta botón o enlace y qué lleva al lado
// del título. El nombre accesible sale de la etiqueta o del propio texto.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync, createRawSnippet } from 'svelte';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import FilaEnlace from './FilaEnlace.svelte';
import Calendario from './iconos/Calendario.svelte';

describe('FilaEnlace', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
	});

	it('sin href pinta un botón que llama a onclick y con href un enlace', () => {
		const onclick = vi.fn();
		instancia = mount(FilaEnlace, {
			target: document.body,
			props: { titulo: 'Mi plan', onclick }
		});
		flushSync();

		const boton = document.body.querySelector('button.fila-configuracion');
		expect(boton).not.toBeNull();
		expect(boton?.getAttribute('type')).toBe('button');
		(boton as HTMLButtonElement).click();
		expect(onclick).toHaveBeenCalledOnce();

		unmount(instancia);
		document.body.innerHTML = '';

		instancia = mount(FilaEnlace, {
			target: document.body,
			props: { titulo: 'Buscar actualizaciones', href: 'https://ejemplo.test/app' }
		});
		flushSync();

		const enlace = document.body.querySelector('a.fila-configuracion');
		expect(enlace).not.toBeNull();
		expect(enlace?.getAttribute('href')).toBe('https://ejemplo.test/app');
		expect(document.body.querySelector('button')).toBeNull();
	});

	it('con ícono lo pinta antes del texto y sin ícono solo queda la flecha', () => {
		instancia = mount(FilaEnlace, {
			target: document.body,
			props: { titulo: 'Mi plan', icono: Calendario, onclick: () => {} }
		});
		flushSync();

		const dibujos = document.body.querySelectorAll('svg');
		expect(dibujos).toHaveLength(2);
		expect(dibujos[0].getAttribute('aria-hidden')).toBe('true');
		expect(document.body.querySelector('button')?.textContent?.trim()).toBe('Mi plan');

		unmount(instancia);
		document.body.innerHTML = '';

		instancia = mount(FilaEnlace, {
			target: document.body,
			props: { titulo: 'Mi plan', onclick: () => {} }
		});
		flushSync();
		expect(document.body.querySelectorAll('svg')).toHaveLength(1);
	});

	it('el detalle va en una segunda línea y el valor con tabular-nums si es numérico', () => {
		instancia = mount(FilaEnlace, {
			target: document.body,
			props: {
				titulo: 'Días por semana',
				etiqueta: 'Días por semana: 4',
				detalle: 'Cuatro días',
				valor: '4',
				numerico: true,
				onclick: () => {}
			}
		});
		flushSync();

		const fila = document.body.querySelector('button.fila-configuracion');
		expect(fila?.getAttribute('aria-label')).toBe('Días por semana: 4');
		const lineas = [...(fila?.querySelectorAll('span.block') ?? [])].map((s) => s.textContent?.trim());
		expect(lineas).toEqual(['Días por semana', 'Cuatro días']);
		const valor = [...(fila?.querySelectorAll('span.text-text-secondary') ?? [])].find(
			(s) => s.textContent?.trim() === '4'
		);
		expect(valor?.className).toContain('tabular-nums');
	});

	it('en peligro el título y la flecha van del color de error', () => {
		instancia = mount(FilaEnlace, {
			target: document.body,
			props: { titulo: 'Borrar todo', peligro: true, onclick: () => {} }
		});
		flushSync();

		const fila = document.body.querySelector('button.fila-configuracion');
		expect(fila?.querySelector('span.block')?.className).toContain('text-error');
		const flecha = fila?.querySelector('svg');
		expect(flecha?.getAttribute('class')).toContain('text-error');
	});

	it('el fragmento antes va delante del título y es decorativo', () => {
		const antes = createRawSnippet(() => ({
			render: () => '<div class="w-[18%] max-w-[3rem]" aria-hidden="true"><svg></svg></div>'
		}));
		instancia = mount(FilaEnlace, {
			target: document.body,
			props: {
				titulo: 'Flexión en pared',
				etiqueta: 'Flexión en pared, nivel principiante',
				antes,
				onclick: () => {}
			}
		});
		flushSync();

		const fila = document.body.querySelector('button.fila-configuracion');
		expect(fila?.getAttribute('aria-label')).toBe('Flexión en pared, nivel principiante');
		expect(fila?.firstElementChild?.className).toContain('w-[18%]');
		expect(fila?.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
		expect(fila?.textContent?.trim()).toBe('Flexión en pared');
		expect(fila?.querySelectorAll('svg')).toHaveLength(2);
	});

	it('destacado pone el título en seminegrita y sin destacado no lo pone', () => {
		instancia = mount(FilaEnlace, {
			target: document.body,
			props: { titulo: 'Flexión en pared', destacado: true, onclick: () => {} }
		});
		flushSync();
		expect(document.body.querySelector('span.block')?.className).toContain('font-semibold');

		unmount(instancia);
		document.body.innerHTML = '';

		instancia = mount(FilaEnlace, {
			target: document.body,
			props: { titulo: 'Mi plan', onclick: () => {} }
		});
		flushSync();
		expect(document.body.querySelector('span.block')?.className).not.toContain('font-semibold');
	});

	it('el detalle acepta un fragmento para el estado con color', () => {
		const detalle = createRawSnippet(() => ({
			render: () => '<span><span class="font-bold text-accion">Variante actual</span>, nivel principiante</span>'
		}));
		instancia = mount(FilaEnlace, {
			target: document.body,
			props: { titulo: 'Flexión de rodillas', detalle, onclick: () => {} }
		});
		flushSync();

		const lineas = [...document.body.querySelectorAll('span.block')];
		expect(lineas).toHaveLength(2);
		expect(lineas[1]?.textContent?.trim()).toBe('Variante actual, nivel principiante');
		expect(lineas[1]?.querySelector('.font-bold.text-accion')).not.toBeNull();
	});
});

describe('filas de las rutas', () => {
	function* enlistarSvelte(raiz: string): Generator<string> {
		for (const entrada of readdirSync(raiz)) {
			const completa = join(raiz, entrada);
			if (statSync(completa).isDirectory()) {
				yield* enlistarSvelte(completa);
			} else if (entrada.endsWith('.svelte')) {
				yield completa;
			}
		}
	}

	it('ninguna pantalla de src/routes arma a mano una fila con ChevronDerecha', () => {
		const culpables = [...enlistarSvelte('src/routes')].filter((archivo) =>
			readFileSync(archivo, 'utf-8').includes('ChevronDerecha')
		);
		expect(culpables).toEqual([]);
	});
});
