// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import EscenarioKin from './EscenarioKin.svelte';
import { GESTOS_BASTON, idDeGesto } from '$lib/figuras/gestos-kin';
import { KIN_BASTON_ID, KIN_REPOSO_ID, POSICIONES_KIN } from '$lib/figuras/poses-kin';
import { msVueltaDe } from '$lib/figuras/reloj-figura';
import { escenaDeInicio, type EscenaKin } from '$lib/kin/escena';
import { anunciarPolite } from '$lib/a11y/live-region';
import { frenarToqueRepetido } from '$lib/navegacion/toque-repetido';
import { precargar, sonar } from '$lib/sonido/reproducir';
import { respuestasDeKin, type DatosRespuestasKin } from '$lib/mensajes/saludos-kin';
import { cuadrosEspaciados } from '../../../tests/fixtures/cuadros-espaciados';

vi.mock('$lib/a11y/live-region', () => ({ anunciarPolite: vi.fn(), anunciarAssertive: vi.fn() }));
vi.mock('$lib/sonido/reproducir', () => ({ sonar: vi.fn(), precargar: vi.fn() }));

const anunciarPoliteMock = vi.mocked(anunciarPolite);
const sonarMock = vi.mocked(sonar);
const precargarMock = vi.mocked(precargar);

const EJERCICIO = 'ej-001-push-h-flexion-pared';
const TEXTO = 'Cuerpo completo, 6 ejercicios, unos 20 minutos';

type Observador = { fijar: (ratio: number) => void };
let observadores: Observador[] = [];
let IntersectionObserverOriginal: typeof IntersectionObserver | undefined;

function instalarObservador(): void {
	IntersectionObserverOriginal = globalThis.IntersectionObserver;
	class ObservadorFalso {
		ratio = 0.6;
		objetivo: Element | null = null;
		notificar: () => void;
		fijar: (ratio: number) => void;
		constructor(cb: IntersectionObserverCallback) {
			this.notificar = () => cb([{
				target: this.objetivo!,
				intersectionRatio: this.ratio,
				isIntersecting: this.ratio > 0,
				boundingClientRect: {} as DOMRectReadOnly,
				intersectionRect: {} as DOMRectReadOnly,
				rootBounds: null,
				time: 0,
			}], this as unknown as IntersectionObserver);
			this.fijar = (ratio: number) => {
				this.ratio = ratio;
				this.notificar();
			};
			observadores.push(this);
		}
		observe(objetivo: Element): void {
			this.objetivo = objetivo;
			this.notificar();
		}
		unobserve(): void {}
		disconnect(): void {
			observadores = observadores.filter((o) => o !== this);
		}
		takeRecords(): IntersectionObserverEntry[] {
			return [];
		}
	}
	globalThis.IntersectionObserver = ObservadorFalso as unknown as typeof IntersectionObserver;
}

function vista(ratio: number): void {
	for (const observador of [...observadores]) observador.fijar(ratio);
	flushSync();
}

function respuestaMedia(matches: boolean, consulta: string) {
	return {
		matches,
		media: consulta,
		onchange: null,
		addListener: vi.fn(),
		removeListener: vi.fn(),
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
		dispatchEvent: vi.fn(),
	};
}

