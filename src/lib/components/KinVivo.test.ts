// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { SvelteMap } from 'svelte/reactivity';
import { mount, unmount, flushSync } from 'svelte';
import KinVivo from './KinVivo.svelte';
import FiguraEjercicio from './FiguraEjercicio.svelte';
import { anunciarPolite } from '$lib/a11y/live-region';
import { guardarAnimaciones } from '$lib/aspecto/movimiento';
import { M } from '$lib/mensajes/ui';
import { GESTOS_PIE, GESTOS_SENTADO, idDeGesto, type Gesto } from '$lib/figuras/gestos-kin';
import { KIN_DE_PIE_ID, KIN_REPOSO_ID, POSICIONES_KIN } from '$lib/figuras/poses-kin';
import { cuadrosEspaciados } from '../../../tests/fixtures/cuadros-espaciados';

vi.mock('$lib/a11y/live-region', () => ({ anunciarPolite: vi.fn() }));

const sonarMock = vi.hoisted(() => vi.fn());
vi.mock('$lib/sonido/reproducir', () => ({ sonar: (...args: unknown[]) => sonarMock(...args) }));

type Id = ReturnType<typeof setTimeout>;
type Opciones = {
	postura?: 'pie' | 'sentado';
	gestoInicial?: string;
	azar?: () => number;
	agendar?: (fn: () => void, ms: number) => Id;
	cancelar?: (id: Id) => void;
		alGesto?: (gesto: Gesto | null) => void;
		conVoz?: boolean;
		fundidoEntrada?: boolean;
		pedido?: { gesto: string; vez: number } | null;
};

const anunciarPoliteMock = vi.mocked(anunciarPolite);

let instancia: ReturnType<typeof mount> | undefined;
let descriptorHidden: PropertyDescriptor | undefined;

function visible(valor: boolean): void {
	descriptorHidden ??= Object.getOwnPropertyDescriptor(document, 'hidden');
	Object.defineProperty(document, 'hidden', { configurable: true, value: !valor });
}

function montar(opciones: Opciones = {}): void {
	instancia = mount(KinVivo, {
		target: document.body,
		props: {
			postura: opciones.postura ?? 'pie',
			gestoInicial: opciones.gestoInicial,
			azar: opciones.azar ?? (() => 0),
			agendar: opciones.agendar ?? ((fn, ms) => setTimeout(fn, ms)),
			cancelar: opciones.cancelar ?? ((id) => clearTimeout(id)),
			alGesto: opciones.alGesto,
			conVoz: opciones.conVoz,
			fundidoEntrada: opciones.fundidoEntrada,
			pedido: opciones.pedido,
		},
	});
	flushSync();
}

function figura(): string | null {
	return document.querySelector('[data-figura]')?.getAttribute('data-figura') ?? null;
}

function nombre(): string | null {
	return document.querySelector('[data-figura]')?.getAttribute('aria-label') ?? null;
}

beforeEach(() => {
	document.body.innerHTML = '';
	localStorage.clear();
	anunciarPoliteMock.mockClear();
	sonarMock.mockClear();
	vi.useFakeTimers();
	cuadrosEspaciados();
	visible(true);
});

