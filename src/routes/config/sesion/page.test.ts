// @vitest-environment jsdom
//
// Página /config/sesion: el interruptor de pantalla encendida con su anuncio.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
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
	const assertive = document.createElement('div');
	assertive.id = 'live-assertive';
	document.body.append(polite, assertive);
}

describe('Pagina Sesion', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		instalarRegiones();
		localStorage.clear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('tiene h1 Sesión y el interruptor con su nombre accesible', () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		expect(document.querySelector('h1')?.textContent).toBe(M.configuracion.indice.sesion.titulo);
		const fila = document.querySelector('button.fila-configuracion') as HTMLButtonElement;
		expect(fila.getAttribute('aria-label')).toContain(
			M.configuracion.indice.general.mantenerPantallaEncendida
		);
	});

	it('al alternar cambia el nombre accesible y anuncia', async () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		const fila = document.querySelector('button.fila-configuracion') as HTMLButtonElement;
		const antes = fila.getAttribute('aria-label');
		fila.click();
		flushSync();

		await vi.waitFor(() => {
			expect(fila.getAttribute('aria-label')).not.toBe(antes);
		});
		await vi.waitFor(() => {
			expect(document.getElementById('live-polite')?.textContent?.length).toBeGreaterThan(0);
		});
	});

	it('el grupo Cómo avanza la sesión trae las dos opciones con su descripción', () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		const grupo = document.querySelector('fieldset');
		expect(grupo?.textContent).toContain(M.configuracion.sesion.leyendaModo);
		const radios = [...document.querySelectorAll('input[type="radio"]')] as HTMLInputElement[];
		expect(radios.map((r) => r.value).sort()).toEqual(['automatico', 'manual']);
		const pares: [string, string][] = [
			['manual', M.configuracion.sesion.descripcionManual],
			['automatico', M.configuracion.sesion.descripcionAutomatico],
		];
		for (const [valor, descripcion] of pares) {
			const radio = radios.find((r) => r.value === valor) as HTMLInputElement;
			const idDescripcion = radio.getAttribute('aria-describedby') as string;
			expect(idDescripcion.length).toBeGreaterThan(0);
			expect(document.getElementById(idDescripcion)?.textContent).toBe(descripcion);
		}
	});

	it('el ritmo solo se ve en modo automático', () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		expect(document.body.textContent).not.toContain(M.configuracion.sesion.ritmoTitulo);
		(document.querySelector('input[value="automatico"]') as HTMLInputElement).click();
		flushSync();
		expect(document.body.textContent).toContain(M.configuracion.sesion.ritmoTitulo);
	});

	it('el tiempo para prepararte se ve solo en automático', () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		expect(document.body.textContent).not.toContain(M.configuracion.sesion.preparacionTitulo);
		(document.querySelector('input[value="automatico"]') as HTMLInputElement).click();
		flushSync();
		expect(document.body.textContent).toContain(M.configuracion.sesion.preparacionTitulo);
	});

	it('con 2,5 segundos la frase de ejemplo dura 25 segundos', () => {
		localStorage.setItem('modo-sesion', 'automatico');
		localStorage.setItem('sesion-seg-por-rep', '2.5');
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		expect(document.body.textContent).toContain('2,5 segundos por repetición');
		expect(document.body.textContent).toContain('Una serie de 10 repeticiones dura 25 segundos.');
	});

	it('en el mínimo Más rápido queda deshabilitado y su nombre lo dice', () => {
		localStorage.setItem('modo-sesion', 'automatico');
		localStorage.setItem('sesion-seg-por-rep', '1');
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		const boton = document.querySelector(
			'button[aria-label="Más rápido, ya es el mínimo"]'
		) as HTMLButtonElement;
		expect(boton, 'botón en tope').not.toBeNull();
		expect(boton.getAttribute('aria-disabled')).toBe('true');
	});

	it('en el máximo Más lento queda deshabilitado y su nombre lo dice', () => {
		localStorage.setItem('modo-sesion', 'automatico');
		localStorage.setItem('sesion-seg-por-rep', '8');
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		const boton = document.querySelector(
			'button[aria-label="Más lento, ya es el máximo"]'
		) as HTMLButtonElement;
		expect(boton, 'botón en tope').not.toBeNull();
		expect(boton.getAttribute('aria-disabled')).toBe('true');
	});

	it('elegir Automático guarda el modo y lo anuncia una vez', async () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		(document.querySelector('input[value="automatico"]') as HTMLInputElement).click();
		flushSync();

		expect(localStorage.getItem('modo-sesion')).toBe('automatico');
		await vi.waitFor(() => {
			expect(document.getElementById('live-polite')?.textContent).toBe('Modo: Automático');
		});
	});

	it('Más lento sube los segundos y anuncia el valor con el ejemplo', async () => {
		localStorage.setItem('modo-sesion', 'automatico');
		localStorage.setItem('sesion-seg-por-rep', '2.5');
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		(document.querySelector('button[aria-label="Más lento"]') as HTMLButtonElement).click();
		flushSync();

		expect(localStorage.getItem('sesion-seg-por-rep')).toBe('3');
		await vi.waitFor(() => {
			expect(document.getElementById('live-polite')?.textContent).toBe(
				'3 segundos por repetición. Una serie de 10 repeticiones dura 30 segundos.'
			);
		});
	});

	it('Menos tiempo baja la preparación y anuncia el valor nuevo', async () => {
		localStorage.setItem('modo-sesion', 'automatico');
		localStorage.setItem('sesion-preparacion-seg', '15');
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		(document.querySelector('button[aria-label="Menos tiempo"]') as HTMLButtonElement).click();
		flushSync();

		expect(localStorage.getItem('sesion-preparacion-seg')).toBe('10');
		await vi.waitFor(() => {
			expect(document.getElementById('live-polite')?.textContent).toBe(
				'10 segundos antes de cada ejercicio nuevo'
			);
		});
	});
});
