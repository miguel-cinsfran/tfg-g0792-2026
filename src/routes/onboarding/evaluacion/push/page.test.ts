// @vitest-environment jsdom
//
// Página de evaluacion/push: el error de conteo anuncia assertive (ya
// no polite) con el mismo MENSAJE_INVALIDO que muestra el párrafo, y el
// foco va al input. El cero en anunciarPolite fija el cambio de canal:
// antes de este cambio el error iba por la región polite.
//
// El spy sobre anunciarAssertive se aserta ANTES del flushSync: el
// anuncio corre en el mismo tick del click, cuando el párrafo de error
// todavía no nació en el DOM (la carrera que el anuncio por región
// global resuelve).

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaPushEvaluacion from './+page.svelte';
import PaginaPullEvaluacion from '../pull/+page.svelte';
import PaginaLegsEvaluacion from '../legs/+page.svelte';
import PaginaCoreEvaluacion from '../core/+page.svelte';

// jsdom no trae ResizeObserver, que Svelte usa para bind:clientHeight
// (el espaciador de BarraAccion). Stub inerte, como en BarraAccion.test.ts.
class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

const estadoMock = vi.hoisted(() => ({
	obtenerMock: vi.fn(),
	actualizarMock: vi.fn(),
	gotoMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	anunciarPoliteMock: vi.fn(),
	sonarMock: vi.fn(),
	gruposOmitidosMock: vi.fn()
}));

// goto va al SvelteKit real: se mockea porque en jsdom no hay cliente.
vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args)
}));

// resolve se usa en el botón atrás; en jsdom no hay rutas.
vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta
}));

// Estado del flujo: en memoria, sin reactividad; la página lo lee via
// obtener() en un efecto. puedeVisitar true fija el foco del test en la
// validación, no en la redirección de progreso.
vi.mock('$lib/onboarding/estado', () => ({
	obtener: () => estadoMock.obtenerMock(),
	actualizar: (...args: unknown[]) => estadoMock.actualizarMock(...args),
	pasoPendiente: () => '/siguiente',
	pasoAnterior: () => '/anterior',
	puedeVisitar: () => true,
	gruposOmitidosPorDolor: () => estadoMock.gruposOmitidosMock()
}));

// Spy de los dos canales: el contraste entre ellos es el aserto clave.
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args),
	anunciarAssertive: (...args: unknown[]) => estadoMock.anunciarAssertiveMock(...args)
}));

// Boton y BotonVolver suenan al interactuar; silenciar en tests.
vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args)
}));

// validarConteo y DESCRIPCION_FLEXIONES quedan reales: funciones puras
// y dato estático, sin I/O ni estado compartido.

describe('Pagina de evaluacion push', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.obtenerMock.mockReset();
		estadoMock.anunciarAssertiveMock.mockReset();
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.gruposOmitidosMock.mockReset();
		estadoMock.gruposOmitidosMock.mockReturnValue([]);
		estadoMock.obtenerMock.mockReturnValue({
			disclaimer_aceptado: false,
			fecha_aceptacion_disclaimer: null,
			nombre: null,
			anio_nacimiento: null,
			peso_kg: null,
			altura_cm: null,
			objetivo: null,
			tiene_anclaje: null,
			zonas_dolor_preexistente: null,
			dias_semana: null,
			duracion_sesion_min: null,
			reps_push: null,
			reps_pull: null,
			reps_legs: null,
			segundos_core: null
		});
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('al fallar la validacion, anuncia assertive (no polite) con MENSAJE_INVALIDO y enfoca el input', () => {		instancia = mount(PaginaPushEvaluacion, { target: document.body });
		flushSync();

		const botonContinuar = Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === 'Continuar'
		);
		expect(botonContinuar).toBeDefined();
		botonContinuar?.click();

		// Mismo tick: el anuncio corre sin esperar el flush que nace el párrafo.
		expect(estadoMock.anunciarAssertiveMock).toHaveBeenCalledTimes(1);
		expect(estadoMock.anunciarAssertiveMock).toHaveBeenCalledWith(
			'Ingresa un número entre 0 y 300, o toca «No puedo hacer ninguna».'
		);
		// El error va por assertive, no por polite.
		expect(estadoMock.anunciarPoliteMock).not.toHaveBeenCalled();

		flushSync();

		const parrafo = document.body.querySelector('#error-reps');
		expect(parrafo?.textContent).toBe(
			'Ingresa un número entre 0 y 300, o toca «No puedo hacer ninguna».'
		);
		expect(document.getElementById('reps-input')).toBe(document.activeElement);
	});
});

