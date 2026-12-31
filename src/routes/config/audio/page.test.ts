// @vitest-environment jsdom
//
// Página /config/audio: el grupo de tema guarda al instante y suena la
// muestra de ese tema; el botón nuevo lleva a elegir qué sonidos suenan.
// Los volúmenes son deslizadores nativos: el valor se aplica al moverlos y
// la muestra de efectos suena al soltar.
import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaAudio from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { temaSonidos } from '$lib/sonido/reproducir';

const { muestraMock, sonarMock, gotoMock, anunciarPoliteMock, speakMock, stopMock } = vi.hoisted(() => ({
	muestraMock: vi.fn(),
	sonarMock: vi.fn(),
	gotoMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	speakMock: vi.fn(),
	stopMock: vi.fn()
}));

vi.mock('@capacitor/core', () => ({
	registerPlugin: () => ({ activo: () => Promise.resolve({ activo: false }) }),
}));

vi.mock('@capacitor-community/text-to-speech', () => ({
	TextToSpeech: {
		speak: (opciones: unknown) => speakMock(opciones),
		stop: () => stopMock(),
		getSupportedLanguages: () => Promise.resolve({ languages: ['es-ES'] }),
	},
	QueueStrategy: { Flush: 0, Add: 1 },
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => gotoMock(...args)
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
	base: ''
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => anunciarPoliteMock(...args),
	anunciarAssertive: vi.fn()
}));

vi.mock('$lib/sonido/reproducir', async (importOriginal) => {
	const mod = await importOriginal<typeof import('$lib/sonido/reproducir')>();
	return {
		...mod,
		sonar: (...args: unknown[]) => sonarMock(...args),
		sonarMuestra: (...args: unknown[]) => muestraMock(...args)
	};
});

function instalarRegiones(): void {
	const polite = document.createElement('div');
	polite.id = 'live-polite';
	document.body.append(polite);
}

function radio(valor: string): HTMLInputElement {
	const input = document.querySelector(`input[value="${valor}"]`);
	expect(input, `existe el radio ${valor}`).not.toBeNull();
	return input as HTMLInputElement;
}

function deslizadores(): HTMLInputElement[] {
	return [...document.body.querySelectorAll('input[type="range"]')] as HTMLInputElement[];
}

function mover(deslizador: HTMLInputElement, valor: number, tipo: 'input' | 'change'): void {
	deslizador.value = String(valor);
	deslizador.dispatchEvent(new Event(tipo, { bubbles: true }));
	flushSync();
}

describe('página de Sonido y música: tema de sonidos', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		instalarRegiones();
		localStorage.clear();
		muestraMock.mockClear();
		gotoMock.mockClear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('efectos viene marcado de fábrica', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		expect(document.body.querySelector('legend')?.textContent).toContain(
			M.configuracion.audio.temaSonidos
		);
		expect(radio('efectos').checked).toBe(true);
	});

	it('elegir tonos lo guarda y suena la muestra de ese tema', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		radio('tonos').click();
		flushSync();

		expect(temaSonidos()).toBe('tonos');
		expect(muestraMock).toHaveBeenCalledWith('listo', 'tonos');
	});

	it('el botón nuevo lleva a elegir qué sonidos suenan', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		const boton = Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === M.configuracion.audio.elegirSonidos
		);
		expect(boton, 'existe el botón de elegir sonidos').toBeDefined();
		boton?.click();
		flushSync();

		expect(gotoMock).toHaveBeenCalledWith('/config/audio/sonidos');
	});

	it('Elegir sonidos es una fila con flecha decorativa que abre la misma ruta', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		const boton = [...document.querySelectorAll('button.fila-configuracion')].find(
			(b) => (b.textContent ?? '').trim() === M.configuracion.audio.elegirSonidos
		) as HTMLButtonElement;
		expect(boton, 'Elegir sonidos es una fila').toBeDefined();
		const flecha = boton.querySelector('svg');
		expect(flecha).not.toBeNull();
		expect(flecha?.getAttribute('aria-hidden')).toBe('true');
		boton.click();
		flushSync();
		expect(gotoMock).toHaveBeenCalledWith('/config/audio/sonidos');
	});

	it('los encabezados van h1 y luego Sonidos, Música y Voz con la misma clase', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		const encabezados = [...document.body.querySelectorAll('h1, h2')];
		expect(encabezados.map((e) => e.textContent)).toEqual([
			M.configuracion.audio.titulo,
			M.configuracion.audio.sonidosTitulo,
			M.configuracion.audio.musica,
			M.configuracion.audio.voz.titulo
		]);
		expect(new Set(encabezados.slice(1).map((e) => e.className)).size).toBe(1);
	});

	it('las tres secciones tienen el mismo aire y los controles a 16 px', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		const bloques = [...document.body.children].filter(
			(n) => n.tagName === 'DIV' && n.className.includes('mt-')
		);
		expect(bloques.length).toBe(3);
		expect(bloques.map((b) => b.className)).toEqual(['mt-6', 'mt-10', 'mt-10']);
		for (const bloque of bloques) {
			expect(bloque.firstElementChild?.tagName).toBe('H2');
			expect(bloque.querySelector('.flex.flex-col.gap-4')).not.toBeNull();
		}
		const grupos = [...document.querySelectorAll('fieldset')];
		expect(grupos).toHaveLength(3);
		for (const grupo of grupos) expect(grupo.className).toContain('m-0!');
	});
});

