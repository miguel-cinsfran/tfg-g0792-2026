// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import EscenarioKin from './EscenarioKin.svelte';
import KinDescanso from './KinDescanso.svelte';
import { escenaDeInicio, type EscenaKin } from '$lib/kin/escena';
import { idDeGesto } from '$lib/figuras/gestos-kin';
import { KIN_BASTON_ID, KIN_REPOSO_ID } from '$lib/figuras/poses-kin';
import { anunciarPolite, anunciarAssertive } from '$lib/a11y/live-region';
import { precargar, sonar } from '$lib/sonido/reproducir';
import { M } from '$lib/mensajes/ui';
import { respuestasDeKin, type DatosRespuestasKin } from '$lib/mensajes/saludos-kin';
import { cuadrosEspaciados } from '../../../tests/fixtures/cuadros-espaciados';

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: vi.fn(),
	anunciarAssertive: vi.fn(),
}));
vi.mock('$lib/sonido/reproducir', () => ({ sonar: vi.fn(), precargar: vi.fn() }));

const anunciarPoliteMock = vi.mocked(anunciarPolite);
const anunciarAssertiveMock = vi.mocked(anunciarAssertive);
const sonarMock = vi.mocked(sonar);
const precargarMock = vi.mocked(precargar);
const EJERCICIO = 'ej-001-push-h-flexion-pared';
const TEXTO = 'Cuerpo completo, 6 ejercicios, unos 20 minutos';

function datos(estado: DatosRespuestasKin['estado']): DatosRespuestasKin {
	return {
		nombre: 'Ana', estado, ejercicio: 'flexión de rodillas',
		sesiones: 4, fechaPrimera: '3 de diciembre', entrenoHoy: estado === 'descansando',
	};
}

type Entrada = { objetivo: Element | null; ratio: number };
type Observador = { entrada: Entrada; notificar: () => void };

let ratioActual = 0.6;
let observadores: Observador[] = [];
let instancia: ReturnType<typeof mount> | undefined;
let IntersectionObserverOriginal: typeof IntersectionObserver | undefined;

function instalarObservador(): void {
	IntersectionObserverOriginal = globalThis.IntersectionObserver;
	class ObservadorFalso {
		entrada: Entrada = { objetivo: null, ratio: ratioActual };
		root = null;
		rootMargin = '';
		thresholds = [0.5];
		notificar: () => void;
		constructor(cb: IntersectionObserverCallback) {
			this.notificar = () => cb([{
				target: this.entrada.objetivo!,
				intersectionRatio: this.entrada.ratio,
				isIntersecting: this.entrada.ratio > 0,
				boundingClientRect: {} as DOMRectReadOnly,
				intersectionRect: {} as DOMRectReadOnly,
				rootBounds: null,
				time: 0,
			}], this as unknown as IntersectionObserver);
			observadores.push(this);
		}
		observe(objetivo: Element): void { this.entrada.objetivo = objetivo; this.notificar(); }
		unobserve(): void {}
		disconnect(): void { observadores = observadores.filter((o) => o.notificar !== this.notificar); }
		takeRecords(): IntersectionObserverEntry[] { return []; }
	}
	globalThis.IntersectionObserver = ObservadorFalso as unknown as typeof IntersectionObserver;
}

function vista(ratio: number): void {
	ratioActual = ratio;
	for (const o of observadores) { o.entrada.ratio = ratio; o.notificar(); }
	flushSync();
}

function montar(escena: EscenaKin): void {
	instancia = mount(EscenarioKin, { target: document.body, props: { escena, texto: TEXTO } });
	flushSync();
}

function boton(): HTMLButtonElement {
	return document.querySelector('[style*="--figura-fondo"] button')!;
}

function svg(): SVGSVGElement {
	return document.querySelector('[style*="--figura-fondo"] svg')!;
}

function figura(): string | null {
	return document.querySelector('[data-figura]')?.getAttribute('data-figura') ?? null;
}

function fraseGlobo(): string {
	return document.querySelector('.globo span:not(.sr-only):not(.cola)')?.textContent?.trim() ?? '';
}

function contornoBaston(): SVGLineElement | null {
	return document.querySelector('[style*="--figura-fondo"] svg g.baston line.contorno');
}