afterEach(() => {
	if (instancia) unmount(instancia);
	instancia = undefined;
	if (descriptorHidden) Object.defineProperty(document, 'hidden', descriptorHidden);
	else Reflect.deleteProperty(document, 'hidden');
	descriptorHidden = undefined;
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('el fundido de entrada', () => {
	it('con fundidoEntrada la clase está al montarse y no vuelve al terminar el primer ni el segundo gesto', async () => {
		montar({ fundidoEntrada: true, azar: () => 0 });
		const svg = () => document.querySelector('svg')!;
		expect(svg().classList.contains('figura-entra')).toBe(true);

		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		const primerGesto = figura();
		expect(GESTOS_PIE).toContain(primerGesto);
		expect(svg().classList.contains('figura-entra')).toBe(false);
		await vi.advanceTimersByTimeAsync(
			1400 * (POSICIONES_KIN[primerGesto!]!.gesto ?? 1),
		);
		flushSync();
		expect(figura()).toBe(KIN_DE_PIE_ID);
		expect(svg().classList.contains('figura-entra')).toBe(false);

		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		const segundoGesto = figura();
		expect(GESTOS_PIE).toContain(segundoGesto);
		await vi.advanceTimersByTimeAsync(
			1400 * (POSICIONES_KIN[segundoGesto!]!.gesto ?? 1),
		);
		flushSync();
		expect(figura()).toBe(KIN_DE_PIE_ID);
		expect(svg().classList.contains('figura-entra')).toBe(false);
	});
});

describe('Kin mientras espera de pie', () => {
	it('el primer gesto llega a los 8000 ms y no antes', async () => {
		montar({ azar: () => 0 });
		expect(figura()).toBe(KIN_DE_PIE_ID);
		await vi.advanceTimersByTimeAsync(7999);
		flushSync();
		expect(figura()).toBe(KIN_DE_PIE_ID);
		await vi.advanceTimersByTimeAsync(1);
		flushSync();
		expect(GESTOS_PIE).toContain(figura());
	});

	it('el primer gesto puede llegar a los 15000 ms', async () => {
		montar({ azar: () => 1 });
		await vi.advanceTimersByTimeAsync(14999);
		flushSync();
		expect(figura()).toBe(KIN_DE_PIE_ID);
		await vi.advanceTimersByTimeAsync(1);
		flushSync();
		expect(GESTOS_PIE).toContain(figura());
	});

	it('los gestos no anuncian nada ni mueven el foco', async () => {
		const boton = document.createElement('button');
		document.body.appendChild(boton);
		boton.focus();
		montar({ azar: () => 0 });
		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
		expect(document.activeElement).toBe(boton);
	});
});

describe('Kin saluda al entrar', () => {
	it('saluda al montarse, sigue con la espera y no anuncia ni mueve el foco', async () => {
		const boton = document.createElement('button');
		document.body.appendChild(boton);
		boton.focus();
		montar({ gestoInicial: idDeGesto('pie', 'saludar'), azar: () => 0 });
		expect(figura()).toBe(idDeGesto('pie', 'saludar'));

		const duracion = 1400 * (POSICIONES_KIN[idDeGesto('pie', 'saludar')]!.gesto ?? 1);
		await vi.advanceTimersByTimeAsync(duracion - 1);
		flushSync();
		expect(figura()).toBe(idDeGesto('pie', 'saludar'));
		await vi.advanceTimersByTimeAsync(1);
		flushSync();
		expect(figura()).toBe(KIN_DE_PIE_ID);
		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		expect(GESTOS_PIE).toContain(figura());
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
		expect(document.activeElement).toBe(boton);
	});

	it('sin movimiento no saluda ni agenda gestos', async () => {
		guardarAnimaciones('desactivadas');
		const agendar = vi.fn((fn: () => void, ms: number) => setTimeout(fn, ms));
		montar({ gestoInicial: idDeGesto('pie', 'saludar'), agendar });
		expect(figura()).toBe(KIN_DE_PIE_ID);
		await vi.advanceTimersByTimeAsync(20000);
		flushSync();
		expect(figura()).toBe(KIN_DE_PIE_ID);
		expect(agendar).not.toHaveBeenCalled();
	});
});

describe('Kin sin movimiento', () => {
	it('con las animaciones desactivadas no programa ningún gesto', async () => {
		guardarAnimaciones('desactivadas');
		const agendar = vi.fn((fn: () => void, ms: number) => setTimeout(fn, ms));
		montar({ agendar });
		await vi.advanceTimersByTimeAsync(20000);
		flushSync();
		expect(figura()).toBe(KIN_DE_PIE_ID);
		expect(agendar).not.toHaveBeenCalled();
	});

	it('con el predeterminado del sistema y movimiento reducido tampoco', async () => {
		guardarAnimaciones('sistema');
		vi.stubGlobal('matchMedia', vi.fn(() => ({
			matches: true, media: '(prefers-reduced-motion: reduce)', onchange: null,
			addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(),
			removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
		})));
		const agendar = vi.fn((fn: () => void, ms: number) => setTimeout(fn, ms));
		montar({ agendar });
		await vi.advanceTimersByTimeAsync(20000);
		flushSync();
		expect(figura()).toBe(KIN_DE_PIE_ID);
		expect(agendar).not.toHaveBeenCalled();
	});

	it('con la página oculta cancela y al volver programa de nuevo', async () => {
		montar({ azar: () => 0 });
		visible(false);
		document.dispatchEvent(new Event('visibilitychange'));
		flushSync();
		await vi.advanceTimersByTimeAsync(20000);
		flushSync();
		expect(figura()).toBe(KIN_DE_PIE_ID);
		visible(true);
		document.dispatchEvent(new Event('visibilitychange'));
		flushSync();
		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		expect(GESTOS_PIE).toContain(figura());
	});

	it('al desmontarse cancela el temporizador pendiente', () => {
		const cancelar = vi.fn();
		montar({ cancelar });
		unmount(instancia!);
		instancia = undefined;
		expect(cancelar).toHaveBeenCalled();
	});
});

describe('Kin mientras espera sentado', () => {
	it('elige entre los gestos sentados', async () => {
		montar({ postura: 'sentado', azar: () => 0 });
		expect(figura()).toBe(KIN_REPOSO_ID);
		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		expect(GESTOS_SENTADO).toContain(figura());
	});
});

describe('Kin se anuncia como parada del lector', () => {
	it('el nombre cambia con el gesto y vuelve a Kin de pie', async () => {
		montar({ gestoInicial: idDeGesto('pie', 'saludar'), azar: () => 0 });
		expect(nombre()).toBe(M.kin.gestos.saludar);

		const duracion = 1400 * (POSICIONES_KIN[idDeGesto('pie', 'saludar')]!.gesto ?? 1);
		await vi.advanceTimersByTimeAsync(duracion);
		flushSync();
		expect(nombre()).toBe(M.kin.dePie);

		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		expect(nombre()).toBe(M.kin.gestos.anteojos);
	});

	it('sentado sin gesto dice Kin sentado y al saludar dice Kin saluda con una sonrisa', async () => {
		montar({ postura: 'sentado', azar: () => 0 });
		expect(nombre()).toBe(M.kin.sentado);
		unmount(instancia!);
		instancia = undefined;

		montar({ gestoInicial: idDeGesto('pie', 'saludar'), azar: () => 0 });
		expect(nombre()).toBe(M.kin.gestos.saludar);
	});

	it('el gesto de los músculos también se nombra al hacerlo', () => {
		montar({ gestoInicial: idDeGesto('pie', 'musculos') });
		expect(nombre()).toBe(M.kin.gestos.musculos);
	});
});

describe('Kin mantiene su encuadre', () => {
	function cuadro(): string | null {
		return document.querySelector('svg')?.getAttribute('viewBox') ?? null;
	}

	function remontar(opciones: Opciones): void {
		if (instancia) unmount(instancia);
		document.body.innerHTML = '';
		montar(opciones);
	}

	function remontarConCola(opciones: Opciones): (() => void)[] {
		if (instancia) unmount(instancia);
		document.body.innerHTML = '';
		const cola: (() => void)[] = [];
		instancia = mount(KinVivo, {
			target: document.body,
			props: {
				postura: opciones.postura ?? 'pie',
				gestoInicial: opciones.gestoInicial,
				azar: opciones.azar ?? (() => 0),
				agendar: (fn: () => void) => {
					cola.push(fn);
					return setTimeout(() => {}, 0);
				},
				cancelar: () => {},
			},
		});
		flushSync();
		return cola;
	}

	function comprobarCuadro(tipo: 'pie' | 'sentado', ids: readonly string[]): void {
		remontar({ postura: tipo, azar: () => 0 });
		const espera = cuadro();
		expect(espera).not.toBeNull();
		for (const id of ids) {
			const cola = remontarConCola({ postura: tipo, gestoInicial: id, azar: () => 0 });
			expect(cuadro(), id).toBe(espera);
			cola.shift()!();
			flushSync();
			expect(cuadro(), `${id} al volver a la espera`).toBe(espera);
		}
	}

	it('de pie, la espera y todos los gestos comparten cuadro', () => {
		comprobarCuadro('pie', GESTOS_PIE);
	});

	it('sentado, la espera y todos los gestos comparten cuadro', () => {
		comprobarCuadro('sentado', GESTOS_SENTADO);
	});

	function puntosDelCuadro(): [number, number, number, number] {
		const [x, y, w, h] = cuadro()!.split(' ').map(Number);
		return [x + 1, y + 1, x + w - 1, y + h - 1];
	}

	it('de pie no ensancha y gana hasta cuatro unidades de alto', () => {
		remontar({ azar: () => 0 });
		const [izquierda, arriba, derecha, abajo] = puntosDelCuadro();
		expect([izquierda, derecha]).toEqual([2, 98]);
		expect(abajo).toBeCloseTo(93, 1);
		expect(arriba).toBeLessThanOrEqual(1.6 + 1e-9);
		expect(arriba).toBeGreaterThanOrEqual(1.6 - 4 - 1e-9);
	});

	it('sentado no ensancha y gana hasta siete unidades de alto', () => {
		remontar({ postura: 'sentado', azar: () => 0 });
		const [izquierda, arriba, derecha, abajo] = puntosDelCuadro();
		expect([izquierda, derecha]).toEqual([2, 98]);
		expect(abajo).toBeLessThanOrEqual(93.5 + 1e-9);
		expect(arriba).toBeLessThanOrEqual(35.6 + 1e-9);
		expect(arriba).toBeGreaterThanOrEqual(35.6 - 7 - 1e-9);
	});
});

describe('Kin avisa cuándo empieza y termina un gesto', () => {
	it('avisa el tipo al entrar y null al volver a la espera', async () => {
		const alGesto = vi.fn<(gesto: Gesto | null) => void>();
		montar({ gestoInicial: idDeGesto('pie', 'saludar'), azar: () => 0, alGesto });
		expect(alGesto).toHaveBeenLastCalledWith('saludar');

		const duracion = 1400 * (POSICIONES_KIN[idDeGesto('pie', 'saludar')]!.gesto ?? 1);
		await vi.advanceTimersByTimeAsync(duracion);
		flushSync();
		expect(alGesto).toHaveBeenLastCalledWith(null);
	});

	it('avisa también los gestos de espera', async () => {
		const alGesto = vi.fn<(gesto: Gesto | null) => void>();
		montar({ azar: () => 0, alGesto });
		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		expect(alGesto).toHaveBeenCalledWith('anteojos');
	});
});

describe('Kin no repite gestos dentro de un ciclo', () => {
	const TOTAL = 40;
	type Tarea = () => void;

	function cicloDe(tipo: 'pie' | 'sentado', azar: () => number) {
		const vistos: (Gesto | null)[] = [];
		const cola: Tarea[] = [];
		instancia = mount(KinVivo, {
			target: document.body,
			props: {
				postura: tipo,
				azar,
				agendar: (fn: () => void) => {
					cola.push(fn);
					return setTimeout(() => {}, 0);
				},
				cancelar: () => {},
				alGesto: (g: Gesto | null) => { vistos.push(g); },
			},
		});
		flushSync();
		return { vistos, cola };
	}

	function avanzar(cola: Tarea[], vistos: (Gesto | null)[]): void {
		while (cola.length > 0 && vistos.filter((g) => g !== null).length < TOTAL) {
			cola.shift()!();
			flushSync();
		}
	}

	function comprobarRondas(vistos: (Gesto | null)[], tamaño: number): void {
		const vivos = vistos.filter((g): g is Gesto => g !== null);
		expect(vivos.length).toBeGreaterThanOrEqual(TOTAL);
		for (let inicio = 0; inicio + tamaño <= vivos.length; inicio += tamaño) {
			expect(new Set(vivos.slice(inicio, inicio + tamaño)).size, `ciclo desde ${inicio}`)
				.toBe(tamaño);
		}
	}

	it('con azar fijo recorre todos los gestos de pie antes de repetir', () => {
		const { vistos, cola } = cicloDe('pie', () => 0);
		avanzar(cola, vistos);
		comprobarRondas(vistos, GESTOS_PIE.length);
	});

	it('con azar que recorre valores no repite dentro de cada ciclo', () => {
		let llamada = 0;
		const azar = () => (llamada++ % 7) / 7;
		const { vistos, cola } = cicloDe('sentado', azar);
		avanzar(cola, vistos);
		comprobarRondas(vistos, GESTOS_SENTADO.length);
	});
});

describe('la voz de Kin mientras espera', () => {
	type Cola = (() => void)[];

	function montarEnCola(conVoz: boolean | undefined, modal = false, dentro = false): Cola {
		const cola: Cola = [];
		let destino: HTMLElement = document.body;
		if (modal) {
			const dialogo = document.createElement('div');
			dialogo.setAttribute('aria-modal', 'true');
			document.body.appendChild(dialogo);
			if (dentro) destino = dialogo;
		}
		instancia = mount(KinVivo, {
			target: destino,
			props: {
				postura: 'pie',
				azar: () => 0,
				agendar: (fn: () => void) => {
					cola.push(fn);
					return setTimeout(() => {}, 0);
				},
				cancelar: () => {},
				conVoz,
			},
		});
		flushSync();
		return cola;
	}

	it('suena con uno de cada dos gestos cuando las animaciones están activadas', () => {
		const cola = montarEnCola(undefined);
		cola.shift()!();
		flushSync();
		expect(sonarMock).not.toHaveBeenCalledWith('kin-inicio');
		cola.shift()!();
		cola.shift()!();
		flushSync();
		expect(sonarMock).toHaveBeenCalledWith('kin-inicio');
	});

	it('con conVoz falso no suena', () => {
		const cola = montarEnCola(false);
		for (let i = 0; i < 5; i += 1) cola.shift()!();
		flushSync();
		expect(sonarMock).not.toHaveBeenCalledWith('kin-inicio');
	});

	it('con un diálogo abierto no suena', () => {
		const cola = montarEnCola(undefined, true);
		for (let i = 0; i < 5; i += 1) cola.shift()!();
		flushSync();
		expect(sonarMock).not.toHaveBeenCalledWith('kin-inicio');
	});

	it('sin movimiento no suena', () => {
		guardarAnimaciones('desactivadas');
		const cola = montarEnCola(undefined);
		flushSync();
		expect(cola).toHaveLength(0);
		expect(sonarMock).not.toHaveBeenCalledWith('kin-inicio');
	});

	it('con un diálogo abierto suena si la figura está adentro', () => {
		const cola = montarEnCola(undefined, true, true);
		for (let i = 0; i < 3; i += 1) cola.shift()!();
		flushSync();
		expect(sonarMock).toHaveBeenCalledWith('kin-inicio');
	});

	it('con un diálogo abierto calla si la figura está afuera', () => {
		const cola = montarEnCola(undefined, true, false);
		for (let i = 0; i < 5; i += 1) cola.shift()!();
		flushSync();
		expect(sonarMock).not.toHaveBeenCalledWith('kin-inicio');
	});
});

describe('Kin conserva la misma figura entre gestos y espera', () => {
	it('de pie, el nodo svg es el mismo antes, durante y después del gesto', async () => {
		montar({ gestoInicial: idDeGesto('pie', 'saludar'), azar: () => 0 });
		const svg = document.querySelector('svg');
		expect(svg).not.toBeNull();
		const duracion = 1400 * (POSICIONES_KIN[idDeGesto('pie', 'saludar')]!.gesto ?? 1);
		await vi.advanceTimersByTimeAsync(duracion);
		flushSync();
		expect(figura()).toBe(KIN_DE_PIE_ID);
		expect(document.querySelector('svg')).toBe(svg);
		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		expect(GESTOS_PIE).toContain(figura());
		expect(document.querySelector('svg')).toBe(svg);
	});

	it('sentado, el nodo svg es el mismo antes, durante y después del gesto', async () => {
		montar({ postura: 'sentado', azar: () => 0 });
		const svg = document.querySelector('svg');
		expect(figura()).toBe(KIN_REPOSO_ID);
		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		expect(GESTOS_SENTADO).toContain(figura());
		await vi.advanceTimersByTimeAsync(1400);
		flushSync();
		expect(figura()).toBe(KIN_REPOSO_ID);
		expect(document.querySelector('svg')).toBe(svg);
	});

	it('un gesto pedido a mitad de otro arranca en su postura inicial', async () => {
		const anterior = idDeGesto('pie', 'saludar');
		const nuevo = idDeGesto('pie', 'vincha');
		const valores = new SvelteMap<string, { gesto: string; vez: number } | null>([
			['pedido', null],
		]);
		instancia = mount(KinVivo, {
			target: document.body,
			props: {
				postura: 'pie',
				gestoInicial: anterior,
				azar: () => 0,
				get pedido() { return valores.get('pedido'); },
			},
		});
		flushSync();
		await vi.advanceTimersByTimeAsync(300);
		flushSync();
		const svg = document.querySelector('svg')!;
		const cuadroFijo = svg.getAttribute('viewBox')!;
		const referencia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: nuevo, panel: true, encuadrar: true, cuadroFijo },
		});
		flushSync();
		const inicial = [...document.querySelectorAll('svg')[1]!.querySelectorAll('path.pieza')]
			.map((pieza) => pieza.getAttribute('d'));
		unmount(referencia);
		flushSync();

		valores.set('pedido', { gesto: nuevo, vez: 1 });
		flushSync();
		expect(figura()).toBe(nuevo);
		expect(document.querySelector('svg')).toBe(svg);
		const dibujado = [...svg.querySelectorAll('path.pieza')]
			.map((pieza) => pieza.getAttribute('d'));
		expect(dibujado).toEqual(inicial);
	});
});
