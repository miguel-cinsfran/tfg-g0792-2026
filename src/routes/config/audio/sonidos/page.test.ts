// @vitest-environment jsdom
//
// Página /config/audio/sonidos: una sección por familia de efectos con un
// GrupoSeleccionMultiple; marcar guarda al instante y suena la muestra,
// desmarcar guarda sin sonar, y el botón de fábrica restablece solo esas
// familias sin tocar lo elegido de Kin.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSonidos from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { establecerSonidos } from '$lib/sonido/reproducir';
import { CATALOGO_SONIDOS } from '$lib/sonido/catalogo';

const { muestraMock, gotoMock } = vi.hoisted(() => ({
	muestraMock: vi.fn(),
	gotoMock: vi.fn()
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => gotoMock(...args)
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string, params?: Record<string, string>) => {
		if (!params) return ruta;
		return ruta.replace('[tema]', params.tema ?? '');
	},
	base: ''
}));

vi.mock('$lib/sonido/reproducir', async (importOriginal) => {
	const mod = await importOriginal<typeof import('$lib/sonido/reproducir')>();
	return {
		...mod,
		sonarMuestra: (...args: unknown[]) => muestraMock(...args)
	};
});

function instalarRegiones(): void {
	const polite = document.createElement('div');
	polite.id = 'live-polite';
	document.body.append(polite);
	const assertive = document.createElement('div');
	assertive.id = 'live-assertive';
	document.body.append(assertive);
}

function campo(nombre: string): HTMLInputElement {
	const input = Array.from(document.body.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')).find(
		(i) => i.labels?.[0]?.textContent?.trim() === nombre
	);
	expect(input, `existe la opción ${nombre}`).toBeDefined();
	return input as HTMLInputElement;
}

