// @vitest-environment jsdom
//
// Pantalla /ayuda/[tema]: h1 con el título del tema y su cuerpo por
// partes, con un h2 por subtítulo. Un id desconocido rinde el aviso;
// el Atrás vuelve al índice, a la pantalla de origen cuando hay ?de,
// o al índice si el origen es desconocido.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaTema from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { TOTAL_TEMAS } from '$lib/mensajes/ayuda';
import { GUIA_SONIDOS } from '$lib/mensajes/guia-sonidos';
import { configuracion } from '$lib/mensajes/configuracion';
import { CATALOGO_SONIDOS, entradaDe, muestraDe } from '$lib/sonido/catalogo';
import { establecerSonidos, establecerTemaSonidos } from '$lib/sonido/reproducir';
import { establecerVozKin } from '$lib/sonido/ajustes-kin';

const estadoMock = vi.hoisted(() => ({
	tema: 'progreso',
	de: null as string | null,
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
	sonarGolpeMock: vi.fn(),
	sonarMuestraMock: vi.fn(),
	precargarMock: vi.fn(),
	vibrarMock: vi.fn(),
	escucharDosRepeticionesMock: vi.fn(),
	avisarMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	peticiones: [] as string[],
	cancelarMuestraMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
	base: '',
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

vi.mock('$lib/a11y/avisar.svelte', () => ({
	avisar: (...args: unknown[]) => estadoMock.avisarMock(...args),
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args),
	anunciarAssertive: vi.fn(),
}));

vi.mock('$lib/haptica/vibrar', () => ({
	vibrar: (...args: unknown[]) => estadoMock.vibrarMock(...args),
}));

vi.mock('$lib/sonido/muestra-de-ritmo', () => ({
	escucharDosRepeticiones: (...args: unknown[]) => {
		estadoMock.escucharDosRepeticionesMock(...args);
		return estadoMock.cancelarMuestraMock;
	},
}));

// BotonVolver suena al interactuar; silenciar en tests. La muestra pasa
// por el módulo real para poder comprobar qué archivo pide cada tema.
vi.mock('$lib/sonido/reproducir', async (importOriginal) => {
	const mod = await importOriginal<typeof import('$lib/sonido/reproducir')>();
	return {
		...mod,
		sonar: (...args: unknown[]) => estadoMock.sonarMock(...args),
		sonarGolpe: (...args: unknown[]) => estadoMock.sonarGolpeMock(...args),
		sonarMuestra: (...args: unknown[]) => {
			estadoMock.sonarMuestraMock(...args);
			return mod.sonarMuestra(...(args as Parameters<typeof mod.sonarMuestra>));
		},
		precargar: (...args: unknown[]) => estadoMock.precargarMock(...args),
	};
});

class GananciaFalsa {
	gain = { value: 1 };
	connect(): this {
		return this;
	}
}

class FuenteFalsa {
	connect(): this {
		return this;
	}
	start(): void {}
	stop(): void {}
}

class ContextoFalso {
	destination = {};
	state: AudioContextState = 'running';
	createBufferSource(): FuenteFalsa {
		return new FuenteFalsa();
	}
	createGain(): GananciaFalsa {
		return new GananciaFalsa();
	}
	resume(): Promise<void> {
		return Promise.resolve();
	}
	decodeAudioData(): Promise<AudioBuffer> {
		return Promise.resolve({} as AudioBuffer);
	}
}

function textoDeTema(id: string): string {
	return M.ayuda.temas[id].partes.flatMap((parte) => parte.parrafos).join(' ');
}

async function listo(): Promise<void> {
	await new Promise((resolver) => setTimeout(resolver, 0));
}

describe('Pantalla de tema de ayuda', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.gotoMock.mockReset();
		estadoMock.sonarMock.mockReset();
		estadoMock.sonarGolpeMock.mockReset();
		estadoMock.sonarMuestraMock.mockReset();
		estadoMock.precargarMock.mockReset();
		estadoMock.vibrarMock.mockReset();
		estadoMock.escucharDosRepeticionesMock.mockReset();
		estadoMock.cancelarMuestraMock.mockReset();
		estadoMock.avisarMock.mockReset();
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.peticiones = [];
		estadoMock.tema = 'progreso';
		estadoMock.de = null;
		localStorage.clear();
		establecerTemaSonidos('efectos');
		vi.stubGlobal('AudioContext', function () {
			return new ContextoFalso();
		});
		vi.stubGlobal(
			'fetch',
			vi.fn(async (url: string) => {
				estadoMock.peticiones.push(String(url));
				return { ok: true, arrayBuffer: async () => new ArrayBuffer(0) };
			})
		);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.unstubAllGlobals();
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

	it.each([
		['efectos', '/config/audio/efectos'],
		['sonidos', '/config/audio/sonidos'],
		['config', '/ayuda?de=config'],
		['inventado', '/ayuda'],
		[null, '/ayuda'],
	])('con ?de=%s el Atrás vuelve a %s', (de, destino) => {
		estadoMock.de = de;
		estadoMock.tema = 'sonidos';
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();

		clickAtras();

		expect(estadoMock.gotoMock).toHaveBeenCalledWith(destino);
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
		estadoMock.precargarMock.mockReset();
		estadoMock.escucharDosRepeticionesMock.mockReset();
		estadoMock.cancelarMuestraMock.mockReset();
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

	it('abre precargando los dos golpes sin hacerlos sonar', () => {
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();

		expect(estadoMock.precargarMock).toHaveBeenCalledWith('caja');
		expect(estadoMock.precargarMock).toHaveBeenCalledWith('bombo');
		expect(estadoMock.sonarGolpeMock).not.toHaveBeenCalled();
		expect(estadoMock.sonarMuestraMock).not.toHaveBeenCalled();
	});

	it('«Escuchar dos repeticiones» va en Velocidad y se corta al salir', () => {
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();

		const velocidad = [...document.body.querySelectorAll('h2')].find((h) => h.textContent === 'Velocidad');
		const parte = velocidad?.closest('section');
		const boton = [...(parte?.querySelectorAll('button') ?? [])].find(
			(b) => b.textContent?.trim() === 'Escuchar dos repeticiones'
		);
		expect(boton, 'botón en la parte Velocidad').toBeTruthy();
		expect((velocidad as Element).compareDocumentPosition(boton as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

		boton?.click();
		flushSync();
		expect(estadoMock.escucharDosRepeticionesMock).toHaveBeenCalledTimes(1);

		unmount(instancia);
		expect(estadoMock.cancelarMuestraMock).toHaveBeenCalledTimes(1);
	});
});

describe('Guía «Qué significa cada sonido»', () => {
	let instancia: ReturnType<typeof mount>;

	function fila(nombre: string, cuando: string): HTMLButtonElement | undefined {
		return [...document.body.querySelectorAll<HTMLButtonElement>('button.fila-configuracion')].find(
			(b) => b.getAttribute('aria-label') === configuracion.audio.etiquetaFila(nombre, cuando)
		);
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.tema = 'sonidos';
		estadoMock.de = null;
		estadoMock.sonarMock.mockReset();
		estadoMock.sonarGolpeMock.mockReset();
		estadoMock.sonarMuestraMock.mockReset();
		estadoMock.precargarMock.mockReset();
		estadoMock.vibrarMock.mockReset();
		estadoMock.avisarMock.mockReset();
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.peticiones = [];
		localStorage.clear();
		establecerSonidos(false);
		establecerVozKin(false);
		establecerTemaSonidos('efectos');
		vi.stubGlobal('AudioContext', function () {
			return new ContextoFalso();
		});
		vi.stubGlobal(
			'fetch',
			vi.fn(async (url: string) => {
				estadoMock.peticiones.push(String(url));
				return { ok: true, arrayBuffer: async () => new ArrayBuffer(0) };
			})
		);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.unstubAllGlobals();
	});

	it('el párrafo inicial, los encabezados de nivel 2 y sus filas van en ese orden', () => {
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();

		expect(document.body.querySelector('h1')?.textContent).toBe('Qué significa cada sonido');
		expect(document.body.querySelector('p')?.textContent).toBe(
			'Toca un sonido para escucharlo. Suena aunque esté desactivado.'
		);
		const h2s = [...document.body.querySelectorAll('h2')];
		expect(h2s.map((h) => h.textContent)).toEqual(GUIA_SONIDOS.map((g) => g.titulo));
		for (const h2 of h2s) {
			const seccion = h2.closest('section');
			expect(seccion?.getAttribute('aria-labelledby')).toBe(h2.id);
			expect(seccion?.querySelectorAll('.grupo-filas button.fila-configuracion').length)
				.toBe(GUIA_SONIDOS.find((g) => g.titulo === h2.textContent)?.filas.length);
		}
		const primero = document.body.querySelector('p');
		expect((primero as Element).compareDocumentPosition(h2s[0] as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	it('tocar cada fila hace sonar o vibrar lo que corresponde, sin toque ni anuncio', () => {
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();

		const h1 = document.body.querySelector('h1');
		for (const grupo of GUIA_SONIDOS) {
			for (const entrada of grupo.filas) {
				const boton = fila(entrada.nombre, entrada.cuando);
				expect(boton, `fila de ${entrada.nombre}`).toBeTruthy();
				expect(boton?.textContent).toContain(entrada.nombre);
				expect(boton?.textContent).toContain(entrada.cuando);
				expect(boton?.getAttribute('aria-pressed')).toBeNull();

				boton?.click();
				flushSync();

				if (entrada.vibracion !== undefined) {
					expect(estadoMock.vibrarMock).toHaveBeenCalledWith(entrada.vibracion);
					expect(boton?.querySelector('svg')).toBeNull();
				} else if (entrada.golpe !== undefined) {
					expect(estadoMock.sonarGolpeMock).toHaveBeenCalledWith(entrada.golpe);
					expect(boton?.querySelector('svg[aria-hidden="true"]')).toBeTruthy();
				} else if (entrada.entrada !== undefined) {
					expect(estadoMock.sonarMuestraMock).toHaveBeenCalledWith(
						muestraDe(entradaDe(entrada.entrada)!)
					);
				}
				expect(document.activeElement).toBe(h1);
			}
		}

		expect(estadoMock.sonarMock).not.toHaveBeenCalledWith('seleccion');
		expect(estadoMock.avisarMock).not.toHaveBeenCalled();
		expect(estadoMock.anunciarPoliteMock).not.toHaveBeenCalled();
		expect(estadoMock.vibrarMock).toHaveBeenCalledTimes(3);
		expect(estadoMock.sonarGolpeMock).toHaveBeenCalledTimes(2);
		expect(estadoMock.sonarMuestraMock).toHaveBeenCalledTimes(
			CATALOGO_SONIDOS.length - 1
		);
	});

	it('con el tema tonos elegido, la fila de volver pide el archivo de tonos', async () => {
		establecerTemaSonidos('tonos');
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();

		const nombre = configuracion.audio.nombres.navegacionAtras;
		const cuando = 'Volviste a la pantalla anterior o cerraste una ventana.';
		fila(nombre, cuando)?.click();
		flushSync();
		await listo();

		expect(estadoMock.peticiones).toContain('/sonidos/tonos/navegacion-atras.mp3');
	});

	it('al abrir el tema precarga todos sus sonidos sin hacerlos sonar', () => {
		instancia = mount(PaginaTema, { target: document.body });
		flushSync();

		const esperados = GUIA_SONIDOS.flatMap((g) => g.filas).flatMap((f) => {
			if (f.vibracion !== undefined) return [];
			if (f.golpe !== undefined) return [f.golpe];
			return [muestraDe(entradaDe(f.entrada!)!)];
		});
		for (const evento of esperados) {
			expect(estadoMock.precargarMock, `precarga de ${evento}`).toHaveBeenCalledWith(evento);
		}
		expect(estadoMock.precargarMock).toHaveBeenCalledTimes(esperados.length);
		expect(estadoMock.sonarMuestraMock).not.toHaveBeenCalled();
		expect(estadoMock.sonarGolpeMock).not.toHaveBeenCalled();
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
	it('son diecisiete temas: si el bucle siguiente pasa con cero, este lo dice', () => {
		expect(Object.keys(M.ayuda.temas).length).toBe(TOTAL_TEMAS);
		expect(TOTAL_TEMAS).toBe(17);
	});

	it('cada tema tiene título y al menos una parte con contenido', () => {
		for (const [id, tema] of Object.entries(M.ayuda.temas)) {
			expect(tema.titulo.trim().length, `título de ${id}`).toBeGreaterThan(0);
			expect(tema.partes.length, `partes de ${id}`).toBeGreaterThan(0);
			for (const parte of tema.partes) {
				expect(
					parte.parrafos.length + (parte.filas?.length ?? 0),
					`contenido de ${id}`
				).toBeGreaterThan(0);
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