describe('la demostración de Kin en Inicio', () => {
	const matchMediaOriginal = window.matchMedia;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		observadores = [];
		ratioActual = 0.6;
		instalarObservador();
		anunciarPoliteMock.mockClear();
		anunciarAssertiveMock.mockClear();
		sonarMock.mockClear();
		precargarMock.mockClear();
		vi.spyOn(Math, 'random').mockReturnValue(0);
		vi.useFakeTimers();
		cuadrosEspaciados();
		vi.stubGlobal('matchMedia', vi.fn(() => ({
			matches: false, media: '', onchange: null, addListener: vi.fn(), removeListener: vi.fn(),
			addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
		})));
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		vi.useRealTimers();
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		window.matchMedia = matchMediaOriginal;
		globalThis.IntersectionObserver = IntersectionObserverOriginal!;
	});

	it('deja el bastón, hace el ejercicio con él al lado y lo recoge, con sus tiempos y su sonido', async () => {
		montar(escenaDeInicio('lista', EJERCICIO, datos('lista')));
		const enMano = svg();
		expect(fraseGlobo()).toBe(TEXTO);
		boton().click();
		flushSync();
		const dejar = svg();
		expect(dejar).not.toBe(enMano);
		expect(dejar.classList.contains('figura-entra')).toBe(false);
		expect(sonarMock).toHaveBeenCalledExactlyOnceWith('kin-doble-toque-1');
		expect(anunciarPoliteMock).toHaveBeenCalledExactlyOnceWith(
			`${respuestasDeKin(datos('lista'))[0]!.texto} ${M.kin.demuestra}.`,
		);
		expect(document.querySelector('[aria-modal="true"]')).toBeNull();

		const alturas: number[] = [];
		for (const ms of [100, 100, 100, 100, 100, 100, 100, 100, 99]) {
			await vi.advanceTimersByTimeAsync(ms);
			flushSync();
			alturas.push(Number(contornoBaston()?.getAttribute('y2')));
		}
		// El piso está en 91: la punta se apoya, no lo atraviesa.
		expect(Math.max(...alturas)).toBeLessThanOrEqual(89);
		expect(svg()).toBe(dejar);
		expect(sonarMock).not.toHaveBeenCalledWith('kin-doble-toque-2');

		await vi.advanceTimersByTimeAsync(1);
		flushSync();
		const ejercicio = svg();
		expect(ejercicio).not.toBe(dejar);
		expect(ejercicio.classList.contains('figura-entra')).toBe(true);
		expect(contornoBaston()?.getAttribute('x1')).toBe('77.50');
		expect(contornoBaston()?.getAttribute('x2')).toBe('17.50');

		await vi.advanceTimersByTimeAsync(2199);
		flushSync();
		expect(sonarMock).not.toHaveBeenCalledWith('kin-doble-toque-2');
		await vi.advanceTimersByTimeAsync(1);
		flushSync();
		expect(sonarMock.mock.calls.filter((c) => c[0] === 'kin-doble-toque-2')).toHaveLength(1);

		await vi.advanceTimersByTimeAsync(2199);
		flushSync();
		expect(svg()).toBe(ejercicio);

		await vi.advanceTimersByTimeAsync(1);
		flushSync();
		const recoger = svg();
		expect(recoger).not.toBe(ejercicio);
		expect(recoger.classList.contains('figura-entra')).toBe(true);
		await vi.advanceTimersByTimeAsync(100);
		flushSync();
		expect(Number(contornoBaston()?.getAttribute('y1'))).toBeLessThan(89);

		await vi.advanceTimersByTimeAsync(801);
		flushSync();
		expect(figura()).toBe(KIN_BASTON_ID);
		expect(svg().classList.contains('sin-subida')).toBe(false);
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(1);
		expect(anunciarAssertiveMock).not.toHaveBeenCalled();
	});

	it('perder de vista el escenario corta cualquiera de los tres tramos', async () => {
		for (const corte of [100, 1000, 5400]) {
			if (instancia) unmount(instancia);
			document.body.innerHTML = '';
			observadores = [];
			sonarMock.mockClear();
			anunciarPoliteMock.mockClear();
			montar(escenaDeInicio('lista', EJERCICIO, datos('lista')));
			boton().click();
			flushSync();
			await vi.advanceTimersByTimeAsync(corte);
			vista(0.2);
			await vi.advanceTimersByTimeAsync(5000);
			flushSync();
			expect(figura(), `corte en ${corte} ms`).toBe(KIN_BASTON_ID);
			expect(svg().classList.contains('sin-subida')).toBe(false);
			expect(sonarMock, `corte en ${corte} ms`).not.toHaveBeenCalledWith('kin-doble-toque-2');
			expect(anunciarPoliteMock).toHaveBeenCalledTimes(1);
		}
	});

	it('la figura sigue decorativa dentro de un solo botón durante los tres tramos', async () => {
		montar(escenaDeInicio('lista', EJERCICIO, datos('lista')));
		const tarima = document.querySelector('[style*="--figura-fondo"]')!;
		expect(tarima.querySelectorAll('button')).toHaveLength(1);
		expect(svg().getAttribute('aria-hidden')).toBe('true');
		expect(svg().querySelectorAll('[tabindex], button, a')).toHaveLength(0);
		boton().click();
		flushSync();
		for (const ms of [0, 900, 4400]) {
			await vi.advanceTimersByTimeAsync(ms);
			flushSync();
			expect(tarima.querySelectorAll('button')).toHaveLength(1);
			expect(svg().getAttribute('aria-hidden')).toBe('true');
			expect(svg().querySelectorAll('[tabindex], button, a')).toHaveLength(0);
		}
	});
});

