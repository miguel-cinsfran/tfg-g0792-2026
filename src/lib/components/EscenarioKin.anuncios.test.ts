// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import EscenarioKin from './EscenarioKin.svelte';
import { idDeGesto } from '$lib/figuras/gestos-kin';
import { KIN_BASTON_ID } from '$lib/figuras/poses-kin';
import { escenaDeInicio, type EscenaKin } from '$lib/kin/escena';
import { anunciarAssertive, anunciarPolite } from '$lib/a11y/live-region';
import { M } from '$lib/mensajes/ui';
import { respuestasDeKin, type DatosRespuestasKin } from '$lib/mensajes/saludos-kin';
import { cuadrosEspaciados } from '../../../tests/fixtures/cuadros-espaciados';

vi.mock('$lib/a11y/live-region', () => ({ anunciarPolite: vi.fn(), anunciarAssertive: vi.fn() }));

vi.mock('$lib/sonido/reproducir', () => ({ sonar: vi.fn(), precargar: vi.fn() }));

const anunciarPoliteMock = vi.mocked(anunciarPolite);
const anunciarAssertiveMock = vi.mocked(anunciarAssertive);

const EJERCICIO = 'ej-001-push-h-flexion-pared';
const TEXTO = 'Cuerpo completo, 6 ejercicios, unos 20 minutos';

let observarInterseccion: IntersectionObserverCallback | null = null;

class IntersectionObserverStub {
	constructor(callback: IntersectionObserverCallback) {
		observarInterseccion = callback;
	}
	observe() {}
	unobserve() {}
	disconnect() {}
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

describe('los anuncios de EscenarioKin', () => {
	let instancia: ReturnType<typeof mount>;
	const matchMediaOriginal = window.matchMedia;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		observarInterseccion = null;
		anunciarPoliteMock.mockClear();
		anunciarAssertiveMock.mockClear();
		vi.spyOn(Math, 'random').mockReturnValue(0);
		vi.useFakeTimers();
		cuadrosEspaciados();
		vi.stubGlobal('matchMedia', vi.fn((consulta: string) => respuestaMedia(false, consulta)));
		vi.stubGlobal('IntersectionObserver', IntersectionObserverStub);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.useRealTimers();
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		window.matchMedia = matchMediaOriginal;
	});

