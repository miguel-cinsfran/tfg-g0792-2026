// @vitest-environment jsdom
//
// Página /config/sesion: el modo, la velocidad de las repeticiones, la
// preparación y el interruptor de pantalla encendida con sus anuncios.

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

function elegir(valor: string): HTMLInputElement {
	const radio = document.querySelector(`input[value="${valor}"]`) as HTMLInputElement;
	radio.focus();
	radio.click();
	flushSync();
	return radio;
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

	it('el grupo Modo de la sesión trae las dos opciones con su descripción', () => {
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		const grupo = document.getElementById('grupo-modo-sesion');
		expect(grupo?.textContent).toContain(M.configuracion.sesion.leyendaModo);
		const radios = [...document.querySelectorAll('input[name^="modo-sesion-"]')] as HTMLInputElement[];
		expect(radios.map((r) => r.value)).toEqual(['manual', 'automatico']);
		const pares: [string, string][] = [
			['manual', M.configuracion.sesion.descripcionManual],
			['automatico', M.configuracion.sesion.descripcionAutomatico],
		];
		for (const [valor, descripcion] of pares) {
			const radio = radios.find((r) => r.value === valor) as HTMLInputElement;
			const idDescripcion = radio.getAttribute('aria-labelledby')?.split(' ')[1] as string;
			expect(idDescripcion.length).toBeGreaterThan(0);
			expect(document.getElementById(idDescripcion)?.textContent).toBe(descripcion);
		}
		expect(M.configuracion.sesion.descripcionAutomatico).toBe(
			'La sesión avanza sin tocar la pantalla. Cada repetición se indica con un sonido y su número, a la velocidad elegida.'
		);
	});

	it('el grupo Velocidad de las repeticiones trae tres opciones con su descripción', () => {
		localStorage.setItem('modo-sesion', 'automatico');
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		const grupo = document.getElementById('grupo-velocidad');
		expect(grupo?.textContent).toContain(M.configuracion.sesion.leyendaVelocidad);
		const radios = [
			...document.querySelectorAll('input[name^="velocidad-repeticiones-"]')
		] as HTMLInputElement[];
		expect(radios.map((r) => r.value)).toEqual(['rapido', 'normal', 'lento']);
		const pares: [string, number][] = [
			['rapido', 2],
			['normal', 3],
			['lento', 4],
		];
		for (const [valor, segundos] of pares) {
			const radio = radios.find((r) => r.value === valor) as HTMLInputElement;
			const idDescripcion = radio.getAttribute('aria-labelledby')?.split(' ')[1] as string;
			expect(idDescripcion.length).toBeGreaterThan(0);
			expect(document.getElementById(idDescripcion)?.textContent).toBe(
				M.configuracion.sesion.descripcionVelocidad(segundos)
			);
		}
		expect(M.configuracion.sesion.descripcionVelocidad(2)).toBe(
			'2 segundos por repetición. Una serie de 10 repeticiones dura 20 segundos.'
		);
		expect(M.configuracion.sesion.descripcionVelocidad(3)).toBe(
			'3 segundos por repetición. Una serie de 10 repeticiones dura 30 segundos.'
		);
		expect(M.configuracion.sesion.descripcionVelocidad(4)).toBe(
			'4 segundos por repetición. Una serie de 10 repeticiones dura 40 segundos.'
		);
	});

	it('en manual no está el grupo de velocidad ni el de preparación', () => {
		localStorage.setItem('modo-sesion', 'manual');
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		expect(document.getElementById('grupo-velocidad')).toBeNull();
		expect(document.getElementById('sec-sesion-preparacion')).toBeNull();
		(document.querySelector('input[value="automatico"]') as HTMLInputElement).click();
		flushSync();
		expect(document.getElementById('grupo-velocidad')).not.toBeNull();
		expect(document.getElementById('sec-sesion-preparacion')).not.toBeNull();
	});

	it('el lector recorre título, modo, velocidad, preparación y pantalla', () => {
		localStorage.setItem('modo-sesion', 'automatico');
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		const elementos = [...document.querySelectorAll('h1, fieldset, h2, button.fila-configuracion')];
		const titulo = document.querySelector('h1') as HTMLElement;
		const modo = document.getElementById('grupo-modo-sesion') as HTMLElement;
		const velocidad = document.getElementById('grupo-velocidad') as HTMLElement;
		const preparacion = document.getElementById('sec-sesion-preparacion') as HTMLElement;
		const pantalla = document.querySelector('button.fila-configuracion') as HTMLElement;
		expect(elementos.indexOf(titulo)).toBeLessThan(elementos.indexOf(modo));
		expect(elementos.indexOf(modo)).toBeLessThan(elementos.indexOf(velocidad));
		expect(elementos.indexOf(velocidad)).toBeLessThan(elementos.indexOf(preparacion));
		expect(elementos.indexOf(preparacion)).toBeLessThan(elementos.indexOf(pantalla));
	});

	it('elegir Lento guarda 4 segundos, avisa una vez y deja el foco en la opción', async () => {
		localStorage.setItem('modo-sesion', 'automatico');
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		const radio = elegir('lento');

		expect(localStorage.getItem('sesion-seg-por-rep')).toBe('4');
		expect(document.activeElement).toBe(radio);
		await vi.waitFor(() => {
			expect(document.getElementById('live-polite')?.textContent).toBe(
				M.configuracion.sesion.avisoVelocidad(M.configuracion.sesion.velocidadLento)
			);
		});
		expect(M.configuracion.sesion.avisoVelocidad('Lento')).toBe('Velocidad: Lento');
	});

	it('entrar con 2,5 guardados marca Normal, no anuncia y no reescribe', async () => {
		localStorage.setItem('modo-sesion', 'automatico');
		localStorage.setItem('sesion-seg-por-rep', '2.5');
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		const normal = document.querySelector('input[value="normal"]') as HTMLInputElement;
		expect(normal.checked).toBe(true);
		expect(localStorage.getItem('sesion-seg-por-rep')).toBe('2.5');
		await new Promise((resolver) => setTimeout(resolver, 80));
		expect(document.getElementById('live-polite')?.textContent).toBe('');
	});

	it('elegir Automático guarda el modo y lo anuncia una vez', async () => {
		localStorage.setItem('modo-sesion', 'manual');
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		elegir('automatico');

		expect(localStorage.getItem('modo-sesion')).toBe('automatico');
		await vi.waitFor(() => {
			expect(document.getElementById('live-polite')?.textContent).toBe('Modo: Automático');
		});
	});

	it.each([
		['manual', false],
		['automático', true]
	])('Mantener la pantalla encendida queda a 32 px del bloque anterior en %s', (_modo, automatico) => {
		if (automatico) localStorage.setItem('modo-sesion', 'automatico');
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		const fila = document.querySelector('button.fila-configuracion') as HTMLElement;
		const contenedor = fila.parentElement as HTMLElement;
		expect(contenedor.className).toContain('mt-8');
		expect(contenedor.className).not.toContain('mt-4');
		const anterior = contenedor.previousElementSibling as HTMLElement;
		expect(anterior.className).not.toMatch(/\bmb-/);
	});

	it('el tiempo de preparación tiene aspecto de rótulo y frase y botones comparten fila', () => {
		localStorage.setItem('modo-sesion', 'automatico');
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();

		const seccion = document.querySelector(
			'section[aria-labelledby="sec-sesion-preparacion"]'
		) as HTMLElement;
		expect(seccion.className).toContain('mt-8');
		const titulo = document.getElementById('sec-sesion-preparacion') as HTMLElement;
		expect(titulo.textContent).toBe(M.configuracion.sesion.preparacionTitulo);
		expect(titulo.className).toContain('font-semibold');
		expect(titulo.className).toContain('text-[1.0625rem]');
		expect(titulo.className).not.toMatch(/text-xl/);

		const fila = seccion.querySelector('.flex.flex-wrap') as HTMLElement;
		expect(fila).not.toBeNull();
		expect(fila.querySelector('p')?.textContent).toMatch(/^\d+ segundos/);
		expect(fila.querySelector('.gap-3')).not.toBeNull();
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