describe('Pagina de evaluacion push - "No puedo hacer ninguna"', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.obtenerMock.mockReset();
		estadoMock.actualizarMock.mockReset();
		estadoMock.gotoMock.mockReset();
		estadoMock.anunciarAssertiveMock.mockReset();
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.gruposOmitidosMock.mockReset();
		estadoMock.gruposOmitidosMock.mockReturnValue([]);
		estadoMock.obtenerMock.mockReturnValue({
			disclaimer_aceptado: false,
			fecha_aceptacion_disclaimer: null,
			nombre: null,
			anio_nacimiento: null,
			peso_kg: null,
			altura_cm: null,
			objetivo: null,
			tiene_anclaje: true,
			zonas_dolor_preexistente: null,
			dias_semana: null,
			duracion_sesion_min: null,
			reps_push: null,
			reps_pull: null,
			reps_legs: null,
			segundos_core: null
		});
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function botonNoPuedo(): HTMLButtonElement {
		const boton = Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === 'No puedo hacer ninguna'
		);
		if (!boton) throw new Error('No hay boton "No puedo hacer ninguna"');
		return boton as HTMLButtonElement;
	}

	it('no navega: pone el campo en 0, anuncia y enfoca Continuar', () => {
		instancia = mount(PaginaPushEvaluacion, { target: document.body });
		flushSync();

		botonNoPuedo().click();
		flushSync();

		expect(estadoMock.gotoMock).not.toHaveBeenCalled();
		expect(estadoMock.actualizarMock).toHaveBeenCalledWith({ reps_push: 0 });
		expect((document.getElementById('reps-input') as HTMLInputElement).value).toBe('0');
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith(
			'Registrado: ninguna. Toca «Continuar».'
		);
		expect(document.activeElement).toBe(document.getElementById('continuar'));
	});

	it('Continuar tras "No puedo" avanza al paso siguiente', () => {
		instancia = mount(PaginaPushEvaluacion, { target: document.body });
		flushSync();

		botonNoPuedo().click();
		flushSync();
		(document.getElementById('continuar') as HTMLButtonElement).click();
		flushSync();

		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/siguiente');
	});
});

describe('Pagina de evaluacion push - conteo de preguntas', () => {
	let instancia: ReturnType<typeof mount>;

	function estadoBase(overrides: Record<string, unknown> = {}): Record<string, unknown> {
		return {
			disclaimer_aceptado: false,
			fecha_aceptacion_disclaimer: null,
			nombre: null,
			anio_nacimiento: null,
			peso_kg: null,
			altura_cm: null,
			objetivo: null,
			tiene_anclaje: true,
			zonas_dolor_preexistente: null,
			dias_semana: null,
			duracion_sesion_min: null,
			reps_push: null,
			reps_pull: null,
			reps_legs: null,
			segundos_core: null,
			...overrides
		};
	}

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.obtenerMock.mockReset();
		estadoMock.gruposOmitidosMock.mockReset();
		estadoMock.gruposOmitidosMock.mockReturnValue([]);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('con anclaje y sin dolor: ultimas cuatro preguntas', () => {
		estadoMock.obtenerMock.mockReturnValue(estadoBase());
		instancia = mount(PaginaPushEvaluacion, { target: document.body });
		flushSync();

		expect(document.body.textContent).toContain('Faltan cuatro pruebas físicas breves.');
	});

	it('sin anclaje: ultimas tres preguntas', () => {
		estadoMock.obtenerMock.mockReturnValue(estadoBase({ tiene_anclaje: false }));
		instancia = mount(PaginaPushEvaluacion, { target: document.body });
		flushSync();

		expect(document.body.textContent).toContain('Faltan tres pruebas físicas breves.');
		expect(document.body.textContent).not.toContain('Faltan cuatro pruebas físicas breves.');
	});

	it('con tres grupos salteados por dolor: ultima pregunta en singular', () => {
		estadoMock.obtenerMock.mockReturnValue(estadoBase());
		estadoMock.gruposOmitidosMock.mockReturnValue(['PULL', 'LEGS', 'CORE']);
		instancia = mount(PaginaPushEvaluacion, { target: document.body });
		flushSync();

		expect(document.body.textContent).toContain('Falta una prueba física breve.');
		expect(document.body.textContent).not.toContain('Faltan');
	});
});

describe('figuras de las cuatro pruebas del registro', () => {
	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.obtenerMock.mockReset();
		estadoMock.gruposOmitidosMock.mockReset();
		estadoMock.gruposOmitidosMock.mockReturnValue([]);
		estadoMock.obtenerMock.mockReturnValue({
			tiene_anclaje: true,
			zonas_dolor_preexistente: [],
			reps_push: null,
			reps_pull: null,
			reps_legs: null,
			segundos_core: null
		});
	});

	it('cada prueba dibuja su figura, decorativa y distinta de las otras', () => {
		const paginas = [
			PaginaPushEvaluacion,
			PaginaPullEvaluacion,
			PaginaLegsEvaluacion,
			PaginaCoreEvaluacion
		];
		const dibujos: string[] = [];
		for (const Pagina of paginas) {
			const instancia = mount(Pagina, { target: document.body });
			flushSync();
			const figura = document.body.querySelector('svg[height="9rem"]');
			expect(figura, 'cada prueba muestra su figura').not.toBeNull();
			expect(figura?.getAttribute('aria-hidden')).toBe('true');
			expect(figura?.querySelectorAll('path, circle, rect').length).toBeGreaterThan(0);
			dibujos.push(figura?.innerHTML ?? '');
			unmount(instancia);
			document.body.innerHTML = '';
		}
		expect(new Set(dibujos).size).toBe(4);
	});
});
