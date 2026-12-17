// @vitest-environment jsdom
//
// Página /config/tus-datos: exportar, importar y borrar.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaTusDatos from './+page.svelte';
import { M } from '$lib/mensajes/ui';

const estadoMock = vi.hoisted(() => ({
	gotoMock: vi.fn(),
	exportarFalla: false,
	anunciarAssertiveMock: vi.fn()
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args)
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: () => {}
}));

vi.mock('$lib/importar/importar', () => ({
	exportarDatos: async () => {
		if (estadoMock.exportarFalla) throw { code: 'ERR-DB-READ' };
		return { perfil: { nombre: 'Ada' } };
	}
}));

vi.mock('$lib/importar/compartir', () => ({
	manejarExportar: async () => {}
}));

vi.mock('$lib/a11y/live-region', async (importOriginal) => {
	const real = await importOriginal<typeof import('$lib/a11y/live-region')>();
	return {
		...real,
		anunciarAssertive: (mensaje: string) => {
			estadoMock.anunciarAssertiveMock(mensaje);
			real.anunciarAssertive(mensaje);
		}
	};
});

describe('Pagina Tus datos', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		estadoMock.gotoMock.mockReset();
		estadoMock.exportarFalla = false;
		estadoMock.anunciarAssertiveMock.mockReset();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('tiene h1 Tus datos y las tres filas', () => {
		instancia = mount(PaginaTusDatos, { target: document.body });
		flushSync();

		expect(document.querySelector('h1')?.textContent).toBe(M.configuracion.indice.tusDatos.titulo);
		const texto = document.body.textContent ?? '';
		expect(texto).toContain(M.configuracion.indice.tusDatos.exportarTusDatos);
		expect(texto).toContain(M.configuracion.indice.tusDatos.importarDatos);
		expect(texto).toContain(M.configuracion.indice.tusDatos.borrarTodo);
	});

	it('dice que los datos no salen del teléfono', () => {
		instancia = mount(PaginaTusDatos, { target: document.body });
		flushSync();

		expect(document.body.textContent).toContain('Los datos se guardan solo en el teléfono');
	});

	it('importar abre la pagina y borrar abre la suya', () => {
		instancia = mount(PaginaTusDatos, { target: document.body });
		flushSync();

		const importar = [...document.querySelectorAll('button.fila-configuracion')].find((b) =>
			(b.textContent ?? '').includes(M.configuracion.indice.tusDatos.importarDatos)
		) as HTMLButtonElement;
		importar.click();
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/config/importar');

		const borrar = [...document.querySelectorAll('button.fila-configuracion')].find((b) =>
			(b.textContent ?? '').includes(M.configuracion.indice.tusDatos.borrarTodo)
		) as HTMLButtonElement;
		borrar.click();
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/config/borrar');
	});

	it('si exportar falla, el error se muestra y se anuncia una vez', async () => {
		estadoMock.exportarFalla = true;
		instancia = mount(PaginaTusDatos, { target: document.body });
		flushSync();

		const fila = [...document.querySelectorAll('button.fila-configuracion')].find((b) =>
			(b.textContent ?? '').includes(M.configuracion.indice.tusDatos.exportarTusDatos)
		) as HTMLButtonElement;
		fila.click();

		const { mensajePara } = await import('$lib/errores/mensajes');
		const esperado = mensajePara('ERR-DB-READ');
		await vi.waitFor(() => {
			expect([...document.querySelectorAll('p')].some((p) => p.textContent === esperado)).toBe(true);
		});
		expect(estadoMock.anunciarAssertiveMock).toHaveBeenCalledTimes(1);
		expect(estadoMock.anunciarAssertiveMock).toHaveBeenCalledWith(esperado);
	});
});