describe('el bastón en el día de descanso', () => {
	const matchMediaOriginal = window.matchMedia;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		observadores = [];
		ratioActual = 0.6;
		instalarObservador();
		anunciarPoliteMock.mockClear();
		sonarMock.mockClear();
		vi.spyOn(Math, 'random').mockReturnValue(0);
		vi.useFakeTimers();
		cuadrosEspaciados();
		vi.stubGlobal('matchMedia', vi.fn(() => ({
			matches: false, media: '', onchange: null, addListener: vi.fn(), removeListener: vi.fn(),
			addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
		})));
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		vi.useRealTimers();
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		window.matchMedia = matchMediaOriginal;
		globalThis.IntersectionObserver = IntersectionObserverOriginal!;
	});

	it('solo en el día de descanso de Inicio queda delante de Kin sentado, después del cuerpo', () => {
		montar(escenaDeInicio('descansando', KIN_REPOSO_ID, datos('descansando')));
		const palo = contornoBaston()!;
		expect(palo.getAttribute('x1')).toBe('36.00');
		expect(palo.getAttribute('x2')).toBe('96.00');
		expect(palo.getAttribute('y1')).toBe('89.00');
		expect(palo.getAttribute('y2')).toBe('89.00');
		const hijos = [...svg().children];
		expect(hijos.indexOf(palo.closest('g')!)).toBeGreaterThan(
			hijos.findIndex((h) => h.querySelector('path.pieza') !== null),
		);
	});

	it('en el descanso de la sesión y en Inicio de pie no aparece en el piso', () => {
		instancia = mount(KinDescanso, {
			target: document.body,
			props: { restantes: 30, id: EJERCICIO },
		});
		flushSync();
		expect(document.querySelector('g.baston')).toBeNull();
		unmount(instancia);
		instancia = undefined;
		document.body.innerHTML = '';

		montar(escenaDeInicio('lista', EJERCICIO, datos('lista')));
		expect(contornoBaston()?.getAttribute('x1')).not.toBe('36.00');
	});

	it('con las animaciones quitadas el bastón del descanso sí se ve y tocar Kin no mueve nada', () => {
		localStorage.setItem('animaciones', 'desactivadas');
		montar(escenaDeInicio('descansando', KIN_REPOSO_ID, datos('descansando')));
		expect(contornoBaston()?.getAttribute('x1')).toBe('36.00');
		const dibujo = svg().outerHTML;
		const fraseInicial = document.querySelector('.globo')?.textContent?.trim() ?? '';
		const b = boton();
		b.click();
		flushSync();
		expect(document.querySelector('.globo')?.textContent?.trim()).not.toBe(fraseInicial);
		expect(svg().outerHTML).toBe(dibujo);
		expect(figura()).toBe(KIN_REPOSO_ID);
	});
});

describe('el movimiento de entrada de Inicio', () => {
	const matchMediaOriginal = window.matchMedia;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		observadores = [];
		ratioActual = 0.6;
		instalarObservador();
		anunciarPoliteMock.mockClear();
		anunciarAssertiveMock.mockClear();
		sonarMock.mockClear();
		vi.spyOn(Math, 'random').mockReturnValue(0);
		vi.useFakeTimers();
		cuadrosEspaciados();
		vi.stubGlobal('matchMedia', vi.fn(() => ({
			matches: false, media: '', onchange: null, addListener: vi.fn(), removeListener: vi.fn(),
			addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
		})));
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		vi.useRealTimers();
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		window.matchMedia = matchMediaOriginal;
		globalThis.IntersectionObserver = IntersectionObserverOriginal!;
	});

	it('de pie da un paso con el bastón a los 1000 ms, en silencio', async () => {
		const escena = escenaDeInicio('lista', EJERCICIO, datos('lista'));
		expect(escena.alEntrar).toBe(idDeGesto('baston', 'paso'));
		montar(escena);
		await vi.advanceTimersByTimeAsync(999);
		flushSync();
		expect(figura()).toBe(KIN_BASTON_ID);
		await vi.advanceTimersByTimeAsync(1);
		flushSync();
		expect(figura()).toBe(idDeGesto('baston', 'paso'));
		expect(sonarMock).not.toHaveBeenCalled();
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
		expect(anunciarAssertiveMock).not.toHaveBeenCalled();
	});

	it('sentado no tiene movimiento de entrada', async () => {
		const escena = escenaDeInicio('descansando', KIN_REPOSO_ID, datos('descansando'));
		expect(escena.alEntrar).toBeUndefined();
		montar(escena);
		await vi.advanceTimersByTimeAsync(1000);
		flushSync();
		expect(figura()).toBe(KIN_REPOSO_ID);
		expect(sonarMock).not.toHaveBeenCalled();
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
	});
});
