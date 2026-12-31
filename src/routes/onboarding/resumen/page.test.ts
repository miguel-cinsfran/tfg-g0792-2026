// @vitest-environment jsdom
//
// El resumen, como el resto del alta, tiene botón Atrás para volver a
// corregir un dato. La aserción va sobre el rol y el nombre accesible ('Atras', el mismo de
// las demás pantallas), nunca sobre clases de CSS.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaResumen from './+page.svelte';
import { estadoOnboardingCompleto } from '$lib/../../tests/fixtures/onboarding-base';
import { popularCatalogo } from '$lib/catalogo/cargar';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { M } from '$lib/mensajes/ui';
import { mensajePara } from '$lib/errores/mensajes';

// jsdom no trae ResizeObserver (BarraAccion lo usa en mount); stub inerte.
class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

const estadoMock = vi.hoisted(() => ({
	estado: null as ReturnType<typeof estadoOnboardingCompleto> | null,
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	pasoAnteriorMock: vi.fn(),
	finalizarMock: vi.fn()
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args)
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string, params?: Record<string, string>) => {
		if (!params) return ruta;
		return ruta.replace('[tema]', params.tema ?? '');
	}
}));

vi.mock('$lib/onboarding/estado', () => ({
	obtener: () => estadoMock.estado,
	pasoPendiente: () => '/onboarding/evaluacion/core',
	puedeVisitar: () => true,
	pasoAnterior: (...args: unknown[]) => estadoMock.pasoAnteriorMock(...args)
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: () => {},
	anunciarAssertive: (...args: unknown[]) => estadoMock.anunciarAssertiveMock(...args)
}));

vi.mock('$lib/onboarding/finalizar', async (importOriginal) => {
	const real = await importOriginal<typeof import('$lib/onboarding/finalizar')>();
	return {
		finalizar: (...args: unknown[]) => estadoMock.finalizarMock(...args),
		construirPerfil: real.construirPerfil
	};
});

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args)
}));

// El recorrido que no prueba los consejos los apaga antes de tocar los
// botones: así la navegación que comprueba cada prueba sigue siendo directa.
beforeEach(() => {
	localStorage.setItem('consejos-de-kin', '0');
	localStorage.removeItem('consejos-vistos');
});

describe('Resumen del alta', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.gotoMock.mockReset();
		estadoMock.pasoAnteriorMock.mockReset();
		estadoMock.finalizarMock.mockReset();
		estadoMock.finalizarMock.mockResolvedValue(undefined);
		estadoMock.anunciarAssertiveMock.mockReset();
		estadoMock.estado = estadoOnboardingCompleto();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function botonAtras(): HTMLButtonElement | undefined {
		return Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.getAttribute('aria-label') === M.componentes.botonVolver.atras
		);
	}

	it('expone un control "Atrás" como las demás pantallas del alta', () => {
		instancia = mount(PaginaResumen, { target: document.body });
		flushSync();

		expect(botonAtras()).toBeDefined();
	});

	it('con anclaje, activar Atrás navega al paso anterior (evaluacion/core)', () => {
		estadoMock.pasoAnteriorMock.mockReturnValue('/onboarding/evaluacion/core');
		instancia = mount(PaginaResumen, { target: document.body });
		flushSync();

		botonAtras()?.click();
		flushSync();

		expect(estadoMock.pasoAnteriorMock).toHaveBeenCalledWith('/onboarding/resumen');
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/onboarding/evaluacion/core');
	});

	it('sin anclaje, activar Atrás navega a evaluacion/core (paso anterior real)', () => {		estadoMock.estado = estadoOnboardingCompleto({ tiene_anclaje: false });
		estadoMock.pasoAnteriorMock.mockReturnValue('/onboarding/evaluacion/core');
		instancia = mount(PaginaResumen, { target: document.body });
		flushSync();

		botonAtras()?.click();
		flushSync();

		expect(estadoMock.pasoAnteriorMock).toHaveBeenCalledWith('/onboarding/resumen');
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/onboarding/evaluacion/core');
	});
});

