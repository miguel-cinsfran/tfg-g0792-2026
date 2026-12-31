// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import KinVivo, { descripcionGesto } from './KinVivo.svelte';
import { anunciarPolite } from '$lib/a11y/live-region';
import { guardarAnimaciones } from '$lib/aspecto/movimiento';
import { M } from '$lib/mensajes/ui';
import type { Gesto } from '$lib/kin/gestos';
import {
	CALI_DE_PIE_ID, CALI_PIE_MUSCULOS_ID, CALI_PIE_SALUDAR_ID, CALI_REPOSO_ID,
	GESTOS_PIE, GESTOS_SENTADO, POSICIONES_CALI,
} from '$lib/figuras/poses-cali';

vi.mock('$lib/a11y/live-region', () => ({ anunciarPolite: vi.fn() }));

type Id = ReturnType<typeof setTimeout>;
type Opciones = {
	postura?: 'pie' | 'sentado';
	gestoInicial?: string;
	azar?: () => number;
	agendar?: (fn: () => void, ms: number) => Id;
	cancelar?: (id: Id) => void;
	alGesto?: (gesto: Gesto | null) => void;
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
	vi.useFakeTimers();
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

describe('Kin mientras espera de pie', () => {
	it('el primer gesto llega a los 8000 ms y no antes', async () => {
		montar({ azar: () => 0 });
		expect(figura()).toBe(CALI_DE_PIE_ID);
		await vi.advanceTimersByTimeAsync(7999);
		flushSync();
		expect(figura()).toBe(CALI_DE_PIE_ID);
		await vi.advanceTimersByTimeAsync(1);
		flushSync();
		expect(GESTOS_PIE).toContain(figura());
	});

	it('el primer gesto puede llegar a los 15000 ms', async () => {
		montar({ azar: () => 1 });
		await vi.advanceTimersByTimeAsync(14999);
		flushSync();
		expect(figura()).toBe(CALI_DE_PIE_ID);
		await vi.advanceTimersByTimeAsync(1);
		flushSync();
		expect(GESTOS_PIE).toContain(figura());
	});

	it('un azar que repetiría el gesto anterior elige otro', async () => {
		montar({ azar: () => 0 });
		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		const primero = figura()!;
		expect(GESTOS_PIE).toContain(primero);
		await vi.advanceTimersByTimeAsync(1400 * (POSICIONES_CALI[primero]!.gesto ?? 1));
		flushSync();
		expect(figura()).toBe(CALI_DE_PIE_ID);
		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		const segundo = figura()!;
		expect(GESTOS_PIE).toContain(segundo);
		expect(segundo).not.toBe(primero);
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
		montar({ gestoInicial: CALI_PIE_SALUDAR_ID, azar: () => 0 });
		expect(figura()).toBe(CALI_PIE_SALUDAR_ID);

		const duracion = 1400 * (POSICIONES_CALI[CALI_PIE_SALUDAR_ID]!.gesto ?? 1);
		await vi.advanceTimersByTimeAsync(duracion - 1);
		flushSync();
		expect(figura()).toBe(CALI_PIE_SALUDAR_ID);
		await vi.advanceTimersByTimeAsync(1);
		flushSync();
		expect(figura()).toBe(CALI_DE_PIE_ID);
		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		expect(GESTOS_PIE).toContain(figura());
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
		expect(document.activeElement).toBe(boton);
	});

	it('sin movimiento no saluda ni agenda gestos', async () => {
		guardarAnimaciones('desactivadas');
		const agendar = vi.fn((fn: () => void, ms: number) => setTimeout(fn, ms));
		montar({ gestoInicial: CALI_PIE_SALUDAR_ID, agendar });
		expect(figura()).toBe(CALI_DE_PIE_ID);
		await vi.advanceTimersByTimeAsync(20000);
		flushSync();
		expect(figura()).toBe(CALI_DE_PIE_ID);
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
		expect(figura()).toBe(CALI_DE_PIE_ID);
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
		expect(figura()).toBe(CALI_DE_PIE_ID);
		expect(agendar).not.toHaveBeenCalled();
	});

	it('con la página oculta cancela y al volver programa de nuevo', async () => {
		montar({ azar: () => 0 });
		visible(false);
		document.dispatchEvent(new Event('visibilitychange'));
		flushSync();
		await vi.advanceTimersByTimeAsync(20000);
		flushSync();
		expect(figura()).toBe(CALI_DE_PIE_ID);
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
		expect(figura()).toBe(CALI_REPOSO_ID);
		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		expect(GESTOS_SENTADO).toContain(figura());
	});
});

describe('Kin se anuncia como parada del lector', () => {
	it('cada tipo de gesto tiene su descripción', () => {
		expect(descripcionGesto('saludar')).toBe('Kin saluda');
		expect(descripcionGesto('anteojos')).toBe('Kin se acomoda los anteojos');
		expect(descripcionGesto('mirar')).toBe('Kin levanta la mirada');
		expect(descripcionGesto('estirar')).toBe('Kin se estira');
		expect(descripcionGesto('respirar')).toBe('Kin respira hondo');
		expect(descripcionGesto('peso')).toBe('Kin cambia el peso de pierna');
		expect(descripcionGesto('musculos')).toBe('Kin muestra los músculos');
	});

	it('el nombre cambia con el gesto y vuelve a Kin de pie', async () => {
		montar({ gestoInicial: CALI_PIE_SALUDAR_ID, azar: () => 0 });
		expect(nombre()).toBe(M.kin.saluda);

		const duracion = 1400 * (POSICIONES_CALI[CALI_PIE_SALUDAR_ID]!.gesto ?? 1);
		await vi.advanceTimersByTimeAsync(duracion);
		flushSync();
		expect(nombre()).toBe(M.kin.dePie);

		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		expect(nombre()).toBe(M.kin.anteojos);
	});

	it('sentado sin gesto dice Kin sentado y al saludar dice Kin saluda', async () => {
		montar({ postura: 'sentado', azar: () => 0 });
		expect(nombre()).toBe(M.kin.sentado);
		unmount(instancia!);
		instancia = undefined;

		montar({ gestoInicial: CALI_PIE_SALUDAR_ID, azar: () => 0 });
		expect(nombre()).toBe(M.kin.saluda);
	});

	it('el gesto de los músculos también se nombra al hacerlo', () => {
		montar({ gestoInicial: CALI_PIE_MUSCULOS_ID });
		expect(nombre()).toBe(M.kin.musculos);
	});
});

describe('Kin avisa cuándo empieza y termina un gesto', () => {
	it('avisa el tipo al entrar y null al volver a la espera', async () => {
		const alGesto = vi.fn<(gesto: Gesto | null) => void>();
		montar({ gestoInicial: CALI_PIE_SALUDAR_ID, azar: () => 0, alGesto });
		expect(alGesto).toHaveBeenLastCalledWith('saludar');

		const duracion = 1400 * (POSICIONES_CALI[CALI_PIE_SALUDAR_ID]!.gesto ?? 1);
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
