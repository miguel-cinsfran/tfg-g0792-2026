// @vitest-environment jsdom
//
// Página /config/pantalla: aspecto y los dos interruptores de consejos.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaPantalla from './+page.svelte';
import { M } from '$lib/mensajes/ui';

vi.mock('$app/navigation', () => ({
	goto: () => {}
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
	const matchMediaOriginal = window.matchMedia;

	beforeEach(() => {
		document.body.innerHTML = '';
		instalarRegiones();
		localStorage.clear();
		document.documentElement.removeAttribute('data-movimiento');
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		window.matchMedia = matchMediaOriginal;
	});

	function filaAnimaciones(): HTMLButtonElement {
		return [...document.querySelectorAll('button.fila-configuracion')].find((b) =>
			(b.getAttribute('aria-label') ?? '').startsWith(
				M.configuracion.indice.quitarAnimaciones.titulo
			)
		) as HTMLButtonElement;
	}

	it('tiene h1 Pantalla, la fila de aspecto y los dos interruptores', () => {
		instancia = mount(PaginaPantalla, { target: document.body });
		flushSync();

		expect(document.querySelector('h1')?.textContent).toBe(M.configuracion.indice.pantalla.titulo);
		const texto = document.body.textContent ?? '';
		expect(texto).toContain(M.configuracion.aspecto.titulo);
		expect(texto).toContain(M.configuracion.indice.consejos.mostrar);
		expect(texto).toContain(M.configuracion.indice.consejos.anunciar);
	});

	it('la fila de aspecto se oye en una sola parada con dos puntos', () => {
		instancia = mount(PaginaPantalla, { target: document.body });
		flushSync();

		const fila = [...document.querySelectorAll('button.fila-configuracion')].find((b) =>
			(b.textContent ?? '').includes(M.configuracion.aspecto.titulo)
		) as HTMLButtonElement;
		expect(fila.getAttribute('aria-label')).toBe('Aspecto: Predeterminado del sistema');
	});

	it('al alternar consejos cambia el anuncio', async () => {
		instancia = mount(PaginaPantalla, { target: document.body });
		flushSync();

		const fila = [...document.querySelectorAll('button.fila-configuracion')].find((b) =>
			(b.getAttribute('aria-label') ?? '').startsWith(M.configuracion.indice.consejos.mostrar)
		) as HTMLButtonElement;
		expect(fila).not.toBeUndefined();
		const antes = fila.getAttribute('aria-label');
		fila.click();
		flushSync();

		await vi.waitFor(() => {
			expect(fila.getAttribute('aria-label')).not.toBe(antes);
		});
	});

	it('Quitar animaciones cambia, guarda y avisa en los dos sentidos', async () => {
		const textos = M.configuracion.indice.quitarAnimaciones;
		instancia = mount(PaginaPantalla, { target: document.body });
		flushSync();

		const fila = filaAnimaciones();
		expect(fila).not.toBeUndefined();
		expect(fila.getAttribute('aria-label')).toBe(textos.estado.desactivado);
		expect(localStorage.getItem('quitar-animaciones')).toBeNull();

		fila.click();
		flushSync();
		await vi.waitFor(() => {
			expect(document.getElementById('live-polite')?.textContent).toBe(textos.aviso.activado);
		});
		expect(localStorage.getItem('quitar-animaciones')).toBe('1');
		expect(fila.getAttribute('aria-label')).toBe(textos.estado.activado);
		expect(document.documentElement.getAttribute('data-movimiento')).toBe('quieto');

		fila.click();
		flushSync();
		await vi.waitFor(() => {
			expect(document.getElementById('live-polite')?.textContent).toBe(textos.aviso.desactivado);
		});
		expect(localStorage.getItem('quitar-animaciones')).toBe('0');
		expect(fila.getAttribute('aria-label')).toBe(textos.estado.desactivado);
		expect(document.documentElement.getAttribute('data-movimiento')).toBe('activo');
	});

	it('con el telefono reduciendo, la fila lo dice y tocarla no cambia nada', async () => {
		window.matchMedia = ((consulta: string) => ({
			matches: consulta.includes('prefers-reduced-motion'),
			media: consulta,
			addEventListener: () => {},
			removeEventListener: () => {},
			dispatchEvent: () => false
		})) as unknown as typeof window.matchMedia;
		const textos = M.configuracion.indice.quitarAnimaciones;

		instancia = mount(PaginaPantalla, { target: document.body });
		flushSync();

		const fila = filaAnimaciones();
		expect(fila.getAttribute('aria-label')).toBe(textos.estado.enTelefono);
		expect(fila.textContent).toContain(M.configuracion.indice.estado.enTelefono);

		fila.click();
		flushSync();
		await vi.waitFor(() => {
			expect(document.getElementById('live-polite')?.textContent).toBe(textos.aviso.enTelefono);
		});
		expect(localStorage.getItem('quitar-animaciones')).toBeNull();
		expect(fila.getAttribute('aria-label')).toBe(textos.estado.enTelefono);
	});
});
