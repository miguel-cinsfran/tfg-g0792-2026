// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import { M } from '$lib/mensajes/ui';
import MusicaSesion from './MusicaSesion.svelte';

const estadoMock = vi.hoisted(() => ({
	musicaActivada: true,
	callarFondo: vi.fn(),
	reproducirFondo: vi.fn(),
	establecerMusicaActivada: vi.fn(),
	entrar: vi.fn(),
	salir: vi.fn(),
	cambiarMusica: vi.fn(),
	atenuar: vi.fn(),
	avisar: vi.fn()
}));

vi.mock('$lib/sonido/musica', () => ({
	callarFondo: (...args: unknown[]) => estadoMock.callarFondo(...args),
	reproducirFondo: (...args: unknown[]) => estadoMock.reproducirFondo(...args),
	musicaActivada: () => estadoMock.musicaActivada,
	establecerMusicaActivada: (...args: unknown[]) => {
		estadoMock.establecerMusicaActivada(...args);
		estadoMock.musicaActivada = args[0] === true;
	}
}));

vi.mock('$lib/sesion/acompanar', () => ({
	acompanante: {
		entrar: (...args: unknown[]) => estadoMock.entrar(...args),
		salir: (...args: unknown[]) => estadoMock.salir(...args),
		cambiarMusica: (...args: unknown[]) => estadoMock.cambiarMusica(...args),
		atenuar: (...args: unknown[]) => estadoMock.atenuar(...args)
	}
}));

vi.mock('$lib/a11y/avisar.svelte', () => ({
	avisar: (...args: unknown[]) => estadoMock.avisar(...args)
}));

describe('MusicaSesion', () => {
	let instancia: ReturnType<typeof mount> | null = null;

	function filaMusica(): HTMLButtonElement {
		return document.body.querySelector('button') as HTMLButtonElement;
	}

	function filaAtenuar(): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(el) => el.getAttribute('aria-label')?.startsWith(M.sesion.atenuarMusica)
		);
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.musicaActivada = true;
		for (const mock of [
			estadoMock.callarFondo,
			estadoMock.reproducirFondo,
			estadoMock.establecerMusicaActivada,
			estadoMock.entrar,
			estadoMock.salir,
			estadoMock.cambiarMusica,
			estadoMock.atenuar,
			estadoMock.avisar
		]) {
			mock.mockReset();
		}
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = null;
	});

	it('la fila de musica se separa del contenido anterior con mt-6', () => {
		instancia = mount(MusicaSesion, { target: document.body });
		flushSync();

		const fila = filaMusica();
		expect(fila).not.toBeNull();
		expect(fila.parentElement?.className).toContain('mt-6');
	});

	it('al entrar calla el fondo y al salir lo devuelve', () => {
		instancia = mount(MusicaSesion, { target: document.body });
		flushSync();

		expect(estadoMock.callarFondo).toHaveBeenCalledOnce();
		expect(estadoMock.entrar).toHaveBeenCalledOnce();
		expect(estadoMock.reproducirFondo).not.toHaveBeenCalled();
		expect(estadoMock.salir).not.toHaveBeenCalled();

		unmount(instancia);
		instancia = null;

		expect(estadoMock.salir).toHaveBeenCalledOnce();
		expect(estadoMock.reproducirFondo).toHaveBeenCalledOnce();
	});

	it('el interruptor apaga y enciende la cancion de la serie', () => {
		instancia = mount(MusicaSesion, { target: document.body });
		flushSync();
		const fila = filaMusica();

		fila.click();
		flushSync();
		expect(estadoMock.cambiarMusica).toHaveBeenLastCalledWith(false);

		fila.click();
		flushSync();
		expect(estadoMock.cambiarMusica).toHaveBeenLastCalledWith(true);
	});

	it('con la musica activada la fila de atenuar esta justo despues y empieza desactivada', () => {
		instancia = mount(MusicaSesion, { target: document.body });
		flushSync();

		const atenuar = filaAtenuar();
		expect(atenuar).toBeDefined();
		expect(atenuar?.previousElementSibling).toBe(filaMusica());
		expect(atenuar?.textContent).toContain(M.sesion.atenuarMusica);
		expect(atenuar?.getAttribute('aria-label')).toBe(M.sesion.ariaAtenuarMusica.desactivado);
		expect(atenuar?.querySelector('[aria-hidden="true"]')).not.toBeNull();
	});

	it('al tocar atenuar avisa, cambia el nombre accesible y mantiene el foco', () => {
		instancia = mount(MusicaSesion, { target: document.body });
		flushSync();
		const atenuar = filaAtenuar() as HTMLButtonElement;

		atenuar.focus();
		atenuar.click();
		flushSync();

		expect(estadoMock.atenuar).toHaveBeenLastCalledWith(true);
		expect(atenuar.getAttribute('aria-label')).toBe(M.sesion.ariaAtenuarMusica.activado);
		expect(estadoMock.avisar).toHaveBeenLastCalledWith(M.sesion.avisoMusicaAtenuada, 'exito');
		expect(document.activeElement).toBe(atenuar);
	});

	it('al desactivar atenuar avisa y vuelve el nombre accesible', () => {
		instancia = mount(MusicaSesion, { target: document.body });
		flushSync();
		const atenuar = filaAtenuar() as HTMLButtonElement;

		atenuar.click();
		flushSync();
		atenuar.click();
		flushSync();

		expect(estadoMock.atenuar).toHaveBeenLastCalledWith(false);
		expect(atenuar.getAttribute('aria-label')).toBe(M.sesion.ariaAtenuarMusica.desactivado);
		expect(estadoMock.avisar).toHaveBeenLastCalledWith(M.sesion.avisoMusicaSinAtenuar, 'exito');
	});

	it('al apagar la musica la fila sale del DOM y al encenderla vuelve con su estado', () => {
		instancia = mount(MusicaSesion, { target: document.body });
		flushSync();
		const fila = filaMusica();
		(filaAtenuar() as HTMLButtonElement).click();
		flushSync();

		fila.focus();
		fila.click();
		flushSync();
		expect(filaAtenuar()).toBeUndefined();
		expect(document.activeElement).toBe(fila);

		fila.click();
		flushSync();
		expect(filaAtenuar()?.getAttribute('aria-label')).toBe(M.sesion.ariaAtenuarMusica.activado);
		expect(document.activeElement).toBe(fila);
	});

	it('al montar de nuevo la atenuacion empieza desactivada', () => {
		instancia = mount(MusicaSesion, { target: document.body });
		flushSync();
		(filaAtenuar() as HTMLButtonElement).click();
		flushSync();
		unmount(instancia);
		instancia = mount(MusicaSesion, { target: document.body });
		flushSync();

		expect(filaAtenuar()?.getAttribute('aria-label')).toBe(M.sesion.ariaAtenuarMusica.desactivado);
	});
});
