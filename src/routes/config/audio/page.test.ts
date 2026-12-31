// @vitest-environment jsdom
//
// Página /config/audio: cuatro filas con el estado y el volumen guardado,
// una por cada parte de Sonido y música. Cada fila abre su pantalla.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaAudio from './+page.svelte';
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

function instalarRegiones(): void {
	const polite = document.createElement('div');
	polite.id = 'live-polite';
	document.body.append(polite);
}

function filas(): HTMLButtonElement[] {
	return [...document.body.querySelectorAll('button.fila-configuracion')] as HTMLButtonElement[];
}

describe('página de Sonido y música: lista de cuatro filas', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		instalarRegiones();
		localStorage.clear();
		gotoMock.mockClear();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('muestra solo el título y cuatro filas en orden, sin otros controles', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		expect(document.title).toBe(M.configuracion.audio.titulo);
		expect(document.body.querySelector('h1')?.textContent?.trim()).toBe(M.configuracion.audio.titulo);
		expect(document.body.querySelector('h2')).toBeNull();
		expect(document.body.querySelectorAll('input, fieldset, select')).toHaveLength(0);
		expect(filas().map((b) => b.querySelector('span')?.firstElementChild?.textContent?.trim())).toEqual([
			M.configuracion.audio.musica,
			M.configuracion.audio.efectosDeSonido,
			M.configuracion.audio.vozKin,
			M.configuracion.audio.voz.titulo
		]);
		expect(document.activeElement).toBe(document.body.querySelector('h1'));
	});

	it.each([
		{
			nombre: 'valores de fábrica',
			guardado: {} as Record<string, string>,
			detalles: ['Activada, 15 %', 'Activados, 100 %', 'Activada, 100 %', 'Activada, 100 %']
		},
		{
			nombre: 'estados y volúmenes guardados',
			guardado: {
				'musica-activada': '1',
				'volumen-musica': '0.5',
				'sonidos-activados': '0',
				'volumen-efectos': '0.4',
				'voz-kin-activada': '1',
				'volumen-voz-kin': '0.3',
				'voz-activada': '0',
				'voz-volumen': '0.7'
			},
			detalles: ['Activada, 50 %', 'Desactivados', 'Activada, 30 %', 'Desactivada']
		}
	])('la lista dice lo guardado con $nombre', ({ guardado, detalles }) => {
		for (const [clave, valor] of Object.entries(guardado)) localStorage.setItem(clave, valor);
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		const titulos = [
			M.configuracion.audio.musica,
			M.configuracion.audio.efectosDeSonido,
			M.configuracion.audio.vozKin,
			M.configuracion.audio.voz.titulo
		];
		expect(filas().map((b) => b.getAttribute('aria-label'))).toEqual(
			titulos.map((titulo, i) => M.configuracion.audio.etiquetaFila(titulo, detalles[i]!))
		);
		expect(filas().map((b) => b.querySelectorAll('span')[2]?.textContent?.trim())).toEqual(detalles);
	});

	it('cada fila abre su pantalla y el botón Atrás vuelve al índice', () => {
		instancia = mount(PaginaAudio, { target: document.body });
		flushSync();

		const destinos = [
			'/config/audio/musica',
			'/config/audio/efectos',
			'/config/audio/kin',
			'/config/audio/voz'
		];
		for (const [i, fila] of filas().entries()) {
			gotoMock.mockClear();
			fila.click();
			flushSync();
			expect(gotoMock).toHaveBeenCalledWith(destinos[i]);
		}

		const volver = [...document.body.querySelectorAll('button')].find(
			(b) => b.getAttribute('aria-label') === M.componentes.botonVolver.atras
		);
		gotoMock.mockClear();
		volver?.click();
		flushSync();
		expect(gotoMock).toHaveBeenCalledWith('/config');
	});
});