describe('Resumen: error al finalizar', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		const live = document.createElement('div');
		live.id = 'live-assertive';
		live.setAttribute('role', 'alert');
		live.setAttribute('aria-live', 'assertive');
		document.body.appendChild(live);
		estadoMock.gotoMock.mockReset();
		estadoMock.anunciarAssertiveMock.mockReset();
		estadoMock.finalizarMock.mockReset();
		estadoMock.estado = estadoOnboardingCompleto();
		estadoMock.anunciarAssertiveMock.mockImplementation((msg: string) => {
			const region = document.getElementById('live-assertive');
			if (!region) return;
			region.textContent = '';
			setTimeout(() => { region.textContent = msg as string; }, 50);
		});
		estadoMock.finalizarMock.mockRejectedValue(new Error('fail'));
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.useRealTimers();
	});

	it('al fallar finalizar muestra el mensaje sin role alert y lo anuncia por assertive', async () => {
		vi.useFakeTimers();
		instancia = mount(PaginaResumen, { target: document.body });
		flushSync();
		const boton = Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent?.trim() === M.onboarding.resumen.botonEmpezar) as HTMLButtonElement;
		expect(boton).toBeDefined();
		document.querySelector<HTMLInputElement>('input[name^="consejos-"][value="no"]')?.click();
		flushSync();
		boton.click();
		flushSync();
		await vi.advanceTimersByTimeAsync(60);
		flushSync();
		const esperado = mensajePara('ERR-DB-WRITE');
		const parrafo = Array.from(document.body.querySelectorAll('p')).find((p) => p.textContent === esperado) as HTMLElement;
		expect(parrafo).toBeDefined();
		expect(parrafo.textContent).toBe(esperado);
		expect(parrafo.getAttribute('role')).toBeNull();
		const region = document.getElementById('live-assertive') as HTMLElement;
		expect(region.textContent).toBe(esperado);
	});
});

describe('Resumen: empezar abre la sesion', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.gotoMock.mockReset();
		estadoMock.finalizarMock.mockReset();
		estadoMock.finalizarMock.mockResolvedValue(undefined);
		estadoMock.estado = estadoOnboardingCompleto();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function botonEmpezar(): HTMLButtonElement {
		const boton = Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === M.onboarding.resumen.botonEmpezar
		);
		if (!boton) throw new Error('No hay boton de empezar');
		return boton as HTMLButtonElement;
	}

	it('navega a /sesion, no al inicio', async () => {
		instancia = mount(PaginaResumen, { target: document.body });
		flushSync();

		document.querySelector<HTMLInputElement>('input[name^="consejos-"][value="no"]')?.click();
		flushSync();
		botonEmpezar().click();
		flushSync();
		await vi.waitFor(() => {
			expect(estadoMock.gotoMock).toHaveBeenCalledWith('/sesion');
		});
	});

	it('si falla el guardado no navega a ningun lado', async () => {
		estadoMock.finalizarMock.mockRejectedValue(new Error('fail'));
		instancia = mount(PaginaResumen, { target: document.body });
		flushSync();

		document.querySelector<HTMLInputElement>('input[name^="consejos-"][value="no"]')?.click();
		flushSync();
		botonEmpezar().click();
		flushSync();
		await vi.waitFor(() => {
			expect(estadoMock.finalizarMock).toHaveBeenCalled();
		});
		flushSync();

		expect(estadoMock.gotoMock).not.toHaveBeenCalledWith('/sesion');
		expect(estadoMock.gotoMock).not.toHaveBeenCalledWith('/');
	});

	it('el enlace Ayuda abre el tema del plan', () => {
		instancia = mount(PaginaResumen, { target: document.body });
		flushSync();

		const ayuda = [...document.body.querySelectorAll('a')].find(
			(a) => a.textContent?.trim() === M.onboarding.resumen.botonAyuda
		);
		expect(ayuda, 'enlace Ayuda presente').not.toBeUndefined();
		expect(ayuda?.getAttribute('href')).toBe('/ayuda/plan');
	});
});

