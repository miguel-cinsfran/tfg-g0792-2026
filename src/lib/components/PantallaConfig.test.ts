// @vitest-environment jsdom
//
// Marco común de las pantallas de Configuración: orden del botón y el h1,
// foco inicial, título de la ventana y las dos formas de volver.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync, createRawSnippet } from 'svelte';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import PantallaConfig from './PantallaConfig.svelte';

const estado = vi.hoisted(() => ({
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estado.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estado.sonarMock(...args),
}));

function contenido() {
	return createRawSnippet(() => ({ render: () => '<p>Contenido propio</p>' }));
}

function archivosDeConfig(raiz: string): string[] {
	const encontrados: string[] = [];
	for (const entrada of readdirSync(raiz)) {
		const completa = join(raiz, entrada);
		if (statSync(completa).isDirectory()) {
			encontrados.push(...archivosDeConfig(completa));
		} else if (entrada === '+page.svelte') {
			encontrados.push(completa);
		}
	}
	return encontrados.sort();
}

describe('PantallaConfig', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		document.title = '';
		estado.gotoMock.mockReset();
		estado.sonarMock.mockReset();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('el botón Atrás va antes del h1, enfoca el h1 y pone el título de la ventana', () => {
		instancia = mount(PantallaConfig, {
			target: document.body,
			props: { titulo: 'Aspecto', volverA: '/config/pantalla', children: contenido() },
		});
		flushSync();

		const enOrden = [...document.body.querySelectorAll('button, h1')];
		expect(enOrden.length).toBe(2);
		expect(enOrden[0].tagName).toBe('BUTTON');
		expect(enOrden[0].getAttribute('aria-label')).toBe('Atrás');
		expect(enOrden[1].tagName).toBe('H1');
		expect(enOrden[1].textContent).toBe('Aspecto');
		expect(enOrden[1].getAttribute('tabindex')).toBe('-1');
		expect(document.activeElement).toBe(enOrden[1]);
		expect(document.title).toBe('Aspecto');
		expect(document.body.textContent).toContain('Contenido propio');
	});

	it('acepta idTitulo para nombrar el grupo de opciones con el encabezado', () => {
		instancia = mount(PantallaConfig, {
			target: document.body,
			props: {
				titulo: 'Aspecto',
				idTitulo: 'titulo-aspecto',
				volverA: '/config/pantalla',
				children: contenido(),
			},
		});
		flushSync();

		expect(document.querySelector('h1')?.id).toBe('titulo-aspecto');
	});

	it('con volverA navega a la ruta indicada y suena el retroceso', () => {
		instancia = mount(PantallaConfig, {
			target: document.body,
			props: { titulo: 'Aspecto', volverA: '/config/pantalla', children: contenido() },
		});
		flushSync();

		(document.body.querySelector('button') as HTMLButtonElement).click();
		expect(estado.sonarMock).toHaveBeenCalledWith('navegacion-atras');
		expect(estado.gotoMock).toHaveBeenCalledWith('/config/pantalla');
	});

	it('con alVolver ejecuta la función en vez de navegar', () => {
		const alVolver = vi.fn();
		instancia = mount(PantallaConfig, {
			target: document.body,
			props: { titulo: 'Aspecto', alVolver, children: contenido() },
		});
		flushSync();

		(document.body.querySelector('button') as HTMLButtonElement).click();
		expect(estado.sonarMock).toHaveBeenCalledWith('navegacion-atras');
		expect(alVolver).toHaveBeenCalledOnce();
		expect(estado.gotoMock).not.toHaveBeenCalled();
	});
});

describe('las pantallas de Configuración no escriben el marco por su cuenta', () => {
	it('ninguna +page.svelte de config importa Cabecera y todas usan el marco compartido', () => {
		const paginas = archivosDeConfig('src/routes/config');
		expect(paginas.length).toBe(24);
		for (const ruta of paginas) {
			const codigo = readFileSync(ruta, 'utf-8');
			expect(codigo, `${ruta} no importa Cabecera`).not.toMatch(/Cabecera\.svelte/);
			expect(codigo, `${ruta} no repite <Cabecera`).not.toMatch(/<\s*Cabecera\b/);
			expect(codigo, `${ruta} usa el marco compartido`).toMatch(
				/<\s*(PantallaConfig|ElegirAlInstante|ConfirmarBorrado)\b/
			);
		}
	});
});