describe('página qué sonidos suenan', () => {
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

	it('h1 con el título y un grupo por familia de efectos', () => {
		instancia = mount(PaginaSonidos, { target: document.body });
		flushSync();

		expect(document.body.querySelector('h1')?.textContent?.trim()).toBe(
			M.configuracion.audio.elegirSonidos
		);
		const leyendas = Array.from(document.body.querySelectorAll('legend')).map((l) =>
			l.textContent?.trim()
		);
		expect(leyendas).toEqual([
			M.configuracion.audio.familias.entrenamiento,
			M.configuracion.audio.familias.logros,
			M.configuracion.audio.familias.avisos,
			M.configuracion.audio.familias.confirmaciones,
			M.configuracion.audio.familias.navegacion
		]);
		const total = Array.from(document.body.querySelectorAll('input[type="checkbox"]'));
		expect(total).toHaveLength(CATALOGO_SONIDOS.filter((e) => e.familia !== 'kin').length);
		for (const nombre of Object.values(M.kin.sonidos.nombres)) {
			expect(document.body.textContent).not.toContain(nombre);
		}
	});

	it('el h1 recibe el foco al entrar', () => {
		instancia = mount(PaginaSonidos, { target: document.body });
		flushSync();

		expect(document.activeElement).toBe(document.body.querySelector('h1'));
	});

	it('marcar guarda al instante y suena la muestra', () => {
		instancia = mount(PaginaSonidos, { target: document.body });
		flushSync();

		const opcion = campo(M.configuracion.audio.nombres.seleccion);
		expect(opcion.checked).toBe(false);
		opcion.click();
		flushSync();

		expect(JSON.parse(localStorage.getItem('sonidos-elegidos') ?? '{}')).toEqual({
			seleccion: true
		});
		expect(muestraMock).toHaveBeenCalledTimes(1);
	});

	it('desmarcar guarda sin sonar', () => {
		instancia = mount(PaginaSonidos, { target: document.body });
		flushSync();

		const opcion = campo(M.configuracion.audio.nombres.serieCompletada);
		expect(opcion.checked).toBe(true);
		opcion.click();
		flushSync();

		expect(JSON.parse(localStorage.getItem('sonidos-elegidos') ?? '{}')).toEqual({
			'serie-completada': false
		});
		expect(muestraMock).not.toHaveBeenCalled();
	});

	it('el botón de fábrica borra lo elegido y avisa', async () => {
		instancia = mount(PaginaSonidos, { target: document.body });
		flushSync();

		campo(M.configuracion.audio.nombres.serieCompletada).click();
		flushSync();
		expect(localStorage.getItem('sonidos-elegidos')).not.toBeNull();

		const boton = Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === M.configuracion.audio.volverAFabrica
		);
		expect(boton, 'existe el botón de fábrica').toBeDefined();
		boton?.click();
		flushSync();

		expect(localStorage.getItem('sonidos-elegidos')).toBeNull();
		await vi.waitFor(() => {
			expect(document.getElementById('live-polite')?.textContent).toBe(
				M.configuracion.audio.fabricaRestablecida
			);
		});
	});

	it('con el interruptor apagado dice que los efectos están apagados', () => {
		establecerSonidos(false);
		instancia = mount(PaginaSonidos, { target: document.body });
		flushSync();

		expect(document.body.textContent).toContain(M.configuracion.audio.sonidosApagados);
	});

	it('la entrada a la guía va después de los grupos y vuelve con ?de=sonidos', () => {
		establecerSonidos(false);
		instancia = mount(PaginaSonidos, { target: document.body });
		flushSync();

		const guia = [...document.body.querySelectorAll<HTMLButtonElement>('button.fila-configuracion')].find(
			(b) => b.textContent?.trim() === M.ayuda.temas.sonidos.titulo
		);
		const grupos = [...document.body.querySelectorAll('fieldset')];
		const ultimoGrupo = grupos.at(-1);
		expect(guia, 'fila de la guía presente').toBeTruthy();
		expect(ultimoGrupo, 'grupos presentes').toBeTruthy();
		expect((ultimoGrupo as Element).compareDocumentPosition(guia as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

		guia?.click();
		flushSync();
		expect(gotoMock).toHaveBeenCalledWith('/ayuda/sonidos?de=sonidos');
	});

	it('restablecer con dos apagados no escribe la clave ni suena muestras', () => {
		instancia = mount(PaginaSonidos, { target: document.body });
		flushSync();

		campo(M.configuracion.audio.nombres.serieCompletada).click();
		flushSync();
		campo(M.configuracion.audio.nombres.inicioSerie).click();
		flushSync();
		expect(localStorage.getItem('sonidos-elegidos')).not.toBeNull();
		muestraMock.mockClear();

		const boton = Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === M.configuracion.audio.volverAFabrica
		);
		expect(boton, 'existe el botón de fábrica').toBeDefined();
		boton?.click();
		flushSync();

		expect(localStorage.getItem('sonidos-elegidos')).toBeNull();
		expect(muestraMock).not.toHaveBeenCalled();
	});

	it('restablecer conserva lo elegido en Voz de Kin', () => {
		localStorage.setItem('sonidos-elegidos', JSON.stringify({
			'serie-completada': false,
			'kin-inicio': false
		}));
		instancia = mount(PaginaSonidos, { target: document.body });
		flushSync();

		const boton = Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === M.configuracion.audio.volverAFabrica
		);
		boton?.click();
		flushSync();

		expect(localStorage.getItem('sonidos-elegidos')).toBe('{"kin-inicio":false}');
		expect(campo(M.configuracion.audio.nombres.serieCompletada).checked).toBe(true);
	});

	it('el botón Atrás vuelve a Efectos de sonido', () => {
		instancia = mount(PaginaSonidos, { target: document.body });
		flushSync();

		const volver = [...document.body.querySelectorAll('button')].find(
			(b) => b.getAttribute('aria-label') === M.componentes.botonVolver.atras
		);
		volver?.click();
		flushSync();
		expect(gotoMock).toHaveBeenCalledWith('/config/audio/efectos');
	});
});
