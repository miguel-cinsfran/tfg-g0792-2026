// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import EscenarioKin from './EscenarioKin.svelte';
import { escenaDeInicio, type EscenaKin } from '$lib/kin/escena';
import { escenaDePerfil, escenaDeEjercicios, escenaDeProgreso } from '$lib/kin/escenas-de-pestanas';
import { memoriaDeKin, type MemoriaKin } from '$lib/kin/memoria';
import { KIN_PESTANAS } from '$lib/mensajes/kin-pestanas';
import { GESTOS_SENTADO, idDeGesto } from '$lib/figuras/gestos-kin';
import { KIN_LECTURA_ID, KIN_BASTON_ID, KIN_REPOSO_ID } from '$lib/figuras/poses-kin';
import { anunciarPolite, anunciarAssertive } from '$lib/a11y/live-region';
import { precargar, sonar } from '$lib/sonido/reproducir';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import catalogoRaw from '../../../static/data/catalogo.json' with { type: 'json' };
import type { EjercicioValidado } from '$lib/catalogo/schema';
import { cuadrosEspaciados } from '../../../tests/fixtures/cuadros-espaciados';

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: vi.fn(),
	anunciarAssertive: vi.fn(),
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: vi.fn(),
	precargar: vi.fn(),
}));

vi.mock('$lib/sonido/voces-kin', async (importOriginal) => ({
	...(await importOriginal<typeof import('$lib/sonido/voces-kin')>()),
	tocaVozAmbiente: () => true,
}));

const anunciarPoliteMock = vi.mocked(anunciarPolite);
const anunciarAssertiveMock = vi.mocked(anunciarAssertive);
const sonarMock = vi.mocked(sonar);
const precargarMock = vi.mocked(precargar);
const catalogo = (catalogoRaw as { ejercicios: EjercicioValidado[] }).ejercicios;
const nombreDeEjercicio = (id: string): string | undefined =>
	catalogo.find((e) => e.id === id)?.nombre;

function memoria(overrides: Partial<MemoriaKin> = {}): MemoriaKin {
	return {
		...memoriaDeKin({ perfil: perfilBase(), historial: [], ahora: Date.now(), nombreDeEjercicio }),
		nombre: 'Persona de prueba',
		ahora: Date.now(),
		...overrides,
	};
}

function escenaEjercicios() {
	return escenaDeEjercicios({
		perfil: perfilBase(), estados: [], catalogo,
		nombre: 'Persona de prueba', ahora: Date.now(),
		memoria: memoria(), primerEjercicio: 'Flexión en pared',
	});
}

function escenaPerfil() {
	return escenaDePerfil(perfilBase(), Date.now());
}

function escenaInicio(estado: 'lista' | 'descansando', id: string, ejercicio: string) {
	return escenaDeInicio(estado, id, {
		nombre: 'Persona de prueba',
		estado,
		ejercicio,
		sesiones: 0,
		fechaPrimera: '3 de diciembre',
		entrenoHoy: estado === 'descansando',
	});
}

type Entrada = { objetivo: Element | null; ratio: number };
type Observador = { entrada: Entrada; notificar: () => void };

let ratioActual = 0;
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
	instancia = mount(EscenarioKin, { target: document.body, props: { escena } });
	flushSync();
}

function figura(): string | null {
	return document.querySelector('[data-figura]')?.getAttribute('data-figura') ?? null;
}

function boton(): HTMLButtonElement { return document.querySelector('[style*="--figura-fondo"] button')!; }

async function hastaOtraVez(b: HTMLButtonElement): Promise<void> {
	for (let i = 0; i < 5; i += 1) {
		b.click();
		flushSync();
		await vi.advanceTimersByTimeAsync(5000);
		flushSync();
	}
}

