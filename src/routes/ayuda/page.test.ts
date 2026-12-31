// @vitest-environment jsdom
//
// Índice /ayuda: un h2 por grupo con temas y, bajo cada uno, una fila
// por tema que navega a /ayuda/<id>. Los textos salen de M.ayuda: la
// ruta no duplica ni reformula nada.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaAyuda from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { TOTAL_TEMAS } from '$lib/mensajes/ayuda';

const estadoMock = vi.hoisted(() => ({
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
	avisarMock: vi.fn(),
	de: null as string | null,
}));

vi.mock('$lib/db/consultas', () => ({
	suscribirPerfil: (alRecibir: (perfil: unknown) => void) => {
		alRecibir({ nombre: 'Ana' });
		return () => {};
	},
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string, params?: Record<string, string>) => {
		if (!params) return ruta;
		return ruta.replace('[tema]', params.tema ?? '');
	},
}));

vi.mock('$app/state', () => ({
	page: {
		url: {
			get searchParams() {
				return new URLSearchParams(estadoMock.de === null ? '' : `de=${estadoMock.de}`);
			},
		},
	},
}));

// BotonVolver suena al interactuar; silenciar en tests.
vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args),
}));

vi.mock('$lib/a11y/avisar.svelte', () => ({
	avisar: (...args: unknown[]) => estadoMock.avisarMock(...args),
}));

function gruposVisibles() {
	return M.ayuda.grupos;
}

function filasDeTemas() {
	return [...document.body.querySelectorAll<HTMLButtonElement>('.grupo-filas button[data-tema]')];
}

describe('Índice de ayuda', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.gotoMock.mockReset();
		estadoMock.de = null;
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('un h2 por grupo, en el orden de M.ayuda', () => {
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		const h2s = [...document.body.querySelectorAll('h2')].map((h) => h.textContent);
		expect(h2s).toEqual(gruposVisibles().map((g) => g.titulo));
	});

	it('una fila por tema con el título como nombre accesible', () => {
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		const filas = filasDeTemas();
		const esperados = gruposVisibles().flatMap((g) => g.temas.map((id) => M.ayuda.temas[id].titulo));
		expect(filas.map((f) => f.textContent?.trim())).toEqual(esperados);
		for (const fila of filas) {
			expect(fila.getAttribute('aria-label') ?? fila.textContent?.trim()).toContain(
				M.ayuda.temas[fila.dataset.tema ?? ''].titulo
			);
		}
	});

	it('tocar una fila navega a /ayuda/<id>', () => {
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		const fila = filasDeTemas().find((b) => b.dataset.tema === 'progreso');
		expect(fila, 'fila de progreso presente').not.toBeUndefined();
		fila?.click();
		flushSync();

		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/ayuda/progreso');
	});

	it('con ?de=config la fila conserva el origen en el destino', () => {
		estadoMock.de = 'config';
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		filasDeTemas()[0]?.click();
		flushSync();

		const destino = estadoMock.gotoMock.mock.calls[0]?.[0] as string;
		expect(destino).toContain('/ayuda/');
		expect(destino).toContain('de=config');
	});

	it('un solo h1 con el título', () => {
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		const h1s = document.body.querySelectorAll('h1');
		expect(h1s.length).toBe(1);
		expect(h1s[0].textContent).toBe(M.ayuda.titulo);
	});

	it('diecisiete filas, una por tema del manual', () => {
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		expect(filasDeTemas().length).toBe(TOTAL_TEMAS);
		expect(TOTAL_TEMAS).toBe(17);
	});

	it('abre con Kin en su tarima y el globo que presenta la Ayuda', () => {
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		const imagen = [...document.body.querySelectorAll('[data-figura]')].find((e) =>
			e.getAttribute('aria-hidden') === 'true'
		);
		expect(imagen).toBeTruthy();
		const globo = [...document.body.querySelectorAll('p')].find((p) => p.textContent?.trim() === M.ayuda.globo('Ana'));
		expect(globo).toBeTruthy();
		expect(globo?.textContent).toContain('Ana');
		const tarima = document.body.querySelector('header')?.nextElementSibling;
		expect(tarima?.contains(imagen as Node)).toBe(true);
		expect(tarima?.contains(globo as Node)).toBe(true);
		expect((imagen as Element).compareDocumentPosition(document.body.querySelector('h2') as Node) &
			Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});

	it('la autoría es el último párrafo de la pantalla', () => {
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		const parrafos = [...document.body.querySelectorAll('p')];
		expect(parrafos.length).toBeGreaterThan(0);
		expect(parrafos.at(-1)?.textContent?.trim()).toBe(M.ayuda.autoria);
	});
});

