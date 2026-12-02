// @vitest-environment jsdom
//
// Página de evaluacion/pull: "No puedo hacer ninguna" no navega: anota
// 0 en reps_pull, deja el campo en 0, anuncia y manda el foco al
// Continuar, que es el que avanza. Mismo contrato que la prueba de
// empuje.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaPullEvaluacion from './+page.svelte';
import { M } from '$lib/mensajes/ui';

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
	sonarMock: vi.fn()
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
// obtener() en un efecto. puedeVisitar true fija el foco del test en
// la respuesta, no en la redirección de progreso. Con anclaje: sin él
// la página salta a piernas.
vi.mock('$lib/onboarding/estado', () => ({
	obtener: () => estadoMock.obtenerMock(),
	actualizar: (...args: unknown[]) => estadoMock.actualizarMock(...args),
	pasoPendiente: () => '/siguiente',
	puedeVisitar: () => true,
	pasoAnterior: () => null
}));

// Spy de los dos canales: el anuncio de "No puedo" va por polite.
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args),
	anunciarAssertive: (...args: unknown[]) => estadoMock.anunciarAssertiveMock(...args)
}));

// Boton y BotonVolver suenan al interactuar; silenciar en tests.
vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args)
}));

describe('Pagina de evaluacion pull - "No puedo hacer ninguna"', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.obtenerMock.mockReset();
		estadoMock.actualizarMock.mockReset();
		estadoMock.gotoMock.mockReset();
		estadoMock.anunciarAssertiveMock.mockReset();
		estadoMock.anunciarPoliteMock.mockReset();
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
			(b) => b.textContent?.trim() === M.onboarding.evaluacion.comun.noPuedoNinguna
		);
		if (!boton) throw new Error('No hay boton "No puedo hacer ninguna"');
		return boton as HTMLButtonElement;
	}

	it('no navega: pone el campo en 0, anuncia y enfoca Continuar', () => {
		instancia = mount(PaginaPullEvaluacion, { target: document.body });
		flushSync();

		botonNoPuedo().click();
		flushSync();

		expect(estadoMock.gotoMock).not.toHaveBeenCalled();
		expect(estadoMock.actualizarMock).toHaveBeenCalledWith({ reps_pull: 0 });
		expect((document.getElementById('reps-input') as HTMLInputElement).value).toBe('0');
		expect(estadoMock.anunciarPoliteMock).toHaveBeenCalledWith(
			M.onboarding.evaluacion.comun.anotadoNinguna
		);
		expect(document.activeElement).toBe(document.getElementById('continuar'));
	});

	it('Continuar tras "No puedo" avanza al paso siguiente', () => {
		instancia = mount(PaginaPullEvaluacion, { target: document.body });
		flushSync();

		botonNoPuedo().click();
		flushSync();
		(document.getElementById('continuar') as HTMLButtonElement).click();
		flushSync();

		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/siguiente');
	});
});

describe('Pagina de evaluacion pull - comportamiento del conteo', () => {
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
		estadoMock.actualizarMock.mockReset();
		estadoMock.gotoMock.mockReset();
		estadoMock.anunciarAssertiveMock.mockReset();
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.obtenerMock.mockReturnValue(estadoBase());
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function botonContinuar(): HTMLButtonElement {
		const boton = Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === M.onboarding.evaluacion.comun.continuar
		);
		if (!boton) throw new Error('No hay boton Continuar');
		return boton as HTMLButtonElement;
	}

	function escribir(valor: string) {
		const input = document.getElementById('reps-input') as HTMLInputElement;
		input.value = valor;
		input.dispatchEvent(new Event('input', { bubbles: true }));
	}

	it('el valor guardado se muestra al entrar', () => {
		estadoMock.obtenerMock.mockReturnValue(estadoBase({ reps_pull: 7 }));
		instancia = mount(PaginaPullEvaluacion, { target: document.body });
		flushSync();

		expect((document.getElementById('reps-input') as HTMLInputElement).value).toBe('7');
	});

	it('Continuar con un valor invalido muestra el error, lo anuncia una vez, marca el campo y le da el foco', () => {
		instancia = mount(PaginaPullEvaluacion, { target: document.body });
		flushSync();

		botonContinuar().click();

		expect(estadoMock.anunciarAssertiveMock).toHaveBeenCalledTimes(1);
		expect(estadoMock.anunciarAssertiveMock).toHaveBeenCalledWith(
			M.onboarding.evaluacion.comun.mensajeInvalidoRepeticiones
		);

		flushSync();

		expect(document.getElementById('error-reps')?.textContent).toBe(
			M.onboarding.evaluacion.comun.mensajeInvalidoRepeticiones
		);
		expect(document.getElementById('reps-input')?.getAttribute('aria-invalid')).toBe('true');
		expect(document.getElementById('reps-input')?.getAttribute('aria-describedby')).toBe('error-reps');
		expect(document.getElementById('reps-input')).toBe(document.activeElement);
		expect(estadoMock.gotoMock).not.toHaveBeenCalled();
	});

	it('el error desaparece apenas el valor es valido', () => {
		instancia = mount(PaginaPullEvaluacion, { target: document.body });
		flushSync();

		botonContinuar().click();
		flushSync();
		expect(document.getElementById('error-reps')).not.toBeNull();

		escribir('12');
		flushSync();

		expect(document.getElementById('error-reps')).toBeNull();
		expect(document.getElementById('reps-input')?.getAttribute('aria-invalid')).toBeNull();
		expect(document.getElementById('reps-input')?.getAttribute('aria-describedby')).toBeNull();
	});

	it('Continuar con un valor valido guarda el entero y navega al paso pendiente', () => {
		instancia = mount(PaginaPullEvaluacion, { target: document.body });
		flushSync();

		escribir('12');
		flushSync();
		botonContinuar().click();
		flushSync();

		expect(estadoMock.actualizarMock).toHaveBeenCalledWith({ reps_pull: 12 });
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/siguiente');
	});
});
