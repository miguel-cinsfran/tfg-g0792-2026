// @vitest-environment jsdom
//
// Página /config/audio/efectos: interruptor, volumen, tema y acceso a
// «Elegir sonidos», siempre en ese orden.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaEfectos from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { sonidosActivados, temaSonidos } from '$lib/sonido/reproducir';

const { gotoMock, anunciarPoliteMock, muestraMock, sonarMock } = vi.hoisted(() => ({
	gotoMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	muestraMock: vi.fn(),
	sonarMock: vi.fn()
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

function controles(): {
	interruptor: HTMLButtonElement;
	deslizador: HTMLInputElement;
	grupo: HTMLFieldSetElement;
	elegir: HTMLButtonElement;
	guia: HTMLButtonElement;
} {
	const interruptor = document.body.querySelector('button.fila-configuracion') as HTMLButtonElement;
	const deslizador = document.body.querySelector('input[type="range"]') as HTMLInputElement;
	const grupo = document.body.querySelector('fieldset') as HTMLFieldSetElement;
	const elegir = [...document.body.querySelectorAll('button.fila-configuracion')].find(
		(b) => b.textContent?.trim() === M.configuracion.audio.elegirSonidos
	) as HTMLButtonElement;
	const guia = [...document.body.querySelectorAll('button.fila-configuracion')].find(
		(b) => b.textContent?.trim() === M.ayuda.temas.sonidos.titulo
	) as HTMLButtonElement;
	for (const [nombre, el] of Object.entries({ interruptor, deslizador, grupo, elegir, guia })) {
		expect(el, `existe ${nombre}`).not.toBeNull();
	}
	return { interruptor, deslizador, grupo, elegir, guia };
}

describe('página de Efectos de sonido', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		gotoMock.mockClear();
		anunciarPoliteMock.mockClear();
		muestraMock.mockClear();
		sonarMock.mockClear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('el h1 toma el foco y los controles van en el orden fijo', () => {
		instancia = mount(PaginaEfectos, { target: document.body });
		flushSync();

		expect(document.title).toBe(M.configuracion.audio.efectosDeSonido);
		const h1 = document.body.querySelector('h1');
		expect(h1?.textContent?.trim()).toBe(M.configuracion.audio.efectosDeSonido);
		expect(document.activeElement).toBe(h1);
		expect(document.body.querySelectorAll('h2')).toHaveLength(0);

		const { interruptor, deslizador, grupo, elegir, guia } = controles();
		expect(interruptor.getAttribute('role')).toBe('switch');
		expect(interruptor.getAttribute('aria-checked')).toBe('true');
		expect(interruptor.textContent).toContain(M.configuracion.audio.efectosDeSonido);
		expect(deslizador.getAttribute('aria-label')).toBe(M.configuracion.audio.volumenEfectos.grupo);
		expect(grupo.querySelector('legend')?.textContent?.trim()).toBe(M.configuracion.audio.temaSonidos);
		for (const [anterior, siguiente] of [
			[interruptor, deslizador],
			[deslizador, grupo],
			[grupo, elegir],
			[elegir, guia]
		] as const) {
			expect(anterior.compareDocumentPosition(siguiente) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		}
	});

	it('alternar avisa una sola vez y el volumen sigue operable apagado', () => {
		instancia = mount(PaginaEfectos, { target: document.body });
		flushSync();

		const { interruptor, deslizador } = controles();
		interruptor.click();
		flushSync();
		expect(sonidosActivados()).toBe(false);
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(1);
		expect(anunciarPoliteMock).toHaveBeenCalledWith(M.configuracion.audio.estadoEfectos.desactivado);

		deslizador.value = '45';
		deslizador.dispatchEvent(new Event('input', { bubbles: true }));
		deslizador.dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();
		expect(localStorage.getItem('volumen-efectos')).toBe('0.45');
		expect(sonarMock).toHaveBeenCalledWith('tic');
	});

	it('elegir tonos guarda y suena la muestra; Elegir sonidos abre su ruta', () => {
		instancia = mount(PaginaEfectos, { target: document.body });
		flushSync();

		const tonos = document.body.querySelector('input[value="tonos"]') as HTMLInputElement;
		tonos.click();
		flushSync();
		expect(temaSonidos()).toBe('tonos');
		expect(muestraMock).toHaveBeenCalledWith('listo', 'tonos');

		const { elegir, guia } = controles();
		elegir.click();
		flushSync();
		expect(gotoMock).toHaveBeenCalledWith('/config/audio/sonidos');

		guia.click();
		flushSync();
		expect(gotoMock).toHaveBeenCalledWith('/ayuda/sonidos?de=efectos');
	});

	it('el botón Atrás vuelve a Sonido y música', () => {
		instancia = mount(PaginaEfectos, { target: document.body });
		flushSync();

		const volver = [...document.body.querySelectorAll('button')].find(
			(b) => b.getAttribute('aria-label') === M.componentes.botonVolver.atras
		);
		volver?.click();
		flushSync();
		expect(gotoMock).toHaveBeenCalledWith('/config/audio');
	});
});
