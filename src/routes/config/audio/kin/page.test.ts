// @vitest-environment jsdom
//
// Página /config/audio/kin: interruptor propio, volumen propio, los seis
// momentos en que se oye Kin y los anuncios de gestos, siempre en ese orden.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaKin from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { vozKinActivada, volumenVozKin } from '$lib/sonido/ajustes-kin';
import { CATALOGO_SONIDOS } from '$lib/sonido/catalogo';

const { gotoMock, anunciarPoliteMock, muestraMock, avisarMock } = vi.hoisted(() => ({
	gotoMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	muestraMock: vi.fn(),
	avisarMock: vi.fn()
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

vi.mock('$lib/a11y/avisar.svelte', () => ({
	avisar: (mensaje: string, tipo?: string) => {
		avisarMock(mensaje, tipo);
		anunciarPoliteMock(mensaje);
	}
}));

vi.mock('$lib/sonido/reproducir', async (importOriginal) => {
	const mod = await importOriginal<typeof import('$lib/sonido/reproducir')>();
	return {
		...mod,
		sonarMuestra: (...args: unknown[]) => muestraMock(...args)
	};
});

function controles(): {
	interruptor: HTMLButtonElement;
	deslizador: HTMLInputElement;
	grupo: HTMLFieldSetElement;
	anuncios: HTMLFieldSetElement;
} {
	const interruptor = document.body.querySelector('button.fila-configuracion') as HTMLButtonElement;
	const [grupo, anuncios] = [...document.body.querySelectorAll('fieldset')];
	const deslizador = document.body.querySelector('input[type="range"]') as HTMLInputElement;
	for (const [nombre, el] of Object.entries({ interruptor, deslizador, grupo, anuncios })) {
		expect(el, `existe ${nombre}`).not.toBeNull();
	}
	return {
		interruptor,
		deslizador,
		grupo: grupo as HTMLFieldSetElement,
		anuncios: anuncios as HTMLFieldSetElement,
	};
}

function opcionDeAnuncios(valor: string): HTMLInputElement {
	const radio = document.body.querySelector<HTMLInputElement>(
		`input[type="radio"][value="${valor}"][name^="anuncios-gestos-kin"]`
	);
	expect(radio, `existe la opción ${valor}`).not.toBeNull();
	return radio as HTMLInputElement;
}

function casilla(nombre: string): HTMLInputElement {
	const input = [...document.body.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].find(
		(i) => i.labels?.[0]?.textContent?.trim() === nombre
	);
	expect(input, `existe la opción ${nombre}`).toBeDefined();
	return input as HTMLInputElement;
}

describe('página de Voz de Kin', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		gotoMock.mockClear();
		anunciarPoliteMock.mockClear();
		muestraMock.mockClear();
		avisarMock.mockClear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('el h1 toma el foco y los controles van en el orden fijo, con las seis opciones', () => {
		instancia = mount(PaginaKin, { target: document.body });
		flushSync();

		expect(document.title).toBe(M.configuracion.audio.vozKin);
		const h1 = document.body.querySelector('h1');
		expect(h1?.textContent?.trim()).toBe(M.configuracion.audio.vozKin);
		expect(document.activeElement).toBe(h1);
		expect(document.body.querySelectorAll('h2')).toHaveLength(0);

		const { interruptor, deslizador, grupo, anuncios } = controles();
		expect(interruptor.getAttribute('role')).toBe('switch');
		expect(interruptor.getAttribute('aria-checked')).toBe('true');
		expect(interruptor.textContent).toContain(M.configuracion.audio.vozKin);
		expect(anuncios.querySelector('legend')?.textContent?.trim()).toBe(M.kin.anunciosGestos);
		expect(deslizador.getAttribute('aria-label')).toBe(M.configuracion.audio.volumenVozKin.grupo);
		expect(deslizador.getAttribute('aria-valuetext')).toBe('100 %');
		expect(grupo.querySelector('legend')?.textContent?.trim()).toBe(M.kin.sonidos.cuandoSeOye);
		expect(grupo.querySelectorAll('input[type="checkbox"]')).toHaveLength(
			CATALOGO_SONIDOS.filter((e) => e.familia === 'kin').length
		);
		for (const nombre of Object.values(M.kin.sonidos.nombres)) {
			expect(casilla(nombre).checked).toBe(true);
		}
		expect(interruptor.compareDocumentPosition(deslizador) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(deslizador.compareDocumentPosition(grupo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(grupo.compareDocumentPosition(anuncios) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	it('los anuncios de los gestos son tres opciones con etiqueta y descripción, y «Algunos» de fábrica', () => {
		instancia = mount(PaginaKin, { target: document.body });
		flushSync();

		const esperadas = [
			['todos', 'Todos', 'El lector dice cada movimiento. Puede interrumpir lo que estás leyendo.'],
			['algunos', 'Algunos', 'El lector dice un movimiento cada 30 segundos como mucho.'],
			['ninguno', 'Ninguno', 'El lector no dice qué hace Kin.'],
		] as const;
		const radios = [...document.body.querySelectorAll<HTMLInputElement>('input[name^="anuncios-gestos-kin"]')];
		expect(radios.map((r) => r.value)).toEqual(esperadas.map(([valor]) => valor));
		expect(radios.map((r) => r.getAttribute('type'))).toEqual(['radio', 'radio', 'radio']);
		expect(radios.map((r) => r.checked)).toEqual([false, true, false]);
		for (const [i, radio] of radios.entries()) {
			const [, etiqueta, descripcion] = esperadas[i]!;
			const [idEtiqueta, idDescripcion] = (radio.getAttribute('aria-labelledby') ?? '').split(' ');
			expect(document.getElementById(idEtiqueta!)?.textContent?.trim()).toBe(`${etiqueta}.`);
			expect(document.getElementById(idDescripcion!)?.textContent?.trim()).toBe(descripcion);
		}
	});

	it('elegir cada opción guarda al instante, sin aviso ni muestra, y conserva el foco', () => {
		instancia = mount(PaginaKin, { target: document.body });
		flushSync();

		for (const valor of ['todos', 'ninguno', 'algunos'] as const) {
			const radio = opcionDeAnuncios(valor);
			radio.click();
			flushSync();
			expect(localStorage.getItem('kin-anunciar-gestos')).toBe(valor);
			expect(radio.checked).toBe(true);
			expect(document.activeElement).toBe(document.body.querySelector('h1'));
		}
		expect(avisarMock).not.toHaveBeenCalled();
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
		expect(muestraMock).not.toHaveBeenCalled();
	});

	it('el interruptor avisa sin tocar los efectos y soltar el volumen suena kin-feliz', () => {
		instancia = mount(PaginaKin, { target: document.body });
		flushSync();

		const { interruptor, deslizador } = controles();
		interruptor.click();
		flushSync();
		expect(vozKinActivada()).toBe(false);
		expect(localStorage.getItem('sonidos-activados')).toBeNull();
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(1);
		expect(anunciarPoliteMock).toHaveBeenCalledWith(M.configuracion.audio.estadoVozKin.desactivado);

		deslizador.value = '35';
		deslizador.dispatchEvent(new Event('input', { bubbles: true }));
		deslizador.dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();
		expect(volumenVozKin()).toBeCloseTo(0.35, 5);
		expect(muestraMock).toHaveBeenCalledWith('kin-feliz');
	});

	it('cada momento guarda al tocar y suena la muestra al marcar', () => {
		instancia = mount(PaginaKin, { target: document.body });
		flushSync();

		const dobleToque = casilla(M.kin.sonidos.nombres.dobleToque);
		dobleToque.click();
		flushSync();
		expect(JSON.parse(localStorage.getItem('sonidos-elegidos') ?? '{}')).toEqual({
			'kin-doble-toque': false
		});
		expect(muestraMock).not.toHaveBeenCalled();

		dobleToque.click();
		flushSync();
		expect(localStorage.getItem('sonidos-elegidos')).toBeNull();
		expect(muestraMock).toHaveBeenCalledWith('kin-doble-toque-1');
	});

	it('el botón Atrás vuelve a Sonido y música', () => {
		instancia = mount(PaginaKin, { target: document.body });
		flushSync();

		const volver = [...document.body.querySelectorAll('button')].find(
			(b) => b.getAttribute('aria-label') === M.componentes.botonVolver.atras
		);
		volver?.click();
		flushSync();
		expect(gotoMock).toHaveBeenCalledWith('/config/audio');
	});
});
