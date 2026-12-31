// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class ContextoFalso {
	state: AudioContextState = 'suspended';
	bloqueado = false;
	reanudaciones = 0;
	suspensiones = 0;

	resume(): Promise<void> {
		this.reanudaciones += 1;
		if (!this.bloqueado) this.state = 'running';
		return Promise.resolve();
	}

	suspend(): Promise<void> {
		this.suspensiones += 1;
		this.state = 'suspended';
		return Promise.resolve();
	}
}

beforeEach(() => {
	vi.resetModules();
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('contexto de audio compartido', () => {
	it('sin AudioContext todo queda en silencio y sin lanzar', async () => {
		vi.stubGlobal('AudioContext', undefined);
		const compartido = await import('./contexto-compartido');
		expect(compartido.contextoDeAudio()).toBeNull();
		expect(() => compartido.dormir()).not.toThrow();
		expect(() => compartido.despertar()).not.toThrow();
		expect(() => compartido.desbloquear()).not.toThrow();
	});

	it('crea un solo contexto al primer uso', async () => {
		const contexto = new ContextoFalso();
		const creados = vi.fn(function () {
			return contexto;
		});
		vi.stubGlobal('AudioContext', creados);
		const compartido = await import('./contexto-compartido');
		expect(compartido.contextoDeAudio()).toBe(contexto);
		expect(compartido.contextoDeAudio()).toBe(contexto);
		expect(creados).toHaveBeenCalledTimes(1);
	});

	it('dormir suspende y despertar reanuda', async () => {
		const contexto = new ContextoFalso();
		vi.stubGlobal('AudioContext', function () {
			return contexto;
		});
		const compartido = await import('./contexto-compartido');
		compartido.dormir();
		expect(contexto.suspensiones).toBe(1);
		compartido.despertar();
		expect(contexto.reanudaciones).toBe(1);
		expect(contexto.state).toBe('running');
	});

	it('con el contexto bloqueado el primer toque lo reanuda', async () => {
		const contexto = new ContextoFalso();
		contexto.bloqueado = true;
		vi.stubGlobal('AudioContext', function () {
			return contexto;
		});
		const oyentes = new Map<string, (evento: unknown) => void>();
		vi.spyOn(window, 'addEventListener').mockImplementation((tipo, fn) => {
			oyentes.set(tipo, fn as (evento: unknown) => void);
		});
		const borrados = vi.spyOn(window, 'removeEventListener');
		const compartido = await import('./contexto-compartido');

		compartido.despertar();
		expect(oyentes.has('pointerdown')).toBe(true);
		expect(oyentes.has('keydown')).toBe(true);

		contexto.bloqueado = false;
		oyentes.get('pointerdown')?.({});
		expect(contexto.state).toBe('running');
		expect(contexto.reanudaciones).toBe(2);
		expect(borrados).toHaveBeenCalledWith('pointerdown', expect.any(Function));
		expect(borrados).toHaveBeenCalledWith('keydown', expect.any(Function));
	});
});
