// @vitest-environment jsdom
//
// Pantalla de recuperación al empezar: se monta con ImportarRespaldo real
// para comprobar el recorrido completo, desde elegir el archivo hasta volver
// a Inicio con los datos recuperados, y el Atrás que no toca ningún dato.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import { M } from '$lib/mensajes/ui';
import PaginaRecuperar from './+page.svelte';

const mocks = vi.hoisted(() => ({
	goto: vi.fn(),
	importarDatos: vi.fn(),
	descartar: vi.fn(),
	avisar: vi.fn(),
	sonar: vi.fn()
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => mocks.goto(...args)
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta
}));

vi.mock('$lib/importar/importar', () => ({
	importarDatos: (...args: unknown[]) => mocks.importarDatos(...args)
}));

vi.mock('$lib/stores/sesion.svelte', () => ({
	descartar: () => mocks.descartar()
}));

vi.mock('$lib/a11y/avisar.svelte', () => ({
	avisar: (...args: unknown[]) => mocks.avisar(...args)
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => mocks.sonar(...args)
}));

function instalarSetearArchivos(input: HTMLInputElement): (file: File | null) => void {
	let archivos: File[] | null = null;
	Object.defineProperty(input, 'files', {
		get: () => archivos,
		set: (v: FileList | File[] | null) => {
			archivos = v === null ? null : Array.from(v as ArrayLike<File>);
		},
		configurable: true
	});
	return (file) => {
		(input as unknown as { files: File[] | null }).files = file ? [file] : null;
		input.dispatchEvent(new Event('change', { bubbles: true }));
	};
}

describe('Pantalla de recuperar copia de seguridad', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		for (const fn of Object.values(mocks)) fn.mockReset();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function botonCon(texto: string): HTMLButtonElement {
		const boton = [...document.body.querySelectorAll('button')].find(
			(b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === texto
		);
		if (!boton) throw new Error(`No hay botón "${texto}"`);
		return boton as HTMLButtonElement;
	}

	it('enfoca el título y sigue el orden Atrás, título, explicación, archivo y botón primario', () => {
		instancia = mount(PaginaRecuperar, { target: document.body });
		flushSync();

		const h1 = document.body.querySelector('h1');
		expect(h1?.textContent?.trim()).toBe('Recuperar tu copia de seguridad');
		expect(h1).toBe(document.activeElement);

		const explicacion = [...document.body.querySelectorAll('p')].find(
			(p) => p.textContent?.trim() === M.onboarding.disclaimer.respaldoCuerpo
		);
		expect(explicacion).toBeDefined();

		const input = document.body.querySelector('input[type="file"]');
		const boton = botonCon('Recuperar mis datos');
		expect(input).not.toBeNull();
		expect(boton.classList.contains('bg-accion')).toBe(true);
		expect(document.body.querySelector('input[type="checkbox"]')).toBeNull();
		expect(document.body.textContent).not.toContain('Paso 1 de 10');

		const elementos = [...document.body.querySelectorAll('button, h1, p, input[type="file"]')];
		expect(elementos.indexOf(botonCon('Atrás'))).toBeLessThan(elementos.indexOf(h1 as Element));
		expect(elementos.indexOf(h1 as Element)).toBeLessThan(elementos.indexOf(explicacion as Element));
		expect(elementos.indexOf(explicacion as Element)).toBeLessThan(elementos.indexOf(input as Element));
		expect(elementos.indexOf(input as Element)).toBeLessThan(elementos.indexOf(boton));
	});

	it('al importar un archivo válido navega a Inicio con invalidateAll y sin exigir la casilla', async () => {
		mocks.importarDatos.mockResolvedValueOnce(undefined);
		instancia = mount(PaginaRecuperar, { target: document.body });
		flushSync();

		const input = document.body.querySelector('input[type="file"]') as HTMLInputElement;
		const setArchivos = instalarSetearArchivos(input);
		const json = JSON.stringify({
			version: 1,
			perfil: { disclaimer_aceptado: true },
			estado_ejercicios: [],
			sesiones: [],
			historial_dolor: []
		});
		setArchivos(new File([json], 'respaldo.json', { type: 'application/json' }));
		flushSync();

		botonCon('Recuperar mis datos').click();
		for (let i = 0; i < 10; i++) await Promise.resolve();
		flushSync();

		expect(mocks.importarDatos).toHaveBeenCalledOnce();
		expect(mocks.descartar).toHaveBeenCalledOnce();
		expect(mocks.avisar).toHaveBeenCalledWith('Datos importados', 'exito');
		expect(mocks.goto).toHaveBeenCalledWith('/', { invalidateAll: true });
	});

	it('Atrás vuelve al aviso médico sin importar ni cambiar ningún dato', () => {
		instancia = mount(PaginaRecuperar, { target: document.body });
		flushSync();

		botonCon('Atrás').click();
		flushSync();

		expect(mocks.goto).toHaveBeenCalledWith('/onboarding/disclaimer');
		expect(mocks.importarDatos).not.toHaveBeenCalled();
		expect(mocks.descartar).not.toHaveBeenCalled();
	});
});
