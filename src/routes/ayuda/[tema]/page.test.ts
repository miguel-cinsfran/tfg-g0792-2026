// @vitest-environment jsdom
//
// Pantalla /ayuda/[tema]: h1 con el título del tema y su cuerpo por
// partes, con un h2 por subtítulo. Un id desconocido rinde el aviso;
// el Atrás vuelve siempre al índice, conservando ?de=config cuando lo había.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaTema from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { TOTAL_TEMAS } from '$lib/mensajes/ayuda';

const estadoMock = vi.hoisted(() => ({
	tema: 'progreso',
	de: null as string | null,
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
	sonarGolpeMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
}));

vi.mock('$app/state', () => ({
	page: {
		url: {
			get searchParams() {
				return new URLSearchParams(estadoMock.de === null ? '' : `de=${estadoMock.de}`);
			},
		},
		get params() {
			return { tema: estadoMock.tema };
		},
	},
}));

// BotonVolver suena al interactuar; silenciar en tests.
vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args),
	sonarGolpe: (...args: unknown[]) => estadoMock.sonarGolpeMock(...args),
}));

function textoDeTema(id: string): string {
	return M.ayuda.temas[id].partes.flatMap((parte) => parte.parrafos).join(' ');
}

describe('Pantalla de tema de ayuda', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.gotoMock.mockReset();
		estadoMock.sonarGolpeMock.mockReset();
		estadoMock.tema = 'progreso';
		estadoMock.de = null;
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function clickAtras(): void {
		const atras = document.body.querySelector<HTMLButtonElement>('button[aria-label="Atrás"]');
		expect(atras, 'Atrás visible presente').not.toBeNull();
		atras?.click();
		flushSync();
	}

	it('muestra el h1 con el título del tema y su texto', () => {
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();

		const h1 = document.body.querySelector('h1');
		expect(h1?.textContent).toBe(M.ayuda.temas['progreso'].titulo);
		const cuerpo = document.body.querySelector('p')?.textContent ?? '';
		expect(cuerpo.length).toBeGreaterThan(0);
		expect(cuerpo).toContain('Es la cantidad de semanas completas seguidas');
	});

	it('un id desconocido muestra "Tema no encontrado" e invita a volver', () => {
		estadoMock.tema = 'no-existe';
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();

		expect(document.body.querySelector('h1')?.textContent).toBe(M.ayuda.noEncontradoTitulo);
		expect(document.body.querySelector('p')?.textContent).toBe(M.ayuda.noEncontradoTexto);
	});

	it('el Atrás lleva al índice /ayuda', () => {
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();

		clickAtras();

		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/ayuda');
	});

	it('con ?de=config el Atrás conserva el origen', () => {
		estadoMock.de = 'config';
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();

		clickAtras();

		const destino = estadoMock.gotoMock.mock.calls[0]?.[0] as string;
		expect(destino).toContain('/ayuda');
		expect(destino).toContain('de=config');
	});

	it('rinde el texto de cada parte del tema, no solo la primera', () => {
		estadoMock.tema = 'dolor';
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();

		const cuerpo = document.body.textContent ?? '';
		for (const parte of M.ayuda.temas['dolor'].partes) {
			for (const parrafo of parte.parrafos) expect(cuerpo).toContain(parrafo);
		}
	});

	it('el foco queda en el h1 con el título del tema', () => {
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();

		const h1 = document.querySelector('h1');
		expect(h1?.textContent).toBe(M.ayuda.temas['progreso'].titulo);
		expect(document.activeElement).toBe(h1);
	});
});