describe('página de música de fondo', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		instalarRegiones();
		localStorage.clear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('el grupo tiene las dos opciones entre la fila y el volumen', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		const grupo = Array.from(document.body.querySelectorAll('fieldset')).find(
			(f) => f.querySelector('legend')?.textContent === M.configuracion.audio.musicaDeFondo
		);
		expect(grupo, 'existe el grupo Música de fondo').toBeDefined();
		const etiquetas = Array.from(grupo?.querySelectorAll('label') ?? []).map((l) => l.textContent?.trim());
		expect(etiquetas).toContain(M.configuracion.audio.guitarraAcustica);
		expect(etiquetas).toContain(M.configuracion.audio.electronica);

		const hijos = Array.from(grupo?.parentElement?.children ?? []);
		const indiceFila = hijos.findIndex((n) => n.classList.contains('fila-configuracion'));
		const indiceGrupo = hijos.findIndex((n) => n.tagName === 'FIELDSET');
		const indiceVolumen = hijos.findIndex(
			(n) => n.querySelector('[aria-label="' + M.configuracion.audio.volumenMusica.grupo + '"]') !== null
		);
		expect(indiceFila).toBeLessThan(indiceGrupo);
		expect(indiceGrupo).toBeLessThan(indiceVolumen);
	});

	it('elegir Electrónica guarda fondo-electronica', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		const opcion = radio('fondo-electronica.ogg');
		opcion.click();
		flushSync();

		expect(localStorage.getItem('pista-fondo')).toBe('fondo-electronica.ogg');
	});
});

