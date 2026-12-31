// @vitest-environment jsdom

import { describe, it, expect, afterEach, vi } from 'vitest';
import { SvelteMap } from 'svelte/reactivity';
import { mount, unmount, flushSync } from 'svelte';
import KinDescanso from './KinDescanso.svelte';
import { guardarAnimaciones } from '$lib/aspecto/movimiento';
import { CALI_REPOSO_ID, GESTOS_SENTADO } from '$lib/figuras/poses-cali';

const señales = vi.hoisted(() => ({
	sonar: vi.fn(),
	gestos: 0,
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => señales.sonar(...args),
}));

vi.mock('$lib/kin/gestos', async (importOriginal) => {
	const real = await importOriginal<typeof import('$lib/kin/gestos')>();
	return {
		...real,
		siguienteGesto: (
			gestos: readonly string[],
			pendientes: readonly string[],
			ultimo: string | null,
			azar: () => number,
		) => {
			señales.gestos += 1;
			return real.siguienteGesto(gestos, pendientes, ultimo, azar);
		},
	};
});

type Props = { restantes: number; id: string };
type Entrantes = { valores: SvelteMap<string, number | string>; props: Props };

const ID_SIGUIENTE = 'ej-040-squat-sentadilla';

let instancia: ReturnType<typeof mount> | undefined;
let descriptorHidden: PropertyDescriptor | undefined;

function entrantes(restantes: number): Entrantes {
	const valores = new SvelteMap<string, number | string>([
		['restantes', restantes],
		['id', ID_SIGUIENTE],
	]);
	return {
		valores,
		props: {
			get restantes() { return valores.get('restantes') as number; },
			get id() { return valores.get('id') as string; },
		},
	};
}

function montar(datos: Entrantes): void {
	instancia = mount(KinDescanso, { target: document.body, props: datos.props });
	flushSync();
}

function figuraMostrada(): string | null {
	return document.querySelector('[data-figura]')?.getAttribute('data-figura') ?? null;
}

function visible(): void {
	descriptorHidden ??= Object.getOwnPropertyDescriptor(document, 'hidden');
	Object.defineProperty(document, 'hidden', { configurable: true, value: false });
}

afterEach(() => {
	if (instancia) unmount(instancia);
	instancia = undefined;
	document.body.innerHTML = '';
	localStorage.clear();
	if (descriptorHidden) Object.defineProperty(document, 'hidden', descriptorHidden);
	else Reflect.deleteProperty(document, 'hidden');
	descriptorHidden = undefined;
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe('Kin durante el descanso', () => {
	it('con 30 restantes está sentado junto al reloj', () => {
		montar(entrantes(30));
		expect(figuraMostrada()).toBe(CALI_REPOSO_ID);
	});

	it('con 5 restantes muestra la postura del ejercicio que viene', () => {
		montar(entrantes(5));
		expect(figuraMostrada()).toBe(ID_SIGUIENTE);
	});

	it('con movimiento hace gestos sentados mientras descansa', async () => {
		vi.useFakeTimers();
		visible();
		vi.spyOn(Math, 'random').mockReturnValue(0.99);
		const datos = entrantes(31);
		montar(datos);
		expect(figuraMostrada()).toBe(CALI_REPOSO_ID);

		datos.valores.set('restantes', 11);
		flushSync();
		expect(figuraMostrada()).toBe(CALI_REPOSO_ID);

		await vi.advanceTimersByTimeAsync(15000);
		flushSync();
		expect(GESTOS_SENTADO).toContain(figuraMostrada());
		const dibujo = document.querySelector('svg')!.outerHTML;
		await vi.advanceTimersByTimeAsync(700);
		flushSync();
		expect(document.querySelector('svg')!.outerHTML).not.toBe(dibujo);
	});

	it('sin movimiento no hace gestos', async () => {
		vi.useFakeTimers();
		visible();
		guardarAnimaciones('desactivadas');
		const datos = entrantes(31);
		montar(datos);
		datos.valores.set('restantes', 11);
		flushSync();
		await vi.advanceTimersByTimeAsync(20000);
		flushSync();
		expect(figuraMostrada()).toBe(CALI_REPOSO_ID);
	});

	it('a los 5 restantes pasa al ejercicio que viene sin gestos', async () => {
		vi.useFakeTimers();
		visible();
		const datos = entrantes(10);
		montar(datos);
		await vi.advanceTimersByTimeAsync(20000);
		flushSync();
		datos.valores.set('restantes', 5);
		flushSync();
		await vi.advanceTimersByTimeAsync(20000);
		flushSync();
		expect(figuraMostrada()).toBe(ID_SIGUIENTE);
	});

	it('sentado en el descanso hace gestos sin sonidos de ambiente', async () => {
		vi.useFakeTimers();
		visible();
		vi.spyOn(Math, 'random').mockReturnValue(0);
		señales.sonar.mockClear();
		señales.gestos = 0;
		montar(entrantes(60));
		for (let i = 0; i < 60 && señales.gestos < 40; i += 1) {
			await vi.advanceTimersByTimeAsync(20_000);
			flushSync();
		}
		expect(señales.gestos).toBeGreaterThanOrEqual(40);
		expect(señales.sonar).not.toHaveBeenCalledWith('kin-inicio');
	}, 15_000);
});
