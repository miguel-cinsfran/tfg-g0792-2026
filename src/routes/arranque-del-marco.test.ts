// @vitest-environment jsdom
//
// Arranque del marco: cada paso se hace por separado. Si el primero
// falla, el Atrás del sistema, la pausa de la música y el desplazamiento
// al enfocado siguen disponibles. El fallo va al registro, no a la voz.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import type { ComponentProps } from 'svelte';

const estado = vi.hoisted(() => ({
	pathname: '/',
	esPlataformaNativa: true,
	gestorRegistrado: null as null | ((ev: { canGoBack: boolean }) => void),
	gestorEstado: null as null | ((ev: { isActive: boolean }) => void),
	guardarErrorMock: vi.fn(),
	sonarMock: vi.fn(),
	reanudarMusicaMock: vi.fn(),
	pausarMusicaMock: vi.fn(),
	mesaDormirMock: vi.fn(),
	mesaDespertarMock: vi.fn(),
	ponerAlDiaMock: vi.fn(),
	quitarEntregadasMock: vi.fn(),
	iniciarRecordatoriosMock: vi.fn(),
	ponerRuta: null as null | ((ruta: string) => void),
}));

vi.mock('$app/state', async () => {
	const { SvelteURL } = await import('svelte/reactivity');
	const url = new SvelteURL('http://localhost/');
	estado.ponerRuta = (valor: string) => {
		estado.pathname = valor;
		url.pathname = valor;
	};
	return {
		page: { get url() { return url; } },
	};
});

vi.mock('$app/paths', () => ({ resolve: (ruta: string) => ruta }));

vi.mock('$app/navigation', () => ({
	goto: () => {},
	onNavigate: () => {},
	afterNavigate: () => {},
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estado.sonarMock(...args),
}));

vi.mock('$lib/sonido/musica', () => ({
	reproducirFondo: () => {},
	callarFondo: () => {},
	pausar: (...args: unknown[]) => estado.pausarMusicaMock(...args),
	reanudar: (...args: unknown[]) => estado.reanudarMusicaMock(...args),
}));

vi.mock('$lib/sonido/mesa', () => ({
	mesa: {
		dormir: (...args: unknown[]) => estado.mesaDormirMock(...args),
		despertar: (...args: unknown[]) => estado.mesaDespertarMock(...args),
	},
}));

vi.mock('$lib/errores/registro', async (importOriginal) => {
	const real = await importOriginal<typeof import('$lib/errores/registro')>();
	return {
		...real,
		guardarError: (...args: unknown[]) => estado.guardarErrorMock(...args),
	};
});

vi.mock('@capacitor/core', () => ({
	Capacitor: { isNativePlatform: () => estado.esPlataformaNativa },
}));

vi.mock('@capacitor/app', () => ({
	App: {
		addListener: (evento: string, fn: (ev: unknown) => void) => {
			if (evento === 'backButton')
				estado.gestorRegistrado = fn as (ev: { canGoBack: boolean }) => void;
			if (evento === 'appStateChange')
				estado.gestorEstado = fn as (ev: { isActive: boolean }) => void;
			return Promise.resolve({ remove: () => Promise.resolve() });
		},
		minimizeApp: () => Promise.resolve(),
	},
}));

vi.mock('@capacitor/status-bar', () => ({
	StatusBar: { setBackgroundColor: () => {}, setStyle: () => {} },
	Style: { Light: 'LIGHT', Dark: 'DARK' },
}));

vi.mock('virtual:pwa-register', () => ({ registerSW: () => {} }));

