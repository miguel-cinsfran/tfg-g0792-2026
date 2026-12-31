// @vitest-environment jsdom
//
// Página de disclaimer: el párrafo visible y el anuncio assertive salen
// de la misma constante MENSAJE_CASILLA (fuente única). Sin la casilla
// marcada, el error anuncia, se muestra y el foco va a la casilla.
//
// El spy sobre anunciarAssertive se aserta ANTES del flushSync: el
// anuncio corre en el mismo tick del click, cuando el párrafo de error
// todavía no nació en el DOM (la carrera que el anuncio por región
// global resuelve).

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import { M } from '$lib/mensajes/ui';
import PaginaDisclaimer from './+page.svelte';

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

// resolve se usa al navegar a la pantalla de respaldo; en jsdom no hay rutas.
vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta
}));

// Estado del flujo: en memoria, sin reactividad; la página lo lee via
// obtener() al montar. puedeVisitar true fija el foco del test en la
// validación, no en la redirección de progreso.
vi.mock('$lib/onboarding/estado', () => ({
	obtener: () => estadoMock.obtenerMock(),
	actualizar: (...args: unknown[]) => estadoMock.actualizarMock(...args),
	pasoPendiente: () => '/siguiente',
	puedeVisitar: () => true
}));

// Spy del canal assertivo: el contrato del cambio es que la página
// anuncia por la región global y no por rol propio del párrafo.
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => estadoMock.anunciarPoliteMock(...args),
	anunciarAssertive: (...args: unknown[]) => estadoMock.anunciarAssertiveMock(...args)
}));

// Boton y BotonVolver suenan al interactuar; silenciar en tests.
vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estadoMock.sonarMock(...args)
}));