describe('los toques seguidos a Kin', () => {
	let instancia: ReturnType<typeof mount>;
	const matchMediaOriginal = window.matchMedia;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		observadores = [];
		instalarObservador();
		anunciarPoliteMock.mockClear();
		sonarMock.mockClear();
		precargarMock.mockClear();
		vi.spyOn(Math, 'random').mockReturnValue(0);
		vi.useFakeTimers();
		cuadrosEspaciados();
		vi.stubGlobal('matchMedia', vi.fn((consulta: string) => respuestaMedia(false, consulta)));
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.useRealTimers();
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		window.matchMedia = matchMediaOriginal;
		globalThis.IntersectionObserver = IntersectionObserverOriginal!;
	});

	function datos(
		estado: 'lista' | 'en_curso' | 'descansando',
		overrides: Partial<DatosRespuestasKin> = {},
	): DatosRespuestasKin {
		return {
			nombre: 'Ana',
			estado,
			ejercicio: 'flexión de rodillas',
			sesiones: 4,
			fechaPrimera: '3 de diciembre',
			entrenoHoy: estado === 'descansando',
			...overrides,
		};
	}

	function montar(
		estado: 'lista' | 'en_curso' | 'descansando',
		id: string,
		overrides: Partial<DatosRespuestasKin> = {},
	): void {
		instancia = mount(EscenarioKin, {
			target: document.body,
			props: { escena: escenaDeInicio(estado, id, datos(estado, overrides)), texto: TEXTO },
		});
		flushSync();
	}

	function montarEscena(escena: EscenaKin): void {
		instancia = mount(EscenarioKin, {
			target: document.body,
			props: { escena, texto: TEXTO },
		});
		flushSync();
	}

	function boton(): HTMLButtonElement {
		const tarima = document.querySelector('[style*="--figura-fondo"]')!;
		return tarima.querySelector('button')!;
	}

	function figura(): string | null {
		return document.querySelector('[data-figura]')?.getAttribute('data-figura') ?? null;
	}

	function duracionDe(id: string): number {
		const posicion = POSICIONES_KIN[id];
		return msVueltaDe(posicion) * (posicion?.gesto ?? 1);
	}

	it('un toque a 499 ms del que contó no cambia texto, ni anuncia, ni suena, ni pide movimiento', async () => {
		montar('descansando', KIN_REPOSO_ID);
		const b = boton();
		b.click();
		flushSync();
		const gesto = idDeGesto('sentado', 'respirar');
		expect(figura()).toBe(gesto);
		const frase = b.getAttribute('aria-label');
		sonarMock.mockClear();
		anunciarPoliteMock.mockClear();

		await vi.advanceTimersByTimeAsync(499);
		b.click();
		flushSync();
		expect(b.getAttribute('aria-label')).toBe(frase);
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
		expect(sonarMock).not.toHaveBeenCalled();
		expect(figura()).toBe(gesto);

		await vi.advanceTimersByTimeAsync(duracionDe(gesto));
		flushSync();
		expect(figura()).toBe(KIN_REPOSO_ID);
	});

	it('un toque a 500 ms del que contó cambia texto, anuncia y suena', async () => {
		montar('descansando', KIN_REPOSO_ID);
		const b = boton();
		b.click();
		flushSync();
		const frase = b.getAttribute('aria-label');
		sonarMock.mockClear();
		anunciarPoliteMock.mockClear();

		await vi.advanceTimersByTimeAsync(500);
		b.click();
		flushSync();
		expect(b.getAttribute('aria-label')).not.toBe(frase);
		expect(b.getAttribute('aria-label')).toBe(
			`Kin: ${respuestasDeKin(datos('descansando'))[1]!.texto}`,
		);
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(1);
		expect(sonarMock).toHaveBeenCalledTimes(1);
	});

	it('treinta toques a 100 ms cuentan como seis', async () => {
		montar('descansando', KIN_REPOSO_ID);
		const b = boton();
		for (let i = 0; i < 30; i += 1) {
			b.click();
			flushSync();
			await vi.advanceTimersByTimeAsync(100);
		}
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(6);
		const respuestas = respuestasDeKin(datos('descansando'));
		expect(b.getAttribute('aria-label')).toBe(`Kin: ${respuestas[5]!.texto}`);
	});

	it('con el freno de la aplicación puesto, Kin sigue contestando a los toques seguidos', async () => {
		montar('descansando', KIN_REPOSO_ID);
		window.addEventListener('click', frenarToqueRepetido, true);
		try {
			for (let i = 0; i < 30; i += 1) {
				const evento = new MouseEvent('click', {
					bubbles: true, cancelable: true, detail: 1, clientX: 20, clientY: 20,
				});
				Object.defineProperty(evento, 'timeStamp', { value: 700_000 + i * 100 });
				boton().dispatchEvent(evento);
				flushSync();
				await vi.advanceTimersByTimeAsync(100);
			}
		} finally {
			window.removeEventListener('click', frenarToqueRepetido, true);
		}
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(6);
	});

	it('si cambia la escena, el movimiento que esperaba no se hace', async () => {
		const escena = { ...escenaDeInicio('lista', EJERCICIO, datos('lista')), alEntrar: undefined };
		const mapa = new SvelteMap<string, EscenaKin>([['escena', escena]]);
		instancia = mount(EscenarioKin, {
			target: document.body,
			props: { get escena() { return mapa.get('escena')!; }, texto: TEXTO },
		});
		flushSync();
		await vi.advanceTimersByTimeAsync(8300);
		flushSync();
		const gestoEspera = idDeGesto('baston', 'toques');
		expect(figura()).toBe(gestoEspera);
		boton().click();
		flushSync();
		mapa.set('escena', { ...escena, clave: 'otra' });
		flushSync();
		await vi.advanceTimersByTimeAsync(duracionDe(gestoEspera) + 100);
		flushSync();
		expect(figura()).toBe(KIN_BASTON_ID);
	});

	it('un toque durante un gesto de espera hace después el movimiento de su frase una sola vez', async () => {
		montar('lista', EJERCICIO);
		await vi.advanceTimersByTimeAsync(11_300);
		flushSync();
		const gestoEspera = idDeGesto('baston', 'toques');
		expect(figura()).toBe(gestoEspera);
		const b = boton();
		b.click();
		flushSync();
		expect(figura()).toBe(gestoEspera);

		await vi.advanceTimersByTimeAsync(duracionDe(gestoEspera));
		flushSync();
		expect(document.querySelector('[data-figura]')).toBeNull();

		await vi.advanceTimersByTimeAsync(6200);
		flushSync();
		expect(figura()).toBe(KIN_BASTON_ID);
		expect(sonarMock.mock.calls.filter((c) => c[0] === 'kin-doble-toque-2')).toHaveLength(1);

		await vi.advanceTimersByTimeAsync(1000);
		flushSync();
		expect(figura()).toBe(KIN_BASTON_ID);
	});

	it('dos toques durante la demostración hacen después solo el del último', async () => {
		montar('lista', EJERCICIO);
		const b = boton();
		b.click();
		flushSync();
		await vi.advanceTimersByTimeAsync(1000);
		b.click();
		flushSync();
		await vi.advanceTimersByTimeAsync(600);
		b.click();
		flushSync();
		const ultimo = idDeGesto('baston', 'anteojos');
		expect(b.getAttribute('aria-label')).toBe(
			`Kin: ${respuestasDeKin(datos('lista'))[2]!.texto}`,
		);

		await vi.advanceTimersByTimeAsync(6200 - 1600);
		flushSync();
		expect(figura()).toBe(ultimo);

		await vi.advanceTimersByTimeAsync(duracionDe(ultimo));
		flushSync();
		expect(figura()).toBe(KIN_BASTON_ID);

		await vi.advanceTimersByTimeAsync(500);
		flushSync();
		expect(figura()).toBe(KIN_BASTON_ID);
	});

	it('tras un gesto, la demostración y nada más no repite ninguno ni el paso de entrada hasta los 8 s', async () => {
		const gestoPedido = idDeGesto('baston', 'vincha');
		const escena: EscenaKin = {
			clave: 'gesto-y-demostracion',
			texto: TEXTO,
			espera: KIN_BASTON_ID,
			gestos: GESTOS_BASTON,
			saludo: { tipo: 'gesto', id: idDeGesto('baston', 'saludar') },
			respuestas: [
				{ texto: 'Primera frase', movimiento: { tipo: 'gesto', id: gestoPedido } },
				{ texto: 'Segunda frase', movimiento: { tipo: 'demostrar', id: EJERCICIO } },
			],
			voz: 'kin-inicio',
			pila: 0,
			alEntrar: idDeGesto('baston', 'paso'),
		};
		montarEscena(escena);
		const b = boton();
		b.click();
		flushSync();
		expect(figura()).toBe(gestoPedido);

		await vi.advanceTimersByTimeAsync(duracionDe(gestoPedido));
		flushSync();
		expect(figura()).toBe(KIN_BASTON_ID);

		b.click();
		flushSync();
		expect(document.querySelector('[data-figura]')).toBeNull();
		await vi.advanceTimersByTimeAsync(6200);
		flushSync();
		expect(figura()).toBe(KIN_BASTON_ID);
		expect(document.querySelector('[data-figura] svg')?.classList.contains('figura-entra')).toBe(false);

		await vi.advanceTimersByTimeAsync(1000);
		flushSync();
		expect(figura()).toBe(KIN_BASTON_ID);
		await vi.advanceTimersByTimeAsync(4000);
		flushSync();
		expect(figura()).toBe(KIN_BASTON_ID);
		await vi.advanceTimersByTimeAsync(3000);
		flushSync();
		expect(GESTOS_BASTON).toContain(figura());
	});

	it('con la escena fuera de la vista el movimiento que esperaba no se hace', async () => {
		montarEscena({ ...escenaDeInicio('lista', EJERCICIO, datos('lista')), alEntrar: undefined });
		await vi.advanceTimersByTimeAsync(8300);
		flushSync();
		const gestoEspera = idDeGesto('baston', 'toques');
		expect(figura()).toBe(gestoEspera);
		boton().click();
		flushSync();
		expect(figura()).toBe(gestoEspera);

		vista(0.2);
		await vi.advanceTimersByTimeAsync(duracionDe(gestoEspera) + 100);
		flushSync();
		expect(figura()).toBe(KIN_BASTON_ID);

		vista(0.6);
		await vi.advanceTimersByTimeAsync(1000);
		flushSync();
		expect(figura()).toBe(KIN_BASTON_ID);
	});
});
