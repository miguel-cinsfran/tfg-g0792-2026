// @vitest-environment jsdom
//
// Página /config/audio/kin: interruptor propio, volumen propio y los seis
// momentos en que se oye Kin, siempre en ese orden.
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
} {
	const interruptor = document.body.querySelector('button.fila-configuracion') as HTMLButtonElement;
	const deslizador = document.body.querySelector('input[type="range"]') as HTMLInputElement;
	const grupo = document.body.querySelector('fieldset') as HTMLFieldSetElement;
	for (const [nombre, el] of Object.entries({ interruptor, deslizador, grupo })) {
		expect(el, `existe ${nombre}`).not.toBeNull();
	}
	return { interruptor, deslizador, grupo };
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

		const { interruptor, deslizador, grupo } = controles();
		expect(interruptor.getAttribute('role')).toBe('switch');
		expect(interruptor.getAttribute('aria-checked')).toBe('true');
		expect(interruptor.textContent).toContain(M.configuracion.audio.vozKin);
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
	});

	it('los anuncios de los gestos van después de Voz de Kin, guardan y avisan con éxito', () => {
		instancia = mount(PaginaKin, { target: document.body });
		flushSync();

		const interruptores = [...document.body.querySelectorAll<HTMLButtonElement>('[role="switch"]')];
		expect(interruptores).toHaveLength(2);
		const gestos = interruptores[1];
		expect(gestos.textContent).toContain(M.kin.anunciosGestos);
		expect(gestos.textContent).toContain(M.kin.estadoVisibleAnunciosGestos.activado);
		expect(gestos.getAttribute('aria-checked')).toBe('true');
		expect(gestos.compareDocumentPosition(controles().deslizador) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

		gestos.click();
		flushSync();
		expect(localStorage.getItem('kin-anunciar-gestos')).toBe('0');
		expect(gestos.getAttribute('aria-checked')).toBe('false');
		expect(avisarMock).toHaveBeenCalledWith('Anuncios de los gestos desactivados', 'exito');

		gestos.click();
		flushSync();
		expect(localStorage.getItem('kin-anunciar-gestos')).toBe('1');
		expect(avisarMock).toHaveBeenCalledWith('Anuncios de los gestos activados', 'exito');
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