	function datos(estado: 'lista' | 'en_curso' | 'descansando', overrides: Partial<DatosRespuestasKin> = {}): DatosRespuestasKin {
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

	function montar(estado: 'lista' | 'en_curso' | 'descansando' = 'lista'): void {
		const d = datos(estado);
		instancia = mount(EscenarioKin, {
			target: document.body,
			props: { escena: escenaDeInicio(estado, EJERCICIO, d), texto: TEXTO },
		});
		flushSync();
	}

	function boton(): HTMLButtonElement {
		const tarima = document.querySelector('[style*="--figura-fondo"]')!;
		return tarima.querySelector('button')!;
	}

	function fraseDelTurno(turno: number): string {
		return turno === 0 ? TEXTO : respuestasDeKin(datos('lista'))[turno - 1]!.texto;
	}

	it('al tocar con una demostración dice la frase y el movimiento en un solo anuncio cortés', () => {
		montar();
		const b = boton();
		b.focus();
		b.click();
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledExactlyOnceWith(
			`${fraseDelTurno(1)} ${M.kin.demuestra}.`
		);
		expect(anunciarAssertiveMock).not.toHaveBeenCalled();
		expect(document.activeElement).toBe(b);
	});

	it('al tocar con un gesto dice la frase y el movimiento en un solo anuncio cortés', async () => {
		localStorage.setItem('kin-anunciar-gestos', 'todos');
		montar();
		const b = boton();
		b.focus();
		b.click();
		flushSync();
		await vi.advanceTimersByTimeAsync(6500);
		flushSync();
		anunciarPoliteMock.mockClear();
		b.click();
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledExactlyOnceWith(
			`${fraseDelTurno(2)} ${M.kin.gestos.vincha}.`
		);
		expect(anunciarAssertiveMock).not.toHaveBeenCalled();
		expect(document.activeElement).toBe(b);
	});

	it('con «Todos» un segundo toque mientras Kin demuestra dice solo la frase del turno 2', async () => {
		localStorage.setItem('kin-anunciar-gestos', 'todos');
		montar();
		const b = boton();
		b.click();
		flushSync();
		anunciarPoliteMock.mockClear();
		await vi.advanceTimersByTimeAsync(500);
		b.click();
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledExactlyOnceWith(fraseDelTurno(2));
		expect(anunciarAssertiveMock).not.toHaveBeenCalled();
	});

	it('con «Ninguno» el toque dice solo la frase, con demostración y con gesto', async () => {
		localStorage.setItem('kin-anunciar-gestos', 'ninguno');
		montar();
		const b = boton();
		b.click();
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledExactlyOnceWith(fraseDelTurno(1));
		await vi.advanceTimersByTimeAsync(6500);
		flushSync();
		anunciarPoliteMock.mockClear();
		b.click();
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledExactlyOnceWith(fraseDelTurno(2));
		expect(anunciarAssertiveMock).not.toHaveBeenCalled();
	});

	it('sin animaciones el toque dice solo la frase', () => {
		localStorage.setItem('kin-anunciar-gestos', 'todos');
		localStorage.setItem('animaciones', 'desactivadas');
		montar();
		boton().click();
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledExactlyOnceWith(fraseDelTurno(1));
		expect(anunciarAssertiveMock).not.toHaveBeenCalled();
	});

	it('fuera de la vista el toque dice solo la frase', () => {
		localStorage.setItem('kin-anunciar-gestos', 'todos');
		montar();
		observarInterseccion!(
			[{ intersectionRatio: 0 }] as IntersectionObserverEntry[],
			{} as IntersectionObserver
		);
		flushSync();
		boton().click();
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledExactlyOnceWith(fraseDelTurno(1));
		expect(anunciarAssertiveMock).not.toHaveBeenCalled();
	});

	it('con otro movimiento en curso el toque dice solo la frase', async () => {
		localStorage.setItem('kin-anunciar-gestos', 'todos');
		montar();
		await vi.advanceTimersByTimeAsync(11_300);
		flushSync();
		expect(document.querySelector('[data-figura]')?.getAttribute('data-figura'))
			.toBe(idDeGesto('baston', 'toques'));
		anunciarPoliteMock.mockClear();
		boton().click();
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledExactlyOnceWith(fraseDelTurno(1));
		expect(anunciarAssertiveMock).not.toHaveBeenCalled();
	});

	it('con «Todos» dos movimientos propios seguidos se anuncian a menos de treinta segundos', async () => {
		localStorage.setItem('kin-anunciar-gestos', 'todos');
		const tiempos: number[] = [];
		anunciarPoliteMock.mockImplementation(() => tiempos.push(Date.now()));
		montar();
		await vi.advanceTimersByTimeAsync(11_300);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(8700);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(2);
		expect(anunciarPoliteMock.mock.calls.map((c) => c[0])).toEqual([
			M.kin.gestos.toques,
			M.kin.gestos.explorar,
		]);
		expect(tiempos[1]! - tiempos[0]!).toBeLessThan(30_000);
		expect(anunciarAssertiveMock).not.toHaveBeenCalled();
	});

	it('con «Todos» el gesto pedido por un toque no se anuncia otra vez al empezar', async () => {
		localStorage.setItem('kin-anunciar-gestos', 'todos');
		montar();
		boton().click();
		flushSync();
		await vi.advanceTimersByTimeAsync(6500);
		flushSync();
		anunciarPoliteMock.mockClear();
		boton().click();
		flushSync();
		expect(document.querySelector('[data-figura]')?.getAttribute('data-figura'))
			.toBe(idDeGesto('baston', 'vincha'));
		expect(anunciarPoliteMock).toHaveBeenCalledExactlyOnceWith(
			`${fraseDelTurno(2)} ${M.kin.gestos.vincha}.`
		);
		await vi.advanceTimersByTimeAsync(5000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(1);
	});

	it('con «Todos» el movimiento que esperó se anuncia una vez al empezar', async () => {
		localStorage.setItem('kin-anunciar-gestos', 'todos');
		montar();
		await vi.advanceTimersByTimeAsync(11_300);
		flushSync();
		expect(document.querySelector('[data-figura]')?.getAttribute('data-figura'))
			.toBe(idDeGesto('baston', 'toques'));
		boton().click();
		flushSync();
		anunciarPoliteMock.mockClear();
		await vi.advanceTimersByTimeAsync(1400);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledExactlyOnceWith(M.kin.demuestra);
		expect(anunciarAssertiveMock).not.toHaveBeenCalled();
	});

	it('con «Ninguno» el movimiento que esperó no se anuncia', async () => {
		localStorage.setItem('kin-anunciar-gestos', 'ninguno');
		montar();
		await vi.advanceTimersByTimeAsync(11_300);
		flushSync();
		expect(document.querySelector('[data-figura]')?.getAttribute('data-figura'))
			.toBe(idDeGesto('baston', 'toques'));
		boton().click();
		flushSync();
		anunciarPoliteMock.mockClear();
		await vi.advanceTimersByTimeAsync(1400);
		flushSync();
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
		expect(anunciarAssertiveMock).not.toHaveBeenCalled();
	});

	it('con «Todos» un toque durante la entrada no calla ese mismo gesto cuando Kin lo hace por su cuenta', async () => {
		localStorage.setItem('kin-anunciar-gestos', 'todos');
		const vincha = idDeGesto('baston', 'vincha');
		const escena: EscenaKin = {
			clave: 'entrada',
			texto: TEXTO,
			espera: KIN_BASTON_ID,
			gestos: [vincha, idDeGesto('baston', 'saludar')],
			saludo: { tipo: 'gesto', id: vincha },
			respuestas: [],
			voz: 'kin-inicio',
			pila: 0,
			alEntrar: vincha,
		};
		instancia = mount(EscenarioKin, {
			target: document.body,
			props: { escena, texto: TEXTO },
		});
		flushSync();
		await vi.advanceTimersByTimeAsync(1200);
		flushSync();
		expect(document.querySelector('[data-figura]')?.getAttribute('data-figura')).toBe(vincha);
		boton().click();
		flushSync();
		await vi.advanceTimersByTimeAsync(1800);
		flushSync();
		anunciarPoliteMock.mockClear();
		await vi.advanceTimersByTimeAsync(18_500);
		flushSync();
		expect(anunciarPoliteMock.mock.calls.map((c) => c[0])).toEqual([
			M.kin.gestos.saludar,
			M.kin.gestos.vincha,
		]);
	});

	it('con «Algunos» el gesto pedido con un toque cuenta para la espera de treinta segundos', async () => {
		montar();
		boton().click();
		flushSync();
		await vi.advanceTimersByTimeAsync(6500);
		flushSync();
		boton().click();
		flushSync();
		expect(document.querySelector('[data-figura]')?.getAttribute('data-figura'))
			.toBe(idDeGesto('baston', 'vincha'));
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(2);
		await vi.advanceTimersByTimeAsync(11_000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(2);
		expect(anunciarAssertiveMock).not.toHaveBeenCalled();
	});

	it('con «Algunos» anuncia cortésmente el primer gesto de espera', async () => {
		montar();
		await vi.advanceTimersByTimeAsync(11_300);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledExactlyOnceWith('Kin da dos toques con el bastón');
		expect(anunciarAssertiveMock).not.toHaveBeenCalled();
	});

	it('con «Algunos» no anuncia otro gesto hasta que pasen treinta segundos', async () => {
		montar();
		await vi.advanceTimersByTimeAsync(11_300);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(9400);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(1);
	});

	it('con un diálogo abierto no anuncia ningún gesto de espera, tampoco con «Todos»', async () => {
		const modal = document.createElement('div');
		modal.setAttribute('aria-modal', 'true');
		document.body.append(modal);
		localStorage.setItem('kin-anunciar-gestos', 'todos');
		montar();
		await vi.advanceTimersByTimeAsync(11_300);
		flushSync();
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
	});

	it('con el ajuste anterior apagado, que pasa a «Ninguno», no anuncia ningún gesto', async () => {
		localStorage.setItem('kin-anunciar-gestos', '0');
		montar();
		await vi.advanceTimersByTimeAsync(11_300);
		flushSync();
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
	});
});
