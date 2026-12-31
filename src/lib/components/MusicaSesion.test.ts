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

	function filaAtenuar(): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll<HTMLButtonElement>('[role="switch"]')).find(
			(el) => el.textContent?.includes(M.sesion.atenuarMusica)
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

	it('con la musica activada solo queda Atenuar musica, dentro del contenedor con mt-6', () => {
		instancia = mount(MusicaSesion, { target: document.body });
		flushSync();

		const atenuar = filaAtenuar();
		expect(atenuar).toBeDefined();
		expect(atenuar?.parentElement?.className).toContain('mt-6');
		expect(document.body.querySelectorAll('button')).toHaveLength(1);
		expect(document.body.textContent).not.toContain(M.configuracion.audio.musica);
		expect(atenuar?.textContent).toContain(M.sesion.atenuarMusica);
		expect(atenuar?.getAttribute('aria-checked')).toBe('false');
		expect(atenuar?.querySelector('[aria-hidden="true"]')).not.toBeNull();
	});

	it('con la musica desactivada no queda ningun control ni contenedor', () => {
		estadoMock.musicaActivada = false;
		instancia = mount(MusicaSesion, { target: document.body });
		flushSync();

		expect(filaAtenuar()).toBeUndefined();
		expect(document.body.querySelectorAll('button')).toHaveLength(0);
		expect(document.body.querySelector('.mt-6')).toBeNull();
	});

	it('sin control en la pantalla de dolor no queda ningun control ni contenedor', () => {
		instancia = mount(MusicaSesion, { target: document.body, props: { conControl: false } });
		flushSync();

		expect(filaAtenuar()).toBeUndefined();
		expect(document.body.querySelectorAll('button')).toHaveLength(0);
		expect(document.body.querySelector('.mt-6')).toBeNull();
		expect(estadoMock.callarFondo).toHaveBeenCalledOnce();
		expect(estadoMock.entrar).toHaveBeenCalledOnce();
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

	it('al tocar atenuar avisa, cambia aria-checked y mantiene el foco', () => {
		instancia = mount(MusicaSesion, { target: document.body });
		flushSync();
		const atenuar = filaAtenuar() as HTMLButtonElement;

		atenuar.focus();
		atenuar.click();
		flushSync();

		expect(estadoMock.atenuar).toHaveBeenLastCalledWith(true);
		expect(atenuar.getAttribute('aria-checked')).toBe('true');
		expect(estadoMock.avisar).toHaveBeenLastCalledWith(M.sesion.avisoMusicaAtenuada, 'exito');
		expect(document.activeElement).toBe(atenuar);
	});

	it('al desactivar atenuar avisa y vuelve aria-checked', () => {
		instancia = mount(MusicaSesion, { target: document.body });
		flushSync();
		const atenuar = filaAtenuar() as HTMLButtonElement;

		atenuar.click();
		flushSync();
		atenuar.click();
		flushSync();

		expect(estadoMock.atenuar).toHaveBeenLastCalledWith(false);
		expect(atenuar.getAttribute('aria-checked')).toBe('false');
		expect(estadoMock.avisar).toHaveBeenLastCalledWith(M.sesion.avisoMusicaSinAtenuar, 'exito');
	});

	it('al montar de nuevo la atenuacion empieza desactivada', () => {
		instancia = mount(MusicaSesion, { target: document.body });
		flushSync();
		(filaAtenuar() as HTMLButtonElement).click();
		flushSync();
		unmount(instancia);
		instancia = mount(MusicaSesion, { target: document.body });
		flushSync();

		expect(filaAtenuar()?.getAttribute('aria-checked')).toBe('false');
	});
});
