// @vitest-environment jsdom
//
// Página /config/pantalla: Aspecto y Animaciones, dos filas que abren su
// pantalla. Cada fila se oye en una sola parada con su opción guardada.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaPantalla from './+page.svelte';
import { M } from '$lib/mensajes/ui';

const navegar = vi.hoisted(() => vi.fn());

vi.mock('$app/navigation', () => ({
	goto: navegar
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: () => {}
}));

function instalarRegiones(): void {
	const polite = document.createElement('div');
	polite.id = 'live-polite';
	document.body.append(polite);
}

describe('Pagina Pantalla', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		instalarRegiones();
		localStorage.clear();
		navegar.mockReset();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function fila(etiqueta: string): HTMLButtonElement {
		const encontrada = [...document.querySelectorAll('button.fila-configuracion')].find((b) =>
			(b.getAttribute('aria-label') ?? '').startsWith(etiqueta)
		);
		expect(encontrada, `existe la fila ${etiqueta}`).not.toBeUndefined();
		return encontrada as HTMLButtonElement;
	}

	it('tiene h1 Pantalla, Aspecto, Animaciones y los anuncios de Kin, en ese orden', () => {
		instancia = mount(PaginaPantalla, { target: document.body });
		flushSync();

		expect(document.querySelector('h1')?.textContent).toBe(M.configuracion.indice.pantalla.titulo);
		const filas = [...document.querySelectorAll('button.fila-configuracion')]
			.map((b) => b.querySelector('span')?.textContent ?? '');
		expect(filas).toEqual([
			M.configuracion.aspecto.titulo,
			M.configuracion.animaciones.titulo,
			M.kin.anunciosGestos
		]);
	});

	it('las dos filas se oyen en una sola parada con nombre y opción guardada', () => {
		instancia = mount(PaginaPantalla, { target: document.body });
		flushSync();

		expect(fila(M.configuracion.aspecto.titulo).getAttribute('aria-label')).toBe(
			'Aspecto: Predeterminado del sistema'
		);
		expect(fila(M.configuracion.animaciones.titulo).getAttribute('aria-label')).toBe(
			'Animaciones: Activadas'
		);
	});

	it('la fila de Animaciones ignora la clave vieja y muestra la opción guardada', () => {
		localStorage.setItem('quitar-animaciones', '1');
		instancia = mount(PaginaPantalla, { target: document.body });
		flushSync();

		expect(fila(M.configuracion.animaciones.titulo).getAttribute('aria-label')).toBe(
			'Animaciones: Activadas'
		);
		unmount(instancia);

		document.body.innerHTML = '';
		localStorage.setItem('animaciones', 'desactivadas');
		instancia = mount(PaginaPantalla, { target: document.body });
		flushSync();
		expect(fila(M.configuracion.animaciones.titulo).getAttribute('aria-label')).toBe(
			'Animaciones: Desactivadas'
		);
	});

	it('tocar Animaciones abre su pantalla y no cambia nada por sí solo', () => {
		instancia = mount(PaginaPantalla, { target: document.body });
		flushSync();

		fila(M.configuracion.animaciones.titulo).click();
		flushSync();

		expect(navegar).toHaveBeenCalledWith('/config/animaciones');
		expect(localStorage.getItem('animaciones')).toBeNull();
	});

	it('el interruptor de los gestos de Kin está activado de fábrica y conmuta', () => {
		instancia = mount(PaginaPantalla, { target: document.body });
		flushSync();
		const interruptor = fila(M.kin.anunciosGestos);

		expect(interruptor.getAttribute('aria-label')).toBe(
			'Anuncios de los gestos de Kin: activados'
		);
		expect(interruptor.querySelector('.text-text-secondary')?.textContent).toBe('Activados');
		expect(interruptor.hasAttribute('aria-pressed')).toBe(false);
		expect(localStorage.getItem('kin-anunciar-gestos')).toBeNull();

		interruptor.click();
		flushSync();
		expect(interruptor.getAttribute('aria-label')).toBe(
			'Anuncios de los gestos de Kin: desactivados'
		);
		expect(interruptor.querySelector('.text-text-secondary')?.textContent).toBe('Desactivados');
		expect(localStorage.getItem('kin-anunciar-gestos')).toBe('0');

		interruptor.click();
		flushSync();
		expect(interruptor.getAttribute('aria-label')).toBe(
			'Anuncios de los gestos de Kin: activados'
		);
		expect(interruptor.querySelector('.text-text-secondary')?.textContent).toBe('Activados');
		expect(localStorage.getItem('kin-anunciar-gestos')).toBe('1');
	});

	it('el interruptor lee al entrar el valor guardado', () => {
		localStorage.setItem('kin-anunciar-gestos', '0');
		instancia = mount(PaginaPantalla, { target: document.body });
		flushSync();

		const interruptor = fila(M.kin.anunciosGestos);
		expect(interruptor.getAttribute('aria-label')).toBe(
			'Anuncios de los gestos de Kin: desactivados'
		);
		expect(interruptor.querySelector('.text-text-secondary')?.textContent).toBe('Desactivados');
	});
});
