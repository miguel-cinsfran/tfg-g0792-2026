// @vitest-environment jsdom
//
// Página /config/animaciones: tres opciones como en Aspecto. Elegir aplica
// al instante, guarda la preferencia y avisa, sin Guardar ni Cancelar.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaAnimaciones from './+page.svelte';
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

type Opcion = 'sistema' | 'activadas' | 'desactivadas';
const matchMediaOriginal = window.matchMedia;
let reduce = false;

function instalarMatchMedia(): void {
	window.matchMedia = ((consulta: string) => ({
		matches: consulta.includes('prefers-reduced-motion') ? reduce : false,
		media: consulta,
		addEventListener: () => {},
		removeEventListener: () => {},
		dispatchEvent: () => false
	})) as unknown as typeof window.matchMedia;
}

function instalarRegiones(): void {
	const polite = document.createElement('div');
	polite.id = 'live-polite';
	document.body.append(polite);
}

function radio(valor: Opcion): HTMLInputElement {
	const input = document.querySelector(`input[value="${valor}"]`);
	expect(input, `existe el radio ${valor}`).not.toBeNull();
	return input as HTMLInputElement;
}

function nombreAccesible(valor: Opcion): string {
	const labels = radio(valor).labels;
	expect(labels?.length, `el radio ${valor} tiene su label`).toBe(1);
	return (labels?.[0].textContent ?? '').replace(/\s+/g, ' ').trim();
}

function elegir(valor: Opcion): void {
	radio(valor).click();
	flushSync();
}

describe('Pagina de configuracion de animaciones', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		instalarRegiones();
		localStorage.clear();
		reduce = false;
		instalarMatchMedia();
		document.documentElement.removeAttribute('data-movimiento');
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		window.matchMedia = matchMediaOriginal;
	});

	it('usa el titulo del contrato en h1, pestana y grupo', () => {
		instancia = mount(PaginaAnimaciones, { target: document.body });
		flushSync();

		expect(document.body.querySelector('h1')?.textContent?.trim()).toBe(
			M.configuracion.animaciones.titulo
		);
		expect(document.title).toBe(M.configuracion.animaciones.titulo);
		expect(document.body.querySelector('fieldset')?.getAttribute('aria-labelledby')).toBe(
			'titulo-animaciones'
		);
		expect(document.body.querySelector('legend')).toBeNull();
	});

	it('ofrece tres opciones en orden, cada una con su etiqueta y su descripcion', () => {
		instancia = mount(PaginaAnimaciones, { target: document.body });
		flushSync();

		const textos = M.configuracion.animaciones;
		expect([...document.querySelectorAll('input[type="radio"]')].map((r) => r.getAttribute('value'))).toEqual([
			'sistema',
			'activadas',
			'desactivadas'
		]);
		expect(nombreAccesible('sistema')).toBe(
			`${textos.sistemaEtiqueta}. ${textos.sistemaDescripcion(false)}`
		);
		expect(nombreAccesible('activadas')).toBe(
			`${textos.activadasEtiqueta}. ${textos.activadasDescripcion}`
		);
		expect(nombreAccesible('desactivadas')).toBe(
			`${textos.desactivadasEtiqueta}. ${textos.desactivadasDescripcion}`
		);
	});

	it('la descripcion de "Predeterminado del sistema" dice el estado del telefono', () => {
		reduce = true;
		instalarMatchMedia();
		instancia = mount(PaginaAnimaciones, { target: document.body });
		flushSync();

		expect(nombreAccesible('sistema')).toBe(
			`${M.configuracion.animaciones.sistemaEtiqueta}. ${M.configuracion.animaciones.sistemaDescripcion(true)}`
		);
		expect(M.configuracion.animaciones.sistemaDescripcion(true)).toContain('quitadas');
	});

	it('elegir "Activadas" mueve la app aunque el telefono reduzca, guarda y avisa', async () => {
		localStorage.setItem('animaciones', 'sistema');
		reduce = true;
		instalarMatchMedia();
		instancia = mount(PaginaAnimaciones, { target: document.body });
		flushSync();

		elegir('activadas');

		await vi.waitFor(() => {
			expect(document.documentElement.getAttribute('data-movimiento')).toBe('activo');
		});
		expect(localStorage.getItem('animaciones')).toBe('activadas');
		await vi.waitFor(() => {
			expect(document.getElementById('live-polite')?.textContent).toBe(
				M.configuracion.animaciones.avisoAplicado(M.configuracion.animaciones.activadasEtiqueta)
			);
		});
	});

	it('elegir "Desactivadas" deja la app quieta, guarda y avisa', async () => {
		instancia = mount(PaginaAnimaciones, { target: document.body });
		flushSync();

		elegir('desactivadas');

		await vi.waitFor(() => {
			expect(document.documentElement.getAttribute('data-movimiento')).toBe('quieto');
		});
		expect(localStorage.getItem('animaciones')).toBe('desactivadas');
		await vi.waitFor(() => {
			expect(document.getElementById('live-polite')?.textContent).toBe(
				M.configuracion.animaciones.avisoAplicado(M.configuracion.animaciones.desactivadasEtiqueta)
			);
		});
	});

	it('elegir "Predeterminado del sistema" deshace la clave vieja en 1', async () => {
		localStorage.setItem('quitar-animaciones', '1');
		instancia = mount(PaginaAnimaciones, { target: document.body });
		flushSync();
		expect(radio('desactivadas').checked).toBe(true);

		elegir('sistema');

		await vi.waitFor(() => {
			expect(document.documentElement.getAttribute('data-movimiento')).toBe('activo');
		});
		expect(localStorage.getItem('animaciones')).toBe('sistema');
		expect(radio('sistema').checked).toBe(true);
		await vi.waitFor(() => {
			expect(document.getElementById('live-polite')?.textContent).toBe(
				M.configuracion.animaciones.avisoAplicado(M.configuracion.animaciones.sistemaEtiqueta)
			);
		});
	});

	it('con "sistema" y el telefono reduciendo la app queda quieta', async () => {
		reduce = true;
		instalarMatchMedia();
		localStorage.setItem('animaciones', 'activadas');
		instancia = mount(PaginaAnimaciones, { target: document.body });
		flushSync();

		elegir('sistema');

		await vi.waitFor(() => {
			expect(document.documentElement.getAttribute('data-movimiento')).toBe('quieto');
		});
		expect(localStorage.getItem('animaciones')).toBe('sistema');
	});

	it('preselecciona la opcion guardada al entrar', () => {
		localStorage.setItem('animaciones', 'activadas');
		instancia = mount(PaginaAnimaciones, { target: document.body });
		flushSync();

		expect(radio('activadas').checked).toBe(true);
	});

	it('no tiene botones Guardar ni Cancelar: elegir ya aplica', () => {
		instancia = mount(PaginaAnimaciones, { target: document.body });
		flushSync();

		const textos = [...document.querySelectorAll('button')].map((b) => (b.textContent ?? '').trim());
		expect(textos).not.toContain(M.configuracion.guardar);
		expect(textos).not.toContain(M.configuracion.cancelar);
	});
});