describe('Resumen: contenido del alta', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		popularCatalogo(catalogoRaw);
		estadoMock.gotoMock.mockReset();
		estadoMock.finalizarMock.mockReset();
		estadoMock.finalizarMock.mockResolvedValue(undefined);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function texto(): string {
		return document.body.textContent ?? '';
	}

	it('completo con anclaje: nivel con porque, una linea por prueba y plan sin frases de fuera', () => {
		estadoMock.estado = estadoOnboardingCompleto();
		instancia = mount(PaginaResumen, { target: document.body });
		flushSync();

		expect(texto()).toContain('Es el resultado más frecuente de tus cuatro pruebas.');
		expect(texto()).toContain('Empujar: 15 flexiones');
		expect(texto()).toContain('Tirar: 10 repeticiones de remo');
		expect(texto()).toContain('Piernas: 20 sentadillas');
		expect(texto()).toContain('Abdomen: 45 segundos de plancha');
		expect(texto()).toContain('3 días por semana, sesiones de hasta 30 minutos.');
		expect(texto()).toContain('Primera sesión,');
		expect(texto()).not.toContain('no tienes barra ni anclaje');
		expect(texto()).not.toContain('deja fuera');
	});

	it('sin anclaje: Tirar no se probo y el plan lo dice con su causa', () => {
		estadoMock.estado = estadoOnboardingCompleto({ tiene_anclaje: false, reps_pull: null });
		instancia = mount(PaginaResumen, { target: document.body });
		flushSync();

		expect(texto()).toContain('Tirar: prueba omitida, sin barra ni anclaje.');
		expect(texto()).toContain(
			'Tu plan no incluye ejercicios de tirar porque requieren una barra o un anclaje.'
		);
		expect(texto()).toContain('de tus tres pruebas');
	});

	it('con dolor en munecas: Empujar no se probo y el plan lo dice con su causa', () => {
		estadoMock.estado = estadoOnboardingCompleto({
			zonas_dolor_preexistente: ['muñecas'],
			reps_push: null
		});
		instancia = mount(PaginaResumen, { target: document.body });
		flushSync();

		expect(texto()).toContain('Empujar: prueba omitida por dolor en muñecas.');
		expect(texto()).toContain(
			'Tu plan no incluye los ejercicios que involucran tus zonas con dolor: muñecas.'
		);
	});
});

