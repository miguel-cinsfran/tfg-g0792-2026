// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { anunciarEnTurno, anunciarYa } from './anunciar-ya';

const estado = vi.hoisted(() => ({
	plataformaNativa: false,
	pluginDisponible: false,
	anunciar: vi.fn(),
}));

vi.mock('@capacitor/core', () => ({
	Capacitor: {
		isNativePlatform: () => estado.plataformaNativa,
		isPluginAvailable: () => estado.pluginDisponible,
	},
	registerPlugin: () => ({
		anunciar: (opciones: { texto: string; espera?: boolean }) => estado.anunciar(opciones),
	}),
}));

function region(): HTMLElement {
	return document.getElementById('live-polite') as HTMLElement;
}

beforeEach(() => {
	document.body.innerHTML = '';
	const viva = document.createElement('div');
	viva.id = 'live-polite';
	document.body.appendChild(viva);
	vi.useFakeTimers();
	estado.plataformaNativa = false;
	estado.pluginDisponible = false;
	estado.anunciar.mockReset();
	estado.anunciar.mockResolvedValue(undefined);
});

afterEach(() => {
	vi.useRealTimers();
});

describe('anunciarYa', () => {
	it('con plataforma nativa y plugin pide al sistema y deja la región vacía', () => {
		estado.plataformaNativa = true;
		estado.pluginDisponible = true;

		anunciarYa('5');
		vi.advanceTimersByTime(50);

		expect(estado.anunciar).toHaveBeenCalledWith({ texto: '5' });
		expect(region().textContent).toBe('');
	});

	it('si la llamada al plugin falla, el texto termina en la región cortés', async () => {
		estado.plataformaNativa = true;
		estado.pluginDisponible = true;
		estado.anunciar.mockRejectedValue(new Error('fallo del puente'));

		anunciarYa('En pausa');
		await vi.advanceTimersByTimeAsync(50);

		expect(region().textContent).toBe('En pausa');
	});

	it('sin plataforma nativa va a la región y no llama al plugin', async () => {
		anunciarYa('Reanudado');
		await vi.advanceTimersByTimeAsync(50);

		expect(region().textContent).toBe('Reanudado');
		expect(estado.anunciar).not.toHaveBeenCalled();
	});

	it('con plataforma nativa pero sin plugin va a la región', async () => {
		estado.plataformaNativa = true;

		anunciarYa('Se inicia en 15 segundos');
		await vi.advanceTimersByTimeAsync(50);

		expect(region().textContent).toBe('Se inicia en 15 segundos');
		expect(estado.anunciar).not.toHaveBeenCalled();
	});

	it('anunciarEnTurno pide espera al plugin y no corta la región', async () => {
		estado.plataformaNativa = true;
		estado.pluginDisponible = true;

		anunciarEnTurno('Faltan 10 segundos. Ponte en posición.');
		await vi.advanceTimersByTimeAsync(50);

		expect(estado.anunciar).toHaveBeenCalledWith({
			texto: 'Faltan 10 segundos. Ponte en posición.',
			espera: true,
		});
		expect(region().textContent).toBe('');
	});

	it('anunciarEnTurno sin plugin cae en la región cortés', async () => {
		anunciarEnTurno('Faltan 20 segundos. Después, serie 2 de 3, 10 repeticiones.');
		await vi.advanceTimersByTimeAsync(50);

		expect(region().textContent).toBe('Faltan 20 segundos. Después, serie 2 de 3, 10 repeticiones.');
		expect(estado.anunciar).not.toHaveBeenCalled();
	});

	it('un texto vacío no hace nada', async () => {
		estado.plataformaNativa = true;
		estado.pluginDisponible = true;

		anunciarYa('');
		await vi.advanceTimersByTimeAsync(50);

		expect(estado.anunciar).not.toHaveBeenCalled();
		expect(region().textContent).toBe('');
	});
});
