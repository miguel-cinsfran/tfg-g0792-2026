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
	return M.ayuda.grupos.filter((g) => g.temas.length > 0);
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

	it('un h2 por grupo con temas, en el orden de M.ayuda', () => {
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		const h2s = [...document.body.querySelectorAll('h2')].map((h) => h.textContent);
		expect(h2s).toEqual(gruposVisibles().map((g) => g.titulo));
	});

	it('una fila por tema con el título como nombre accesible', () => {
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		const filas = [...document.body.querySelectorAll('.grupo-filas button.fila-configuracion')];
		const esperados = gruposVisibles().flatMap((g) => g.temas.map((id) => M.ayuda.temas[id].titulo));
		expect(filas.map((f) => f.textContent?.trim())).toEqual(esperados);
		for (const fila of filas) {
			expect(fila.getAttribute('aria-label') ?? fila.textContent?.trim()).toContain(
				M.ayuda.temas[
					gruposVisibles().flatMap((g) => g.temas)[filas.indexOf(fila)]
				].titulo
			);
		}
	});

	it('tocar una fila navega a /ayuda/<id>', () => {
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		const fila = [...document.body.querySelectorAll<HTMLButtonElement>('button.fila-configuracion')].find(
			(b) => b.textContent?.trim() === M.ayuda.temas['progreso'].titulo
		);
		expect(fila, 'fila de progreso presente').not.toBeUndefined();
		fila?.click();
		flushSync();

		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/ayuda/progreso');
	});

	it('con ?de=config la fila conserva el origen en el destino', () => {
		estadoMock.de = 'config';
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		const fila = document.body.querySelector<HTMLButtonElement>('.grupo-filas button.fila-configuracion');
		fila?.click();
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

	it('cuatro grupos y quince filas, uno por tema del manual', () => {
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		expect(document.body.querySelectorAll('h2').length).toBe(M.ayuda.grupos.length);
		expect(document.body.querySelectorAll('.grupo-filas button.fila-configuracion').length).toBe(TOTAL_TEMAS);
	});

	it('la autoría es el último párrafo de la pantalla', () => {
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		const parrafos = [...document.body.querySelectorAll('p')];
		expect(parrafos.length).toBeGreaterThan(0);
		expect(parrafos.at(-1)?.textContent?.trim()).toBe(M.ayuda.autoria);
	});
});

describe('Ayuda: consejos de Kin', () => {
	let instancia: ReturnType<typeof mount>;

	function interruptor(): HTMLButtonElement | undefined {
		return [...document.querySelectorAll('button')].find(
			(b) => b.getAttribute('aria-label')?.startsWith(M.ayuda.interruptorConsejos.nombre)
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

	it('el interruptor dice nombre y estado en una parada y cambia la preferencia', () => {
		instancia = mount(PaginaAyuda, { target: document.body });
		flushSync();

		expect(interruptor()?.getAttribute('aria-label')).toBe(
			M.ayuda.interruptorConsejos.aria.activado
		);
		interruptor()?.click();
		flushSync();

		expect(interruptor()?.getAttribute('aria-label')).toBe(
			M.ayuda.interruptorConsejos.aria.desactivado
		);
		expect(localStorage.getItem('consejos-de-kin')).toBe('0');
		expect(estadoMock.avisarMock).toHaveBeenCalledWith(
			M.ayuda.interruptorConsejos.aria.desactivado,
			'exito'
		);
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
		expect(interruptor()?.getAttribute('aria-label')).toBe(
			M.ayuda.interruptorConsejos.aria.activado
		);
		expect(estadoMock.avisarMock).toHaveBeenCalledWith(
			M.ayuda.avisoVolverConsejos,
			'exito'
		);
	});
});