describe('Resumen: consejos y destinos', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.setItem('consejos-de-kin', '0');
		localStorage.removeItem('consejos-vistos');
		estadoMock.gotoMock.mockReset();
		estadoMock.finalizarMock.mockReset();
		estadoMock.finalizarMock.mockResolvedValue(undefined);
		estadoMock.estado = estadoOnboardingCompleto();
		popularCatalogo(catalogoRaw);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function boton(texto: string): HTMLButtonElement | undefined {
		return [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto);
	}

	function radio(valor: string): HTMLInputElement | null {
		return document.querySelector(`input[name^="consejos-"][value="${valor}"]`);
	}

	function dialogo(): HTMLElement | null {
		return document.querySelector('[role="dialog"]');
	}

	it('el globo del resumen nombra a Ana', () => {
		estadoMock.estado = estadoOnboardingCompleto({ nombre: 'Ana' });
		instancia = mount(PaginaResumen, { target: document.body });
		flushSync();

		expect(document.getElementById('consejos-descripcion')?.textContent)
			.toBe(M.onboarding.resumen.descripcionConsejos('Ana'));
		expect(document.querySelector('.globo')?.textContent).toContain('Ana');
	});

	it('el grupo trae Sí marcado de fábrica, con su título y descripción', () => {
		localStorage.removeItem('consejos-de-kin');
		instancia = mount(PaginaResumen, { target: document.body });
		flushSync();

		const grupo = document.getElementById('consejos-de-kin');
		const titulo = [...document.querySelectorAll('h2')].find(
			(h) => h.textContent?.trim() === M.onboarding.resumen.tituloConsejos
		);
		expect(titulo).toBeDefined();
		expect(grupo?.getAttribute('aria-labelledby')).toBe(titulo?.id);
		expect(document.getElementById('consejos-descripcion')?.textContent).toBe(
			M.onboarding.resumen.descripcionConsejos('Persona de prueba')
		);
		expect(grupo?.getAttribute('aria-describedby')).toBe('consejos-descripcion');
		expect(radio('si')?.checked).toBe(true);
		expect(radio('no')?.checked).toBe(false);
	});

	it('los consejos ponen el título, la explicación y la primera opción en ese orden', () => {
		localStorage.removeItem('consejos-de-kin');
		instancia = mount(PaginaResumen, { target: document.body });
		flushSync();

		const titulo = [...document.querySelectorAll('h2')].find(
			(h) => h.textContent?.trim() === M.onboarding.resumen.tituloConsejos
		);
		const parrafo = document.getElementById('consejos-descripcion');
		const primeraOpcion = document.querySelector('input[name^="consejos-"]');
		expect(titulo).toBeDefined();
		expect(parrafo?.textContent).toBe(M.onboarding.resumen.descripcionConsejos('Persona de prueba'));
		expect(primeraOpcion).not.toBeNull();
		expect(
			titulo!.compareDocumentPosition(parrafo!) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(
			parrafo!.compareDocumentPosition(primeraOpcion!) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});

	it('el botón principal guarda el perfil, guarda No y abre la sesión', async () => {
		instancia = mount(PaginaResumen, { target: document.body });
		flushSync();

		radio('no')?.click();
		flushSync();
		boton(M.onboarding.resumen.botonEmpezar)?.click();
		flushSync();
		await vi.waitFor(() => expect(estadoMock.finalizarMock).toHaveBeenCalled());

		await vi.waitFor(() => {
			expect(estadoMock.gotoMock).toHaveBeenCalledWith('/sesion');
		});
		expect(localStorage.getItem('consejos-de-kin')).toBe('0');
	});

	it('el botón secundario guarda el perfil y la respuesta y lleva a Inicio', async () => {
		instancia = mount(PaginaResumen, { target: document.body });
		flushSync();

		radio('no')?.click();
		flushSync();
		boton(M.onboarding.resumen.botonIrInicio)?.click();
		flushSync();
		await vi.waitFor(() => expect(estadoMock.gotoMock).toHaveBeenCalledWith('/'));

		expect(estadoMock.finalizarMock).toHaveBeenCalledOnce();
		expect(localStorage.getItem('consejos-de-kin')).toBe('0');
	});

	it('el consejo del primer entrenamiento dice el nombre de la persona', async () => {
		estadoMock.estado = estadoOnboardingCompleto({ nombre: 'Ana' });
		instancia = mount(PaginaResumen, { target: document.body });
		flushSync();

		boton(M.onboarding.resumen.botonEmpezar)?.click();
		flushSync();
		await vi.waitFor(() => expect(dialogo()).not.toBeNull());

		expect(dialogo()?.querySelector('[data-globo]')?.textContent)
			.toBe('¡Bueno, Ana, llegó la hora! Antes de comenzar, te explico cómo funciona la sesión.');
	});

	it('con Sí, el primer entrenamiento se anuncia antes de entrar a la sesión', async () => {
		instancia = mount(PaginaResumen, { target: document.body });
		flushSync();

		radio('si')?.click();
		flushSync();
		boton(M.onboarding.resumen.botonEmpezar)?.click();
		flushSync();
		await vi.waitFor(() => expect(dialogo()).not.toBeNull());

		expect(dialogo()?.querySelector('h2')?.textContent?.trim()).toBe(
			M.consejos.titulo.primerEntrenamiento
		);
		expect(estadoMock.gotoMock).not.toHaveBeenCalledWith('/sesion');

		for (let i = 0; i < 4; i++) {
			boton(M.kin.dialogo.siguiente)?.click();
			flushSync();
			await new Promise((r) => setTimeout(r, 0));
		}
		boton(M.consejos.entendidoEmpezar)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(estadoMock.gotoMock).toHaveBeenCalledWith('/sesion');
		});
	});

	it('empezar, cerrar y volver a empezar guarda el perfil una sola vez al final', async () => {
		localStorage.setItem('consejos-de-kin', '1');
		localStorage.setItem('consejos-vistos', '[]');
		instancia = mount(PaginaResumen, { target: document.body });
		flushSync();

		boton(M.onboarding.resumen.botonEmpezar)?.click();
		flushSync();
		await vi.waitFor(() => expect(dialogo()).not.toBeNull());
		expect(estadoMock.finalizarMock).not.toHaveBeenCalled();

		document.querySelector<HTMLButtonElement>('[aria-label="Cerrar"]')?.click();
		flushSync();
		expect(dialogo()).toBeNull();
		expect(estadoMock.finalizarMock).not.toHaveBeenCalled();
		expect(boton(M.onboarding.resumen.botonEmpezar)?.getAttribute('aria-disabled')).toBeNull();
		expect(boton(M.onboarding.resumen.botonIrInicio)?.getAttribute('aria-disabled')).toBeNull();

		boton(M.onboarding.resumen.botonEmpezar)?.click();
		flushSync();
		await vi.waitFor(() => expect(dialogo()).not.toBeNull());
		for (let i = 0; i < 4; i++) {
			boton(M.kin.dialogo.siguiente)?.click();
			flushSync();
			await new Promise((r) => setTimeout(r, 0));
		}
		boton(M.consejos.entendidoEmpezar)?.click();
		flushSync();
		await vi.waitFor(() => {
			expect(estadoMock.finalizarMock).toHaveBeenCalledOnce();
			expect(estadoMock.gotoMock).toHaveBeenCalledWith('/sesion');
		});
	});
});