vi.mock('$lib/recordatorios/poner-al-dia', () => ({
	ponerAlDia: (...args: unknown[]) => estado.ponerAlDiaMock(...args),
	quitarEntregadas: (...args: unknown[]) => estado.quitarEntregadasMock(...args),
	iniciarRecordatorios: (...args: unknown[]) => estado.iniciarRecordatoriosMock(...args),
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

import Layout from './+layout.svelte';
import { M } from '$lib/mensajes/ui';

function montar(): ReturnType<typeof mount> {
	const children = (() => {}) as unknown as ComponentProps<typeof Layout>['children'];
	const instancia = mount(Layout, {
		target: document.body,
		props: { data: { perfil: null }, children },
	});
	flushSync();
	return instancia;
}

async function esperarGestor(): Promise<(ev: { canGoBack: boolean }) => void> {
	await vi.waitFor(() => expect(estado.gestorRegistrado).toBeTypeOf('function'));
	return estado.gestorRegistrado as (ev: { canGoBack: boolean }) => void;
}

describe('Arranque del marco (+layout.svelte)', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		estado.esPlataformaNativa = true;
		estado.ponerRuta?.('/');
		estado.gestorRegistrado = null;
		estado.gestorEstado = null;
		estado.guardarErrorMock.mockReset();
		estado.pausarMusicaMock.mockReset();
		estado.reanudarMusicaMock.mockReset();
		estado.mesaDormirMock.mockReset();
		estado.mesaDespertarMock.mockReset();
		estado.ponerAlDiaMock.mockReset();
		estado.quitarEntregadasMock.mockReset();
		estado.iniciarRecordatoriosMock.mockReset();
		Object.defineProperty(navigator, 'serviceWorker', {
			value: {
				getRegistrations: () =>
					Promise.resolve([{ unregister: () => Promise.resolve() }]),
			},
			configurable: true,
		});
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		// @ts-expect-error solo en tests: se vuelve al jsdom sin SW
		delete navigator.serviceWorker;
	});

	it('si falla el primer paso, el Atrás del sistema queda registrado y el fallo va al registro sin anunciarse', async () => {
		Object.defineProperty(navigator, 'serviceWorker', {
			value: { getRegistrations: () => Promise.reject(new Error('fallo al limpiar')) },
			configurable: true,
		});
		instancia = montar();

		const back = await esperarGestor();
		expect(back).toBeTypeOf('function');
		await vi.waitFor(() => {
			expect(estado.gestorEstado).toBeTypeOf('function');
		});
		expect(estado.guardarErrorMock).toHaveBeenCalledOnce();
		expect(estado.guardarErrorMock.mock.calls[0][0]).toBeInstanceOf(Error);
		const region = document.body.querySelector('#live-assertive');
		expect(region?.textContent).toBe('');
	});

	it('la escucha de focusin se instala antes de esperar el primer paso', async () => {
		let liberar: () => void = () => {};
		Object.defineProperty(navigator, 'serviceWorker', {
			value: {
				getRegistrations: () =>
					new Promise((res) => { liberar = () => res([]); }),
			},
			configurable: true,
		});
		instancia = montar();

		const enfocado = document.createElement('button');
		const scroll = vi.fn();
		enfocado.scrollIntoView = scroll;
		document.body.appendChild(enfocado);
		enfocado.dispatchEvent(new Event('focusin', { bubbles: true }));
		expect(scroll).toHaveBeenCalledOnce();

		liberar();
		await esperarGestor();
		expect(estado.guardarErrorMock).not.toHaveBeenCalled();
	});

	it('la pantalla de error muestra Reintentar con el aspecto del botón principal', () => {
		const children = (() => {}) as unknown as ComponentProps<typeof Layout>['children'];
		instancia = mount(Layout, {
			target: document.body,
			props: { data: { error: 'ERR-BOOT-DEXIE' }, children },
		});
		flushSync();

		const boton = [...document.querySelectorAll('button')].find(
			(b) => (b.textContent ?? '').trim() === M.navegacion.botonReintentar
		) as HTMLElement;
		expect(boton, 'existe el botón Reintentar').toBeDefined();
		expect(boton.className).toContain('bg-accion');
		expect(boton.className).toContain('font-bold');
		expect(boton.getAttribute('aria-disabled')).toBeNull();
	});

	it('al tocar Reintentar se intenta recargar la pantalla', () => {
		// jsdom no deja reemplazar location.reload: la propiedad es propia
		// y no configurable. Se observa el intento de recarga por el error
		// de navegación que emite la consola virtual de jsdom.
		type ConsolaVirtual = {
			on: (evento: string, fn: (error: Error) => void) => void;
			off: (evento: string, fn: (error: Error) => void) => void;
		};
		const consola = (window as unknown as { jsdom: { virtualConsole: ConsolaVirtual } }).jsdom.virtualConsole;
		const navegaciones: string[] = [];
		const escuchar = (error: Error): void => { navegaciones.push(error.message); };
		consola.on('jsdomError', escuchar);
		try {
			const children = (() => {}) as unknown as ComponentProps<typeof Layout>['children'];
			instancia = mount(Layout, {
				target: document.body,
				props: { data: { error: 'ERR-BOOT-DEXIE' }, children },
			});
			flushSync();

			const boton = [...document.querySelectorAll('button')].find(
				(b) => (b.textContent ?? '').trim() === M.navegacion.botonReintentar
			) as HTMLElement;
			expect(boton, 'existe el botón Reintentar').toBeDefined();
			boton.click();
			flushSync();
			expect(navegaciones.some((mensaje) => /Not implemented: navigation/.test(mensaje))).toBe(true);
		} finally {
			consola.off('jsdomError', escuchar);
		}
	});

	it('al pasar a segundo plano y al volver pone al día los recordatorios, y al volver quita los entregados', async () => {
		instancia = montar();
		await vi.waitFor(() => expect(estado.gestorEstado).toBeTypeOf('function'));
		const gestor = estado.gestorEstado as (ev: { isActive: boolean }) => void;

		gestor({ isActive: false });
		expect(estado.ponerAlDiaMock).toHaveBeenCalledOnce();
		expect(estado.ponerAlDiaMock).toHaveBeenCalledWith(false);
		expect(estado.quitarEntregadasMock).not.toHaveBeenCalled();

		gestor({ isActive: true });
		expect(estado.ponerAlDiaMock).toHaveBeenCalledTimes(2);
		expect(estado.quitarEntregadasMock).toHaveBeenCalledOnce();
	});

	it('estando en /sesion, al pasar a segundo plano y al volver recibe true', async () => {
		estado.ponerRuta?.('/sesion');
		instancia = montar();
		await vi.waitFor(() => expect(estado.gestorEstado).toBeTypeOf('function'));
		const gestor = estado.gestorEstado as (ev: { isActive: boolean }) => void;
		estado.ponerAlDiaMock.mockClear();

		gestor({ isActive: false });
		expect(estado.ponerAlDiaMock).toHaveBeenCalledWith(true);

		gestor({ isActive: true });
		expect(estado.ponerAlDiaMock).toHaveBeenCalledTimes(2);
		expect(estado.ponerAlDiaMock).toHaveBeenLastCalledWith(true);
	});

	it('al entrar en /sesion y al salir pone al día con true y false', async () => {
		instancia = montar();
		flushSync();
		estado.ponerAlDiaMock.mockClear();

		estado.ponerRuta?.('/sesion');
		flushSync();
		expect(estado.ponerAlDiaMock).toHaveBeenCalledOnce();
		expect(estado.ponerAlDiaMock).toHaveBeenCalledWith(true);

		estado.ponerRuta?.('/');
		flushSync();
		expect(estado.ponerAlDiaMock).toHaveBeenCalledTimes(2);
		expect(estado.ponerAlDiaMock).toHaveBeenLastCalledWith(false);
	});

	it('al montar el marco ejecuta iniciarRecordatorios', async () => {
		instancia = montar();
		await vi.waitFor(() => expect(estado.iniciarRecordatoriosMock).toHaveBeenCalledOnce());
	});

	it('si el marco se desmonta antes de terminar, no quedan gestores registrados', async () => {
		let liberar: () => void = () => {};
		Object.defineProperty(navigator, 'serviceWorker', {
			value: {
				getRegistrations: () =>
					new Promise((res) => { liberar = () => res([]); }),
			},
			configurable: true,
		});
		instancia = montar();
		const enfocado = document.createElement('button');
		const scroll = vi.fn();
		enfocado.scrollIntoView = scroll;
		document.body.appendChild(enfocado);

		unmount(instancia);
		instancia = undefined;
		liberar();
		await new Promise((r) => setTimeout(r, 20));

		expect(estado.gestorRegistrado).toBeNull();
		expect(estado.gestorEstado).toBeNull();
		enfocado.dispatchEvent(new Event('focusin', { bubbles: true }));
		expect(scroll).not.toHaveBeenCalled();
	});
});
