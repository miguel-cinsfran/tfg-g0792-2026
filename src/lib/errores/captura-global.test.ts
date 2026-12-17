// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const { sonarMock, guardarErrorMock } = vi.hoisted(() => ({
	sonarMock: vi.fn(),
	guardarErrorMock: vi.fn(),
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: sonarMock,
}));

vi.mock('./registro', () => ({
	guardarError: guardarErrorMock,
}));

const MENSAJE =
	'Se produjo un error. Si la app no responde, vuelve a Inicio.';

function region(): HTMLElement {
	return document.getElementById('live-assertive') as HTMLElement;
}

async function instalar(): Promise<() => void> {
	const { instalarCapturaGlobal } = await import('./captura-global');
	return instalarCapturaGlobal();
}

beforeEach(() => {
	vi.resetModules();
	vi.useFakeTimers();
	vi.setSystemTime(new Date(2026, 0, 1, 12, 0, 0));
	sonarMock.mockClear();
	guardarErrorMock.mockClear();
	document.body.innerHTML = '<div id="live-assertive"></div>';
});

afterEach(() => {
	vi.useRealTimers();
	document.body.innerHTML = '';
});

describe('instalarCapturaGlobal', () => {
	it('calla ante el aviso interno de ResizeObserver', async () => {
		const desinstalar = await instalar();
		const evento = new Event('error');
		Object.defineProperty(evento, 'message', {
			value: 'ResizeObserver loop completed with undelivered notifications.',
		});
		window.dispatchEvent(evento);
		vi.advanceTimersByTime(50);

		expect(region().textContent).toBe('');
		expect(guardarErrorMock).not.toHaveBeenCalled();
		expect(sonarMock).not.toHaveBeenCalled();
		desinstalar();
	});

	it('anuncia y guarda un error que no es ese aviso', async () => {
		const desinstalar = await instalar();
		window.dispatchEvent(new Event('error'));
		vi.advanceTimersByTime(50);

		expect(region().textContent).toBe(MENSAJE);
		expect(guardarErrorMock).toHaveBeenCalled();
		desinstalar();
	});

	it('anuncia una promesa rechazada sin atrapar', async () => {
		const desinstalar = await instalar();
		window.dispatchEvent(new Event('unhandledrejection'));
		vi.advanceTimersByTime(50);

		expect(region().textContent).toBe(MENSAJE);
		expect(sonarMock).toHaveBeenCalledWith('error');
		desinstalar();
	});

	it('anuncia un error sin atrapar', async () => {
		const desinstalar = await instalar();
		window.dispatchEvent(new Event('error'));
		vi.advanceTimersByTime(50);

		expect(region().textContent).toBe(MENSAJE);
		desinstalar();
	});

	it('anuncia una sola vez varios errores dentro de 5 segundos', async () => {
		const desinstalar = await instalar();
		window.dispatchEvent(new Event('unhandledrejection'));
		vi.advanceTimersByTime(50);
		expect(region().textContent).toBe(MENSAJE);

		region().textContent = '';
		vi.advanceTimersByTime(2000);
		window.dispatchEvent(new Event('unhandledrejection'));
		window.dispatchEvent(new Event('error'));
		vi.advanceTimersByTime(50);

		expect(region().textContent).toBe('');
		desinstalar();
	});

	it('vuelve a anunciar pasados 5 segundos desde el último anuncio', async () => {
		const desinstalar = await instalar();
		window.dispatchEvent(new Event('unhandledrejection'));
		vi.advanceTimersByTime(50);
		expect(region().textContent).toBe(MENSAJE);

		region().textContent = '';
		vi.advanceTimersByTime(6000);
		window.dispatchEvent(new Event('unhandledrejection'));
		vi.advanceTimersByTime(50);

		expect(region().textContent).toBe(MENSAJE);
		desinstalar();
	});

	it('deja de anunciar después de desinstalar', async () => {
		const desinstalar = await instalar();
		desinstalar();
		window.dispatchEvent(new Event('unhandledrejection'));
		vi.advanceTimersByTime(50);

		expect(region().textContent).toBe('');
	});

	it('no anuncia una promesa rechazada pasada la ventana después de desinstalar', async () => {
		const desinstalar = await instalar();
		desinstalar();
		vi.advanceTimersByTime(6000);
		window.dispatchEvent(new Event('unhandledrejection'));
		vi.advanceTimersByTime(50);

		expect(region().textContent).toBe('');
	});

	it('no anuncia un error sin atrapar pasada la ventana después de desinstalar', async () => {
		const desinstalar = await instalar();
		desinstalar();
		vi.advanceTimersByTime(6000);
		window.dispatchEvent(new Event('error'));
		vi.advanceTimersByTime(50);

		expect(region().textContent).toBe('');
	});
});
