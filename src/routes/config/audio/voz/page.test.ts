// @vitest-environment jsdom
//
// Página /config/audio/voz: el h1 nombra la fila y el contenido de
// AjustesVoz va en el orden fijo, sin encabezado propio.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaVoz from './+page.svelte';
import { M } from '$lib/mensajes/ui';

const { gotoMock } = vi.hoisted(() => ({
	gotoMock: vi.fn()
}));

vi.mock('@capacitor/core', () => ({
	registerPlugin: () => ({ activo: () => Promise.resolve({ activo: false }) }),
}));

vi.mock('@capacitor-community/text-to-speech', () => ({
	TextToSpeech: {
		speak: () => Promise.resolve(),
		stop: () => Promise.resolve(),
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
	anunciarPolite: vi.fn(),
	anunciarAssertive: vi.fn()
}));

describe('página de Voz de la sesión', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		gotoMock.mockClear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('el h1 toma el foco y el contenido sigue el orden fijo', () => {
		instancia = mount(PaginaVoz, { target: document.body });
		flushSync();

		expect(document.title).toBe(M.configuracion.audio.voz.titulo);
		const h1 = document.body.querySelector('h1');
		expect(h1?.textContent?.trim()).toBe(M.configuracion.audio.voz.titulo);
		expect(document.activeElement).toBe(h1);
		expect(document.body.querySelectorAll('h2')).toHaveLength(0);

		const linea = [...document.body.querySelectorAll('p')].find(
			(p) => p.textContent === M.configuracion.audio.voz.descripcion
		);
		const interruptor = document.body.querySelector('button.fila-configuracion') as HTMLButtonElement;
		const deslizador = document.body.querySelector('input[type="range"]') as HTMLInputElement;
		const grupo = document.body.querySelector('fieldset') as HTMLFieldSetElement;
		expect(linea).toBeDefined();
		expect(interruptor.getAttribute('role')).toBe('switch');
		expect(interruptor.getAttribute('aria-checked')).toBe('true');
		expect(interruptor.textContent).toContain(M.configuracion.audio.voz.titulo);
		expect(deslizador.getAttribute('aria-label')).toBe(M.configuracion.audio.voz.volumen);
		expect(grupo.querySelector('legend')?.textContent?.trim()).toBe(M.configuracion.audio.voz.velocidad);
		for (const [anterior, siguiente] of [
			[linea, interruptor],
			[interruptor, deslizador],
			[deslizador, grupo]
		] as const) {
			expect(anterior!.compareDocumentPosition(siguiente) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		}
	});

	it('el botón Atrás vuelve a Sonido y música', () => {
		instancia = mount(PaginaVoz, { target: document.body });
		flushSync();

		const volver = [...document.body.querySelectorAll('button')].find(
			(b) => b.getAttribute('aria-label') === M.componentes.botonVolver.atras
		);
		volver?.click();
		flushSync();
		expect(gotoMock).toHaveBeenCalledWith('/config/audio');
	});
});