describe('Subtítulos del tema', () => {
	let instancia: ReturnType<typeof mount>;

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.tema = 'ritmo';
	});

	it('cada subtítulo es un h2 después del h1, sin saltos de nivel', () => {
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();

		const encabezados = [...document.body.querySelectorAll('h1, h2')].map((h) =>
			`${h.tagName}:${h.textContent}`
		);
		expect(encabezados[0]).toBe(`H1:${M.ayuda.temas['ritmo'].titulo}`);
		expect(encabezados.slice(1)).toEqual([
			'H2:La caja',
			'H2:El bombo',
			'H2:Ejercicios por tiempo',
			'H2:Velocidad',
		]);
		expect(getComputedStyle(document.body.querySelector('h2') as Element).fontWeight).not.toBe(
			getComputedStyle(document.body.querySelector('p') as Element).fontWeight
		);
	});

	it('un tema sin subtítulos solo tiene el h1', () => {
		estadoMock.tema = 'actualizar';
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();

		expect(document.body.querySelectorAll('h2').length).toBe(0);
		expect(document.body.querySelectorAll('h1').length).toBe(1);
	});

	it('la orden de seguridad va primero y destacada', () => {
		estadoMock.tema = 'dolor';
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();

		const primero = document.body.querySelector('p');
		expect(primero?.textContent).toBe('Detente ante un dolor agudo.');
		expect((primero as Element).compareDocumentPosition(document.body.querySelector('h2') as Node) &
			Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(M.ayuda.temas['dolor'].partes[0].destacado).toBe(true);
	});

	it('el destacado crece con la letra del teléfono, sin tamaño en px', () => {
		for (const [i, id] of ['dolor', 'tecnica'].entries()) {
			estadoMock.tema = id;
			instancia = mount(PaginaTema, { target: document.body });
			flushSync();

			const texto = M.ayuda.temas[id].partes[0].parrafos[0];
			const destacado = [...document.body.querySelectorAll('p')].find(
				(p) => p.textContent?.trim() === texto
			);
			const clases = destacado?.getAttribute('class') ?? '';
			expect(clases, `destacado de ${id} con tamaño fijo`).not.toMatch(/text-\[\d+(?:\.\d+)?px\]/);
			expect(clases, `destacado de ${id} sin tamaño relativo`).toContain('text-[1.125em]');
			if (i === 0) unmount(instancia);
		}
	});
});

describe('Golpes de muestra en El ritmo de las repeticiones', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.tema = 'ritmo';
		estadoMock.sonarGolpeMock.mockReset();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('los botones secundarios suenan el golpe que nombra cada texto', () => {
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();

		const caja = document.body.querySelector<HTMLButtonElement>('button[aria-label="Escuchar la caja"]') ??
			[...document.body.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === 'Escuchar la caja');
		const bombo = document.body.querySelector<HTMLButtonElement>('button[aria-label="Escuchar el bombo"]') ??
			[...document.body.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === 'Escuchar el bombo');
		expect(caja?.textContent?.trim()).toBe('Escuchar la caja');
		expect(bombo?.textContent?.trim()).toBe('Escuchar el bombo');

		caja?.click();
		bombo?.click();
		flushSync();

		expect(estadoMock.sonarGolpeMock).toHaveBeenCalledWith('caja');
		expect(estadoMock.sonarGolpeMock).toHaveBeenCalledWith('bombo');
	});
});

describe('Direcciones de temas fusionados', () => {
	let instancia: ReturnType<typeof mount>;

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('zonas abre Dolor y ejercicios en pausa y cambiar abre Tu plan', () => {
		estadoMock.tema = 'zonas';
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();
		expect(document.body.querySelector('h1')?.textContent).toBe('Dolor y ejercicios en pausa');
		unmount(instancia);

		estadoMock.tema = 'cambiar';
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();
		expect(document.body.querySelector('h1')?.textContent).toBe('Tu plan');
	});
});

describe('Manual de uso completo', () => {
	it('son dieciséis temas: si el bucle siguiente pasa con cero, este lo dice', () => {
		expect(Object.keys(M.ayuda.temas).length).toBe(TOTAL_TEMAS);
		expect(TOTAL_TEMAS).toBe(16);
	});

	it('cada tema tiene título y al menos una parte no vacía', () => {
		for (const [id, tema] of Object.entries(M.ayuda.temas)) {
			expect(tema.titulo.trim().length, `título de ${id}`).toBeGreaterThan(0);
			expect(tema.partes.length, `partes de ${id}`).toBeGreaterThan(0);
			for (const parte of tema.partes) {
				expect(parte.parrafos.length, `párrafos de ${id}`).toBeGreaterThan(0);
				for (const parrafo of parte.parrafos) {
					expect(parrafo.trim().length, `párrafo de ${id}`).toBeGreaterThan(0);
				}
			}
		}
	});

	it('todo id de los grupos existe en los temas, sin repetir', () => {
		const ids = M.ayuda.grupos.flatMap((g) => g.temas);
		expect(ids.length).toBe(TOTAL_TEMAS);
		expect(new Set(ids).size).toBe(TOTAL_TEMAS);
		for (const id of ids) {
			expect(M.ayuda.temas[id], `tema ${id} existe`).toBeDefined();
		}
	});

	it('dolor ordena detenerse ante un dolor agudo', () => {
		expect(textoDeTema('dolor')).toContain('Detente ante un dolor agudo.');
	});

	it('salir descarta sin guardar si no hay series', () => {
		expect(textoDeTema('salir')).toContain('Si no completaste ninguna, la sesión no se guarda.');
	});

	it('dolor deja la pregunta para después con Más tarde', () => {
		expect(textoDeTema('dolor')).toContain('«Más tarde» pospone la pregunta.');
	});
});