describe('Ayuda: consejos de Kin al final del índice', () => {
	let instancia: ReturnType<typeof mount>;

	function interruptor(): HTMLButtonElement | undefined {
		return [...document.querySelectorAll<HTMLButtonElement>('[role="switch"]')].find(
			(b) => b.textContent?.includes(M.ayuda.interruptorConsejos.nombre)
		);
	}

	function volverAVer(): HTMLButtonElement | undefined {
		return [...document.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === M.ayuda.botonVolverConsejos
		);
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		localStorage.setItem('consejos-de-kin', '1');
		estadoMock.avisarMock.mockReset();
		estadoMock.gotoMock.mockReset();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('el último grupo es Consejos de Kin, con las dos filas en la misma lista', () => {
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		const h2s = [...document.body.querySelectorAll('h2')];
		expect(h2s.at(-1)?.textContent).toBe('Consejos de Kin');
		const grupo = h2s.at(-1)?.closest('section');
		const filas = [...(grupo?.querySelectorAll('.grupo-filas button.fila-configuracion') ?? [])];
		expect(filas.length).toBe(2);
		expect(filas[0].textContent).toContain('Mostrar los consejos');
		expect(filas[1].textContent?.trim()).toBe(M.ayuda.botonVolverConsejos);
		expect(filas[1].tagName).toBe('BUTTON');
	});

	it('el interruptor lleva solo el nombre, cambia aria-checked y la preferencia', () => {
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		expect(interruptor()?.getAttribute('aria-checked')).toBe('true');
		expect(interruptor()?.hasAttribute('aria-label')).toBe(false);
		interruptor()?.click();
		flushSync();

		expect(interruptor()?.getAttribute('aria-checked')).toBe('false');
		expect(localStorage.getItem('consejos-de-kin')).toBe('0');
		expect(interruptor()?.querySelector('.text-text-secondary')?.textContent?.trim()).toBe(
			M.ayuda.interruptorConsejos.visible.desactivado
		);
		expect(estadoMock.avisarMock).toHaveBeenCalledWith('Consejos desactivados', 'exito');

		interruptor()?.click();
		flushSync();

		expect(interruptor()?.getAttribute('aria-checked')).toBe('true');
		expect(interruptor()?.querySelector('.text-text-secondary')?.textContent?.trim()).toBe(
			M.ayuda.interruptorConsejos.visible.activado
		);
		expect(estadoMock.avisarMock).toHaveBeenCalledWith('Consejos activados', 'exito');
	});

	it('la fila de consejos es como la de Sonido y música, con nombre, estado e interruptor en orden', () => {
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		const fila = interruptor();
		expect(fila?.classList.contains('fila-configuracion')).toBe(true);
		const hijos = [...(fila?.children ?? [])].map((h) => h.textContent?.trim() ?? '');
		expect(hijos[0]).toBe(M.ayuda.interruptorConsejos.nombre);
		expect(hijos[1]).toBe(M.ayuda.interruptorConsejos.visible.activado);
		expect(fila?.querySelector('[aria-hidden="true"]')?.getAttribute('aria-hidden')).toBe('true');
	});

	it('volver a ver da todos por no vistos, enciende y avisa', () => {
		localStorage.setItem('consejos-de-kin', '0');
		localStorage.setItem('consejos-vistos', JSON.stringify(['inicio', 'progreso']));
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		volverAVer()?.click();
		flushSync();

		expect(localStorage.getItem('consejos-vistos')).toBe('[]');
		expect(localStorage.getItem('consejos-de-kin')).toBe('1');
		expect(interruptor()?.getAttribute('aria-checked')).toBe('true');
		expect(estadoMock.avisarMock).toHaveBeenCalledWith(
			M.ayuda.avisoVolverConsejos,
			'exito'
		);
	});
});
