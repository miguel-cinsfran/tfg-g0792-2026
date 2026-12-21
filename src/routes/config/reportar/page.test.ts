// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaReportar from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { mensajePara } from '$lib/errores/mensajes';
import { CLAVE_REGISTRO, leerErrores } from '$lib/errores/registro';
import { reiniciarVolver, obtenerVolver } from '$lib/navegacion/atras-pantalla';

const R = M.configuracion.reportar;

const { compartirMock, gotoMock, avisarMock } = vi.hoisted(() => ({
	compartirMock: vi.fn(),
	gotoMock: vi.fn(),
	avisarMock: vi.fn(),
}));

vi.mock('$lib/importar/compartir', () => ({
	manejarCompartirReporte: (...args: unknown[]) => compartirMock(...args),
}));
vi.mock('$app/navigation', () => ({ goto: (...args: unknown[]) => gotoMock(...args) }));
vi.mock('$app/paths', () => ({ resolve: (ruta: string) => ruta }));
vi.mock('$lib/a11y/avisar.svelte', () => ({ avisar: (...args: unknown[]) => avisarMock(...args) }));
vi.mock('$lib/sonido/reproducir', () => ({ sonar: () => {} }));

const ERROR_GUARDADO = {
	fecha: '2026-12-16T12:00:00.000Z',
	version: '0.13.0',
	codigo: 'ERR-DB-READ',
	ruta: '/progreso',
	nombre: 'Error',
	pila: ['at leer (perfil.ts:12:20)'],
};

describe('Pantalla Reportar un problema', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		localStorage.setItem(CLAVE_REGISTRO, JSON.stringify([ERROR_GUARDADO]));
		compartirMock.mockReset();
		gotoMock.mockReset();
		avisarMock.mockReset();
		reiniciarVolver();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		reiniciarVolver();
	});

	it('entra con el foco en el título y el orden es el del contrato', () => {
		instancia = mount(PaginaReportar, { target: document.body });
		flushSync();

		expect(document.activeElement).toBe(document.body.querySelector('h1'));
		const texto = document.body.textContent ?? '';
		const indice = (s: string) => texto.indexOf(s);
		const orden = [
			R.titulo,
			R.explicacion,
			R.campo,
			R.botonCompartir,
			R.encabezado,
		].map(indice);
		expect(orden.every((n, i) => n >= 0 && (i === 0 || n > orden[i - 1]))).toBe(true);
		expect(document.body.querySelector('label')?.getAttribute('for')).toBe('reporte-que-paso');
		expect(document.body.querySelector('textarea')?.id).toBe('reporte-que-paso');
	});

	it('el rótulo del campo es de bloque y deja 6 px hasta el campo', () => {
		instancia = mount(PaginaReportar, { target: document.body });
		flushSync();

		const etiqueta = document.body.querySelector('label');
		expect(etiqueta?.classList.contains('block')).toBe(true);
		expect(etiqueta?.classList.contains('mb-1.5')).toBe(true);
	});

	it('el texto cambia al escribir y cada línea es su propio párrafo', () => {
		instancia = mount(PaginaReportar, { target: document.body });
		flushSync();
		const titulo = [...document.querySelectorAll('h2')].find(
			(h) => h.textContent === R.encabezado
		) as HTMLHeadingElement;
		const lineasDelReporte = () => {
			const lineas: string[] = [];
			for (let n = titulo.nextElementSibling; n; n = n.nextElementSibling) {
				if (n.tagName === 'P') lineas.push(n.textContent ?? '');
			}
			return lineas;
		};

		const lineas = lineasDelReporte();
		expect(lineas.length).toBeGreaterThan(1);
		expect(lineas[0]).toBe('Kinalan');
		expect(lineas).toContain('    at leer (perfil.ts:12:20)');
		expect(lineas.every((linea) => !linea.includes('\n'))).toBe(true);
		expect(titulo.closest('[aria-live]')).toBeNull();

		const campo = document.body.querySelector('textarea') as HTMLTextAreaElement;
		campo.value = 'Se trabó al guardar';
		campo.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();

		expect(lineasDelReporte()).toContain('Se trabó al guardar');
		expect(lineasDelReporte()).toContain('Descripción');
	});

	it('comparte el texto completo, conserva el foco y no anuncia éxito', async () => {
		compartirMock.mockResolvedValueOnce(undefined);
		instancia = mount(PaginaReportar, { target: document.body });
		flushSync();
		const boton = [...document.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === R.botonCompartir
		) as HTMLButtonElement;

		boton.focus();
		boton.click();
		for (let i = 0; i < 10; i++) await Promise.resolve();
		flushSync();

		expect(compartirMock).toHaveBeenCalledOnce();
		const [texto, ahora] = compartirMock.mock.calls[0] as [string, number];
		expect(texto).toContain('ERR-DB-READ');
		expect(texto).toContain('Kinalan');
		const titulo = [...document.querySelectorAll('h2')].find(
			(h) => h.textContent === R.encabezado
		) as HTMLHeadingElement;
		const lineas: string[] = [];
		for (let n = titulo.nextElementSibling; n; n = n.nextElementSibling) {
			if (n.tagName === 'P') lineas.push(n.textContent ?? '');
		}
		expect(lineas.join('\n')).toBe(texto);
		expect(typeof ahora).toBe('number');
		expect(avisarMock).not.toHaveBeenCalled();
		expect(document.activeElement).toBe(boton);
	});

	it('si compartir falla avisa, guarda el error y deja el texto en pantalla', async () => {
		compartirMock.mockRejectedValueOnce(new Error('sin permisos'));
		instancia = mount(PaginaReportar, { target: document.body });
		flushSync();
		const boton = [...document.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === R.botonCompartir
		) as HTMLButtonElement;

		boton.focus();
		boton.click();
		for (let i = 0; i < 10; i++) await Promise.resolve();
		flushSync();

		expect(avisarMock).toHaveBeenCalledWith(mensajePara('ERR-INESPERADO'), 'error');
		expect(leerErrores().at(-1)?.codigo).toBe('ERR-INESPERADO');
		expect(document.body.textContent).toContain('ERR-DB-READ');
		expect(document.activeElement).toBe(boton);
	});

	it('Atrás executa el mismo volver de la cabecera', () => {
		instancia = mount(PaginaReportar, { target: document.body });
		flushSync();

		expect(obtenerVolver()).not.toBeNull();
		const atras = document.querySelector('button[aria-label="Atrás"]') as HTMLButtonElement;
		atras.click();
		expect(gotoMock).toHaveBeenCalledWith('/config');
	});
});