describe('Pagina de disclaimer', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estadoMock.obtenerMock.mockReset();
		estadoMock.actualizarMock.mockReset();
		estadoMock.gotoMock.mockReset();
		estadoMock.anunciarAssertiveMock.mockReset();
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.obtenerMock.mockReturnValue({
			bienvenida_vista: true,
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

	it('al hacer click en "Aceptar y continuar" sin marcar la casilla, anuncia MENSAJE_CASILLA y enfoca la casilla', () => {
		instancia = mount(PaginaDisclaimer, { target: document.body });
		flushSync();

		const botonAceptar = Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === 'Aceptar y continuar'
		);
		expect(botonAceptar).toBeDefined();
		botonAceptar?.click();

		// Mismo tick: el anuncio corre sin esperar el flush que nace el párrafo.
		expect(estadoMock.anunciarAssertiveMock).toHaveBeenCalledTimes(1);
		expect(estadoMock.anunciarAssertiveMock).toHaveBeenCalledWith(
			'Marca la casilla para continuar.'
		);

		flushSync();

		const parrafo = document.body.querySelector('#error-disclaimer');
		expect(parrafo?.textContent).toBe('Marca la casilla para continuar.');
		const casilla = document.body.querySelector('input[type="checkbox"]') as HTMLInputElement;
		expect(casilla).toBe(document.activeElement);
		expect(casilla.getAttribute('aria-invalid')).toBe('true');
		expect(casilla.getAttribute('aria-describedby')).toBe('error-disclaimer');
		expect(parrafo?.className).toContain('text-error');
		expect(casilla.closest('label')?.className).toContain('bg-surface-alt');
	});

	it('la casilla es una tarjeta de opción con el mismo texto y una sola parada', () => {
		instancia = mount(PaginaDisclaimer, { target: document.body });
		flushSync();

		const casillas = [...document.body.querySelectorAll('input[type="checkbox"]')];
		expect(casillas).toHaveLength(1);
		const casilla = casillas[0] as HTMLInputElement;
		expect(casilla.classList.contains('opacity-0')).toBe(true);
		const tarjeta = casilla.closest('label') as HTMLLabelElement;
		expect(tarjeta).not.toBeNull();
		expect(tarjeta.className).toContain('min-h-12');
		expect(tarjeta.querySelector('svg')).not.toBeNull();

		const ids = casilla.getAttribute('aria-labelledby')?.split(' ');
		expect(ids?.length).toBeGreaterThan(0);
		expect(document.getElementById(ids![0]!)?.textContent).toBe(M.onboarding.disclaimer.casillaLabel);
		expect(document.querySelector('fieldset')).toBeNull();
	});

	it('al marcar la casilla después del error desaparecen el texto y los atributos de invalidez', () => {
		instancia = mount(PaginaDisclaimer, { target: document.body });
		flushSync();

		const botonAceptar = Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === 'Aceptar y continuar'
		);
		botonAceptar?.click();
		flushSync();

		const casilla = document.body.querySelector('input[type="checkbox"]') as HTMLInputElement;
		expect(casilla.getAttribute('aria-invalid')).toBe('true');
		expect(document.body.querySelector('#error-disclaimer')).not.toBeNull();

		casilla.click();
		flushSync();

		expect(casilla.checked).toBe(true);
		expect(document.body.querySelector('#error-disclaimer')).toBeNull();
		expect(casilla.hasAttribute('aria-invalid')).toBe(false);
		expect(casilla.hasAttribute('aria-describedby')).toBe(false);
		expect(estadoMock.actualizarMock).not.toHaveBeenCalled();
		botonAceptar?.click();
		flushSync();
		expect(estadoMock.actualizarMock).toHaveBeenCalledWith({
			disclaimer_aceptado: true,
			fecha_aceptacion_disclaimer: expect.any(Number)
		});
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/siguiente');
	});

	it('al marcar y desmarcar la casilla, aceptar muestra el error sin guardar ni navegar', () => {
		instancia = mount(PaginaDisclaimer, { target: document.body });
		flushSync();

		const casilla = document.body.querySelector('input[type="checkbox"]') as HTMLInputElement;
		const botonAceptar = Array.from(document.body.querySelectorAll('button')).find(
			(b) => b.textContent?.trim() === 'Aceptar y continuar'
		);
		casilla.click();
		flushSync();
		expect(casilla.checked).toBe(true);

		casilla.click();
		flushSync();
		expect(casilla.checked).toBe(false);

		botonAceptar?.click();
		flushSync();

		expect(document.body.querySelector('#error-disclaimer')?.textContent).toBe(
			'Marca la casilla para continuar.'
		);
		expect(estadoMock.anunciarAssertiveMock).toHaveBeenCalledWith(
			'Marca la casilla para continuar.'
		);
		expect(casilla.getAttribute('aria-invalid')).toBe('true');
		expect(casilla.getAttribute('aria-describedby')).toBe('error-disclaimer');
		expect(casilla.checked).toBe(false);
		expect(estadoMock.actualizarMock).not.toHaveBeenCalled();
		expect(estadoMock.gotoMock).not.toHaveBeenCalled();
	});

	it('muestra el aviso de técnica dentro de la tarjeta del aviso, entre avisoCuerpo y noEntrenesTitulo', () => {
		instancia = mount(PaginaDisclaimer, { target: document.body });
		flushSync();

		const TECNICA =
			'La app no comprueba la técnica: no usa la cámara ni sensores de movimiento. La técnica, el cambio de variante y la reactivación de un ejercicio en pausa dependen de ti.';
		expect(M.onboarding.disclaimer.tecnicaCuerpo).toBe(TECNICA);

		const tarjeta = Array.from(document.body.querySelectorAll('section')).find((s) =>
			s.querySelector('h2')?.textContent?.trim().includes(M.onboarding.disclaimer.avisoTitulo)
		);
		expect(tarjeta).toBeDefined();

		const parrafos = Array.from(tarjeta?.querySelectorAll('p') ?? []);
		const nodoAviso = parrafos.find(
			(p) => p.textContent?.trim() === M.onboarding.disclaimer.avisoCuerpo
		);
		const nodoTecnica = parrafos.find((p) => p.textContent?.trim() === TECNICA);
		const nodoNoEntrenes = parrafos.find(
			(p) => p.textContent?.trim() === M.onboarding.disclaimer.noEntrenesTitulo
		);
		expect(nodoAviso).toBeDefined();
		expect(nodoTecnica).toBeDefined();
		expect(nodoNoEntrenes).toBeDefined();
		expect(nodoTecnica?.className).toBe(nodoAviso?.className);

		expect(
			(nodoAviso as HTMLElement).compareDocumentPosition(nodoTecnica as Node) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(
			(nodoTecnica as HTMLElement).compareDocumentPosition(nodoNoEntrenes as Node) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();

		const texto = tarjeta?.textContent ?? '';
		expect(texto.indexOf(M.onboarding.disclaimer.avisoCuerpo)).toBeLessThan(
			texto.indexOf(TECNICA)
		);
		expect(texto.indexOf(TECNICA)).toBeLessThan(
			texto.indexOf(M.onboarding.disclaimer.noEntrenesTitulo)
		);
	});

	it('antes de empezar tiene un solo botón principal, el de continuar', () => {
		instancia = mount(PaginaDisclaimer, { target: document.body });
		flushSync();

		const principales = [...document.body.querySelectorAll('button')].filter((b) =>
			b.classList.contains('bg-accion')
		);
		expect(principales).toHaveLength(1);
		expect(principales[0].textContent?.trim()).toBe('Aceptar y continuar');
	});

	it('el botón de continuar queda después de la casilla y no fijo encima de ella', () => {
		instancia = mount(PaginaDisclaimer, { target: document.body });
		flushSync();

		const barra = document.body.querySelector('[role="region"]') as HTMLElement;
		expect(barra.textContent?.trim()).toBe('Aceptar y continuar');
		expect(barra.classList.contains('fixed')).toBe(false);
		expect(barra.classList.contains('static')).toBe(true);
	});

	it('la introducción tranquiliza y la frase de seguridad abre la tarjeta', () => {
		instancia = mount(PaginaDisclaimer, { target: document.body });
		flushSync();

		const INTRO = 'Unas pautas de seguridad, como en cualquier entrenamiento.';
		const SEGURIDAD =
			'El entrenamiento con peso corporal es seguro para la mayoría de las personas. Si sientes una molestia inusual, detén la sesión.';
		expect(M.onboarding.disclaimer.introduccion).toBe(INTRO);
		expect(M.onboarding.disclaimer.cerrarCuerpo).toBe(SEGURIDAD);

		const introduccion = [...document.body.querySelectorAll('p')].find(
			(p) => p.textContent?.trim() === INTRO
		);
		expect(introduccion).toBeDefined();

		const tarjeta = Array.from(document.body.querySelectorAll('section')).find((s) =>
			s.querySelector('h2')?.textContent?.trim().includes(M.onboarding.disclaimer.avisoTitulo)
		);
		const parrafos = [...(tarjeta?.querySelectorAll('p') ?? [])];
		expect(parrafos[0]?.textContent?.trim()).toBe(SEGURIDAD);
		expect(parrafos[1]?.textContent?.trim()).toBe(M.onboarding.disclaimer.avisoCuerpo);
	});

	it('el párrafo posterior a la lista lleva separación', () => {
		instancia = mount(PaginaDisclaimer, { target: document.body });
		flushSync();

		const parrafo = [...document.body.querySelectorAll('p')].find(
			(p) => p.textContent?.trim() === M.onboarding.disclaimer.duranteCuerpo
		);
		expect(parrafo?.classList.contains('mt-4')).toBe(true);
	});

	it('el botón de recuperar abre la pantalla propia sin marcar la casilla, entre la casilla y continuar', () => {
		instancia = mount(PaginaDisclaimer, { target: document.body });
		flushSync();

		const casilla = document.body.querySelector('input[type="checkbox"]') as HTMLInputElement;
		const botonRecuperar = [...document.body.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === 'Recuperar tu copia de seguridad'
		);
		const botonContinuar = [...document.body.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === 'Aceptar y continuar'
		);
		expect(botonRecuperar).toBeDefined();
		expect(botonRecuperar?.classList.contains('bg-accion')).toBe(false);

		const controles = [...document.body.querySelectorAll('input, button')];
		expect(controles.indexOf(casilla)).toBeLessThan(controles.indexOf(botonRecuperar as Element));
		expect(controles.indexOf(botonRecuperar as Element)).toBeLessThan(controles.indexOf(botonContinuar as Element));

		botonRecuperar?.click();
		flushSync();

		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/onboarding/recuperar');
		expect(casilla.checked).toBe(false);
		expect(estadoMock.actualizarMock).not.toHaveBeenCalled();
		expect(estadoMock.anunciarAssertiveMock).not.toHaveBeenCalled();
	});
});
