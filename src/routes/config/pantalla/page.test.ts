// @vitest-environment jsdom
//
// Página /config/pantalla: Aspecto y Animaciones, dos filas que abren su
// pantalla. Cada fila se oye en una sola parada con su opción guardada.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaPantalla from './+page.svelte';
import { M } from '$lib/mensajes/ui';

const { navegar, avisar } = vi.hoisted(() => ({
	navegar: vi.fn(),
	avisar: vi.fn()
}));

vi.mock('$app/navigation', () => ({
	goto: navegar
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: () => {}
}));

vi.mock('$lib/a11y/avisar.svelte', () => ({
	avisar: (...args: unknown[]) => avisar(...args)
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
		avisar.mockReset();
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

	it('tiene h1 Pantalla, Aspecto, Animaciones y el interruptor de Kin, en ese orden', () => {
		instancia = mount(PaginaPantalla, { target: document.body });
		flushSync();

		expect(document.querySelector('h1')?.textContent).toBe(M.configuracion.indice.pantalla.titulo);
		const filas = [...document.querySelectorAll('button.fila-configuracion')]
			.map((b) => b.querySelector('span')?.textContent ?? '');
		expect(filas).toEqual([
			M.configuracion.aspecto.titulo,
			M.configuracion.animaciones.titulo,
			M.configuracion.pantalla.mostrarKin
		]);
		expect(document.body.textContent).not.toContain(M.kin.anunciosGestos);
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

	it('«Mostrar a Kin» es un interruptor activado de fábrica que avisa al cambiar sin mover el foco', () => {
		instancia = mount(PaginaPantalla, { target: document.body });
		flushSync();

		const interruptor = document.querySelector<HTMLButtonElement>('[role="switch"]');
		expect(interruptor?.textContent).toContain(M.configuracion.pantalla.mostrarKin);
		expect(interruptor?.getAttribute('aria-checked')).toBe('true');
		expect(interruptor?.querySelector('.text-text-secondary')?.textContent?.trim()).toBe('Activado');
		const focoInicial = document.activeElement;

		interruptor?.click();
		flushSync();

		expect(interruptor?.getAttribute('aria-checked')).toBe('false');
		expect(interruptor?.querySelector('.text-text-secondary')?.textContent?.trim()).toBe('Desactivado');
		expect(localStorage.getItem('mostrar-kin')).toBe('0');
		expect(avisar).toHaveBeenCalledTimes(1);
		expect(avisar).toHaveBeenCalledWith('Kin ya no se muestra en la app', 'exito');
		expect(document.activeElement).toBe(focoInicial);

		interruptor?.click();
		flushSync();

		expect(interruptor?.getAttribute('aria-checked')).toBe('true');
		expect(localStorage.getItem('mostrar-kin')).toBe('1');
		expect(avisar).toHaveBeenCalledTimes(2);
		expect(avisar).toHaveBeenLastCalledWith('Kin se muestra en la app', 'exito');
	});
});