describe('página de Sonido y música: deslizadores de volumen', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		instalarRegiones();
		localStorage.clear();
		muestraMock.mockClear();
		sonarMock.mockClear();
		anunciarPoliteMock.mockClear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('los dos volúmenes son deslizadores nativos en el orden de la pantalla', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		const [efectos, musica] = deslizadores();
		expect(deslizadores()).toHaveLength(3);
		expect(efectos?.getAttribute('aria-label')).toBe(M.configuracion.audio.volumenEfectos.grupo);
		expect(musica?.getAttribute('aria-label')).toBe(M.configuracion.audio.volumenMusica.grupo);
		for (const deslizador of deslizadores()) {
			expect(deslizador.getAttribute('min')).toBe('0');
			expect(deslizador.getAttribute('max')).toBe('100');
			expect(deslizador.getAttribute('step')).toBe('5');
			expect(deslizador.getAttribute('aria-valuetext')).toMatch(/^\d+ %$/);
		}

		const interruptor = document.body.querySelector('button.fila-configuracion');
		const tema = document.body.querySelector('fieldset');
		const elegir = [...document.body.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === M.configuracion.audio.elegirSonidos
		);
		expect(interruptor!.compareDocumentPosition(efectos!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(efectos!.compareDocumentPosition(tema!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(tema!.compareDocumentPosition(elegir!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(elegir!.compareDocumentPosition(musica!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	it('al mover efectos aplica el volumen en vivo y actualiza el valor que dice el lector', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		const efectos = deslizadores()[0]!;
		mover(efectos, 40, 'input');

		expect(localStorage.getItem('volumen-efectos')).toBe('0.4');
		expect(efectos.getAttribute('aria-valuetext')).toBe('40 %');
		expect(sonarMock).not.toHaveBeenCalled();

		mover(efectos, 45, 'input');
		expect(efectos.getAttribute('aria-valuetext')).toBe('45 %');
	});

	it('al soltar efectos guarda y suena la muestra una sola vez', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		const efectos = deslizadores()[0]!;
		mover(efectos, 40, 'input');
		mover(efectos, 40, 'change');

		expect(localStorage.getItem('volumen-efectos')).toBe('0.4');
		expect(sonarMock).toHaveBeenCalledTimes(1);
		expect(sonarMock).toHaveBeenCalledWith('tic');
	});

	it('al mover música aplica en vivo, guarda al soltar y no suena muestra', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		const musica = deslizadores()[1]!;
		mover(musica, 75, 'input');

		expect(localStorage.getItem('volumen-musica')).toBe('0.75');
		expect(musica.getAttribute('aria-valuetext')).toBe('75 %');

		mover(musica, 75, 'change');
		expect(localStorage.getItem('volumen-musica')).toBe('0.75');
		expect(sonarMock).not.toHaveBeenCalled();
	});

	it('el rótulo y el valor visibles quedan fuera del árbol accesible', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		const grupos = [M.configuracion.audio.volumenEfectos.grupo, M.configuracion.audio.volumenMusica.grupo];
		for (const [i, grupo] of grupos.entries()) {
			const fila = deslizadores()[i]!.previousElementSibling;
			const visibles = [...(fila?.querySelectorAll('span') ?? [])];
			expect(visibles).toHaveLength(2);
			for (const visible of visibles) expect(visible.getAttribute('aria-hidden')).toBe('true');
			expect(visibles[0]?.textContent).toBe(grupo);
			expect(visibles[1]?.textContent?.trim()).toMatch(/^\d+ %$/);
		}
	});

	it('el rótulo del volumen puede ocupar dos renglones y el valor no cede ni se parte', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		for (const indice of [0, 1]) {
			const fila = deslizadores()[indice]!.previousElementSibling as HTMLElement;
			const visibles = [...fila.querySelectorAll('span')] as HTMLElement[];
			const [rotulo, valor] = visibles;
			expect(rotulo!.className).toContain('min-w-0');
			expect(rotulo!.className).not.toMatch(/shrink-0|whitespace-nowrap/);
			expect(valor!.className).toContain('shrink-0');
			expect(valor!.className).toContain('whitespace-nowrap');
		}
	});

	it('cambiar el volumen no anuncia nada por la región global', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		for (const [i, valor] of [40, 75].entries()) {
			const deslizador = deslizadores()[i]!;
			mover(deslizador, valor, 'input');
			mover(deslizador, valor, 'change');
		}

		expect(anunciarPoliteMock).not.toHaveBeenCalled();
	});

	it('el deslizador ocupa todo el ancho, mide 48 px y toma el color del tema', () => {
		const css = readFileSync('src/app.css', 'utf-8');
		const bloque = css.match(/input\[type=['"]range['"]\]\s*\{([^}]*)\}/)?.[1] ?? '';

		expect(bloque).toMatch(/width:\s*100%/);
		expect(bloque).toMatch(/min-height:\s*3rem/);
		expect(bloque).toMatch(/accent-color:\s*var\(--color-acento\)/);
	});
});

describe('página de Sonido y música: voz', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		instalarRegiones();
		localStorage.clear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('la voz va detrás de la música con su título, línea y controles', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		const musica = document.querySelector(
			'[aria-label="' + M.configuracion.audio.volumenMusica.grupo + '"]'
		)!;
		const titulo = [...document.querySelectorAll('h2')][2]!;
		const linea = [...document.querySelectorAll('p')].find(
			(p) => p.textContent === M.configuracion.audio.voz.descripcion
		)!;
		const interruptor = [...document.querySelectorAll('button.fila-configuracion')].find(
			(b) => b.getAttribute('aria-label') === M.configuracion.audio.voz.ariaActivada
		)!;
		const grupo = [...document.querySelectorAll('fieldset')].find(
			(f) => f.querySelector('legend')?.textContent === M.configuracion.audio.voz.velocidad
		)!;
		const volumen = document.querySelector(
			'[aria-label="' + M.configuracion.audio.voz.volumen + '"]'
		)!;

		expect(titulo.textContent).toBe(M.configuracion.audio.voz.titulo);
		expect(linea).toBeDefined();
		expect(grupo.querySelectorAll('input[type="radio"]')).toHaveLength(3);
		for (const [anterior, siguiente] of [
			[musica, titulo], [titulo, linea], [linea, interruptor], [interruptor, grupo], [grupo, volumen]
		]) {
			expect(anterior!.compareDocumentPosition(siguiente!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		}
	});
});