describe('Kin solo se mueve, suena y se anuncia a la vista', () => {
	const matchMediaOriginal = window.matchMedia;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		observadores = [];
		ratioActual = 0;
		instalarObservador();
		anunciarPoliteMock.mockClear(); anunciarAssertiveMock.mockClear();
		sonarMock.mockClear(); precargarMock.mockClear();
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
		sonarMock.mockReset();
		vi.useRealTimers();
		vi.restoreAllMocks(); vi.unstubAllGlobals();
		window.matchMedia = matchMediaOriginal;
		globalThis.IntersectionObserver = IntersectionObserverOriginal!;
	});

	it('fuera de la vista, en dos minutos no hay movimiento, sonido ni anuncio; al volver, sí', async () => {
		vista(0.4);
		montar(escenaPerfil());
		expect(figura()).toBe(KIN_LECTURA_ID);
		await vi.advanceTimersByTimeAsync(120_000); flushSync();
		expect(figura()).toBe(KIN_LECTURA_ID);
		expect(sonarMock).not.toHaveBeenCalled();
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
		expect(anunciarAssertiveMock).not.toHaveBeenCalled();

		vista(0.5);
		await vi.advanceTimersByTimeAsync(1000); flushSync();
		expect(figura()).toBe(idDeGesto('lectura', 'recorrer'));
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(1400 + 8000); flushSync();
		expect(figura()).toBe(idDeGesto('lectura', 'pensar'));
		expect(anunciarPoliteMock).toHaveBeenCalledWith('Kin piensa con la mano en el mentón');
		await vi.advanceTimersByTimeAsync(1400 + 8000); flushSync();
		expect(sonarMock).toHaveBeenCalledWith('kin-perfil');
	});

	it('una demostración a medias se corta al salir de la vista, con sus sonidos', async () => {
		vista(0.6);
		montar(escenaInicio('lista', 'ej-001-push-h-flexion-pared', 'flexión en pared'));
		sonarMock.mockClear();
		boton().click();
		flushSync();
		await vi.advanceTimersByTimeAsync(1000);
		expect(document.querySelector('[data-figura]')).toBeNull();
		vista(0.2);
		await vi.advanceTimersByTimeAsync(5000); flushSync();
		expect(sonarMock).not.toHaveBeenCalledWith('kin-doble-toque-2');
		expect(figura()).toBe(KIN_BASTON_ID);
		expect(document.querySelector('svg')?.querySelector('path.pieza')).not.toBeNull();
	});

	it('el primer movimiento llega a los 1000 ms sin sonido ni anuncio, y una sola vez', async () => {
		const casos: [EscenaKin, string][] = [
			[escenaPerfil(), idDeGesto('lectura', 'recorrer')],
			[escenaEjercicios(), idDeGesto('cuerda', 'saltar')],
			[escenaDeProgreso('conRacha', memoria({ racha: 3, mejorRacha: 5, hechasSemana: 3, faltanSemana: 0, semanaCompleta: true })), idDeGesto('baldosas', 'festejar')],
			[escenaDeProgreso('rachaPerdida', memoria({ mejorRacha: 4, semanasDesdeCorte: 2 })), idDeGesto('perdido', 'girar')],
			[escenaDeProgreso('sinSesiones', memoria({ sesiones: 0 })), idDeGesto('semana', 'contar')],
			[escenaDeProgreso('sinRachaAun', memoria()), idDeGesto('semana', 'contar')],
			[escenaDeProgreso('trasDolor', memoria()), idDeGesto('pie', 'respirar')],
		];
		for (const [escena, esperado] of casos) {
			if (instancia) unmount(instancia);
			document.body.innerHTML = '';
			vista(0.6);
			montar(escena);
			sonarMock.mockClear();
			anunciarPoliteMock.mockClear();
			expect(figura(), `${escena.clave} al montar`).toBe(escena.espera);
			await vi.advanceTimersByTimeAsync(999); flushSync();
			expect(figura(), `${escena.clave} a los 999 ms`).toBe(escena.espera);
			await vi.advanceTimersByTimeAsync(1); flushSync();
			expect(figura(), `${escena.clave} a los 1000 ms`).toBe(esperado);
			expect(sonarMock, `${escena.clave} sin sonido`).not.toHaveBeenCalled();
			expect(anunciarPoliteMock, `${escena.clave} sin anuncio`).not.toHaveBeenCalled();
			expect(anunciarAssertiveMock, `${escena.clave} sin anuncio`).not.toHaveBeenCalled();
			await vi.advanceTimersByTimeAsync(2800);
			flushSync();
			expect(figura(), `${escena.clave} vuelve al reposo`).toBe(escena.espera);
		}
	});

	it('un toque antes del primer segundo lo cancela', async () => {
		vista(0.6);
		montar(escenaPerfil());
		await vi.advanceTimersByTimeAsync(500); flushSync();
		boton().click(); flushSync();
		anunciarPoliteMock.mockClear();
		expect(figura()).toBe(idDeGesto('lectura', 'pensar'));
		await vi.advanceTimersByTimeAsync(500); flushSync();
		expect(figura()).toBe(idDeGesto('lectura', 'pensar'));
		await vi.advanceTimersByTimeAsync(1400); flushSync();
		expect(figura()).toBe(KIN_LECTURA_ID);
		await vi.advanceTimersByTimeAsync(8000); flushSync();
		expect(figura()).toBe(idDeGesto('lectura', 'recorrer'));
	});

	it('sin IntersectionObserver se considera a la vista', async () => {
		// @ts-expect-error: probar el entorno sin IntersectionObserver
		delete globalThis.IntersectionObserver;
		montar(escenaPerfil());
		await vi.advanceTimersByTimeAsync(1000);
		flushSync();
		expect(figura()).toBe(idDeGesto('lectura', 'recorrer'));
	});

	it('todas las escenas encuadran Kin centrado, salvo las que llevan baldosa, que llegan a 110', () => {
		const escenas: EscenaKin[] = [
			escenaInicio('lista', 'ej-001-push-h-flexion-pared', 'flexión en pared'),
			escenaInicio('descansando', KIN_REPOSO_ID, ''),
			escenaEjercicios(),
			escenaPerfil(),
			escenaDeProgreso('sinSesiones', memoria({ sesiones: 0 })),
			escenaDeProgreso('sinRachaAun', memoria()),
			escenaDeProgreso('conRacha', memoria({ racha: 3, mejorRacha: 5, hechasSemana: 3, faltanSemana: 0 })),
			escenaDeProgreso('rachaPerdida', memoria({ mejorRacha: 4, semanasDesdeCorte: 2 })),
			escenaDeProgreso('trasDolor', memoria()),
		];
		for (const escena of escenas) {
			vista(0.6);
			montar(escena);
			const [x, , ancho] = document.querySelector('[style*="--figura-fondo"] svg')!
				.getAttribute('viewBox')!.split(/\s+/).map(Number);
			expect(escena.semana ? [x, ancho, x! + ancho!] : [ancho, x! + ancho! / 2],
				`${escena.clave} cuadro`).toEqual(escena.semana ? [1, 109, 110] : [expect.closeTo(98, 1), expect.closeTo(50, 1)]);
			unmount(instancia!);
			instancia = undefined;
			document.body.innerHTML = '';
		}
	});

	it('en Ejercicios la voz de cada gesto propio de la cuerda es la suya', async () => {
		vista(0.6);
		montar(escenaEjercicios());
		const sonidos: [string, string][] = [];
		let llamadas = 0;
		for (let paso = 0; paso < 450; paso += 1) {
			await vi.advanceTimersByTimeAsync(100); flushSync();
			if (sonarMock.mock.calls.length > llamadas) {
				llamadas = sonarMock.mock.calls.length;
				const gesto = figura();
				expect(gesto, 'el gesto que suena').not.toBeNull();
				sonidos.push([gesto!, sonarMock.mock.calls.at(-1)![0] as string]);
			}
		}
		const saltar = idDeGesto('cuerda', 'saltar');
		const enUnPie = idDeGesto('cuerda', 'en-un-pie');
		expect(sonidos).toContainEqual([saltar, 'kin-ejercicios']);
		expect(sonidos).toContainEqual([enUnPie, 'kin-ejercicios']);
		expect(sonidos).toContainEqual([idDeGesto('cuerda', 'balancear'), 'kin-inicio']);
		expect(sonidos).toContainEqual([idDeGesto('cuerda', 'hombros'), 'kin-inicio']);
		for (const [gesto, evento] of sonidos) {
			expect(evento, gesto).toBe(
				gesto === saltar || gesto === enUnPie ? 'kin-ejercicios' : 'kin-inicio',
			);
		}
	});

	it('con menos de la mitad de la tarima a la vista, un toque responde sin sonido ni gesto', async () => {
		vista(0.4);
		montar(escenaPerfil());
		sonarMock.mockClear();
		anunciarPoliteMock.mockClear();
		const b = boton();
		b.click();
		flushSync();
		const frase = KIN_PESTANAS.perfil.objetivo('hipertrofia', 'Persona de prueba');
		expect(b.getAttribute('aria-label')).toBe(`Kin: ${frase}`);
		expect(anunciarPoliteMock).toHaveBeenCalledExactlyOnceWith(frase);
		await vi.advanceTimersByTimeAsync(20_000); flushSync();
		expect(sonarMock).not.toHaveBeenCalled();
		expect(figura()).toBe(KIN_LECTURA_ID);
	});

	it('solo la figura entra con fundido en las pestañas nuevas, y no sin movimiento', () => {
		vista(0.6);
		montar(escenaPerfil());
		const svg = document.querySelector('[style*="--figura-fondo"] svg')!;
		expect(svg.classList.contains('figura-entra')).toBe(true);
		expect(svg.classList.contains('sin-subida')).toBe(true);
		expect(document.querySelector('[style*="--figura-fondo"]')?.classList.contains('figura-entra')).toBe(false);
		expect(document.querySelector('.globo')?.classList.contains('figura-entra')).toBe(false);
		unmount(instancia!);
		instancia = undefined;
		document.body.innerHTML = '';
		localStorage.setItem('animaciones', 'desactivadas');
		montar(escenaPerfil());
		expect(document.querySelector('[style*="--figura-fondo"] svg')?.classList.contains('figura-entra')).toBe(false);
	});

	it('al demostrar un ejercicio en Inicio el bastón queda acostado en el piso y vuelve a la mano', async () => {
		vista(0.6);
		montar(escenaInicio('lista', 'ej-001-push-h-flexion-pared', 'Flexión en pared'));
		const enMano = document.querySelector('[style*="--figura-fondo"] svg g.baston line.contorno')!;
		expect(enMano.getAttribute('x1')).not.toBe('77.50');
		boton().click(); flushSync(); await vi.advanceTimersByTimeAsync(900); flushSync();
		const enPiso = document.querySelector('[style*="--figura-fondo"] svg g.baston line.contorno')!;
		expect(enPiso.getAttribute('x1')).toBe('77.50');
		expect(enPiso.getAttribute('x2')).toBe('17.50');
		await vi.advanceTimersByTimeAsync(5300); flushSync();
		const vuelto = document.querySelector('[style*="--figura-fondo"] svg g.baston line.contorno')!;
		expect(vuelto.getAttribute('x1')).not.toBe('77.50');
	});

	it('al tocar Kin para otraVez suena el bastón y a los 1050 ms la voz de la respuesta', async () => {
		vista(0.6);
		montar(escenaInicio('lista', 'ej-001-push-h-flexion-pared', 'Flexión en pared'));
		const b = boton();
		await hastaOtraVez(b);
		sonarMock.mockClear();
		b.click();
		flushSync();
		expect(figura()).toBe(idDeGesto('baston', 'toques'));
		expect(sonarMock).toHaveBeenCalledExactlyOnceWith('kin-baston');
		await vi.advanceTimersByTimeAsync(1049); flushSync();
		expect(sonarMock).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(1); flushSync();
		expect(sonarMock.mock.calls).toEqual([['kin-baston'], ['kin-feliz']]);
	});

	it('la voz pendiente del bastón no suena si Kin se va de la vista', async () => {
		vista(0.6);
		montar(escenaInicio('lista', 'ej-001-push-h-flexion-pared', 'Flexión en pared'));
		const b = boton();
		await hastaOtraVez(b);
		sonarMock.mockClear();
		b.click();
		flushSync();
		expect(sonarMock).toHaveBeenCalledExactlyOnceWith('kin-baston');
		await vi.advanceTimersByTimeAsync(500);
		vista(0.2);
		await vi.advanceTimersByTimeAsync(1000); flushSync();
		expect(sonarMock).not.toHaveBeenCalledWith('kin-feliz');
	});

	it('una escena que espera sentada y demuestra un ejercicio suelta el bastón del piso', () => {
		vista(0.6);
		const escena: EscenaKin = {
			clave: 'sentado-demuestra', texto: 'Texto de prueba',
			espera: KIN_REPOSO_ID, gestos: GESTOS_SENTADO, voz: 'kin-inicio', pila: 0,
			saludo: { tipo: 'gesto', id: idDeGesto('sentado', 'saludar') },
			respuestas: [{ texto: 'Demostración', movimiento: { tipo: 'demostrar', id: 'ej-001-push-h-flexion-pared' } }],
		};
		montar(escena);
		expect(document.querySelector('[style*="--figura-fondo"] svg g.baston line.contorno')?.getAttribute('x1')).toBe('36.00');
		boton().click();
		flushSync();
		expect(document.querySelector('[style*="--figura-fondo"] svg g.baston line.contorno')?.getAttribute('x1')).not.toBe('36.00');
	});
});
