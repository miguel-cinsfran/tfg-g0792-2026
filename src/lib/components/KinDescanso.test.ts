// @vitest-environment jsdom

import { describe, it, expect, afterEach, vi } from 'vitest';
import { SvelteMap } from 'svelte/reactivity';
import { mount, unmount, flushSync } from 'svelte';
import KinDescanso from './KinDescanso.svelte';
import { guardarAnimaciones } from '$lib/aspecto/movimiento';
import { CALI_REPOSO_ID } from '$lib/figuras/poses-cali';

type Props = { restantes: number; id: string };
type Entrantes = { valores: SvelteMap<string, number | string>; props: Props };

const ID_SIGUIENTE = 'ej-040-squat-sentadilla';
const ID_ESTIRAMIENTO = 'cali-estirandose';

let instancia: ReturnType<typeof mount> | undefined;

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

afterEach(() => {
	if (instancia) unmount(instancia);
	instancia = undefined;
	document.body.innerHTML = '';
	localStorage.clear();
	vi.useRealTimers();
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

	it('al pasar de 31 a 11 restantes con movimiento estira una vez', async () => {
		vi.useFakeTimers();
		const datos = entrantes(31);
		montar(datos);
		expect(figuraMostrada()).toBe(CALI_REPOSO_ID);

		datos.valores.set('restantes', 11);
		flushSync();
		expect(figuraMostrada()).toBe(ID_ESTIRAMIENTO);

		const dibujo = (document.querySelector('svg') as SVGElement).outerHTML;
		await vi.advanceTimersByTimeAsync(700);
		flushSync();
		expect(document.querySelector('svg')?.outerHTML).not.toBe(dibujo);
	});

	it('sin movimiento nunca estira', () => {
		guardarAnimaciones('desactivadas');
		const datos = entrantes(31);
		montar(datos);
		datos.valores.set('restantes', 11);
		flushSync();
		expect(figuraMostrada()).toBe(CALI_REPOSO_ID);
	});
});
