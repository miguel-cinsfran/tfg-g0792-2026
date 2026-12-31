// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import FilaMuestra from './FilaMuestra.svelte';
import { configuracion } from '$lib/mensajes/configuracion';

describe('FilaMuestra', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		const polite = document.createElement('div');
		polite.id = 'live-polite';
		document.body.append(polite);
		const assertive = document.createElement('div');
		assertive.id = 'live-assertive';
		document.body.append(assertive);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('el botón se lee en una sola parada con nombre y cuándo, y el ícono es decorativo', () => {
		const onclick = vi.fn();
		const nombre = 'Caja';
		const detalle = 'Marca la mitad de la repetición.';
		const contenedor = document.createElement('div');
		contenedor.className = 'grupo-filas';
		document.body.append(contenedor);
		instancia = mount(FilaMuestra, {
			target: contenedor,
			props: { nombre, detalle, onclick }
		});
		flushSync();

		const boton = contenedor.querySelector('button');
		expect(boton?.classList.contains('fila-configuracion')).toBe(true);
		expect(boton?.getAttribute('aria-label')).toBe(configuracion.audio.etiquetaFila(nombre, detalle));
		expect(boton?.getAttribute('aria-pressed')).toBeNull();
		expect(boton?.textContent).toContain(nombre);
		expect(boton?.textContent).toContain(detalle);
		expect(boton?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
	});

	it('al tocarlo llama una vez sin cambiar el nombre ni anunciar', () => {
		const onclick = vi.fn();
		instancia = mount(FilaMuestra, {
			target: document.body,
			props: { nombre: 'Volver', detalle: 'Volviste atrás.', onclick }
		});
		flushSync();

		const boton = document.body.querySelector('button');
		const nombreAntes = boton?.getAttribute('aria-label');
		boton?.click();
		flushSync();

		expect(onclick).toHaveBeenCalledTimes(1);
		expect(boton?.getAttribute('aria-label')).toBe(nombreAntes);
		expect(document.getElementById('live-polite')?.textContent).toBe('');
		expect(document.getElementById('live-assertive')?.textContent).toBe('');
	});

	it('sin ícono para las vibraciones, mantiene el mismo nombre accesible', () => {
		instancia = mount(FilaMuestra, {
			target: document.body,
			props: {
				nombre: 'Una vibración larga',
				detalle: 'Empieza o termina una serie.',
				icono: false,
				onclick: () => {}
			}
		});
		flushSync();

		const boton = document.body.querySelector('button');
		expect(boton?.querySelector('svg')).toBeNull();
		expect(boton?.getAttribute('aria-label')).toBe(
			configuracion.audio.etiquetaFila('Una vibración larga', 'Empieza o termina una serie.')
		);
	});
});
