// @vitest-environment jsdom
//
// Página /config/plan: recibe las filas del plan y la evaluación.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaPlan from './+page.svelte';
import type { Perfil } from '$lib/motor/schema';
import { M } from '$lib/mensajes/ui';

const estadoMock = vi.hoisted(() => ({
	gotoMock: vi.fn(),
	actualizarPerfilMock: vi.fn(),
	alRecibirPerfil: null as null | ((p: Perfil | null) => void),
	perfil: {
		id: 1,
		nombre: 'Ada',
		anio_nacimiento: 1985,
		peso_kg: 60,
		disclaimer_aceptado: true,
		fecha_aceptacion_disclaimer: 0,
		objetivo: 'fuerza',
		nivel_experiencia: 'principiante',
		evaluacion_por_patron: {
			PUSH: 'principiante',
			PULL: 'principiante',
			LEGS: 'principiante',
			CORE: 'principiante'
		},
		ajuste_desbalance_activo: null,
		fecha_evaluacion: 0,
		dias_semana: 3,
		duracion_sesion_min: 30,
		split: 'FULL_BODY',
		zonas_dolor_preexistente: [],
		tiene_anclaje: false,
		fecha_primera_sesion: null
	} as Perfil
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estadoMock.gotoMock(...args)
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta
}));

vi.mock('$lib/db/consultas', () => ({
	suscribirPerfil: (alRecibir: (perfil: Perfil | null) => void) => {
		estadoMock.alRecibirPerfil = alRecibir;
		alRecibir({ ...estadoMock.perfil });
		return () => {};
	}
}));

vi.mock('$lib/db/perfil', () => ({
	actualizarPerfil: async (parche: Partial<Perfil>) => {
		estadoMock.actualizarPerfilMock(parche);
		Object.assign(estadoMock.perfil, parche);
		estadoMock.alRecibirPerfil?.({ ...estadoMock.perfil });
		return 1;
	}
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: () => {}
}));

function textos(): string[] {
	return [...document.querySelectorAll('button.fila-configuracion')].map((b) =>
		(b.textContent ?? '').replace(/\s+/g, ' ').trim()
	);
}

describe('Pagina Tu plan', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		estadoMock.gotoMock.mockReset();
		estadoMock.actualizarPerfilMock.mockReset();
		estadoMock.perfil.dias_semana = 3;
		estadoMock.perfil.duracion_sesion_min = 30;
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function filaDias(): HTMLButtonElement {
		const fila = [...document.querySelectorAll('button.fila-configuracion')].find((b) =>
			(b.getAttribute('aria-label') ?? '').startsWith(M.configuracion.indice.plan.diasPorSemana)
		);
		expect(fila, 'existe la fila de días').not.toBeUndefined();
		return fila as HTMLButtonElement;
	}

	it('tiene h1 Tu plan y las seis filas', () => {
		instancia = mount(PaginaPlan, { target: document.body });
		flushSync();

		expect(document.querySelector('h1')?.textContent).toBe(M.configuracion.indice.plan.titulo);
		const filas = textos();
		expect(filas.length).toBe(6);
		expect(filas.join(' ')).toContain(M.configuracion.indice.plan.objetivo);
		expect(filas.join(' ')).toContain(M.configuracion.indice.plan.diasPorSemana);
		expect(filas.join(' ')).toContain(M.configuracion.indice.plan.duracion);
		expect(filas.join(' ')).toContain(M.configuracion.indice.plan.tusDatos);
		expect(filas.join(' ')).toContain(M.configuracion.indice.plan.equipo);
		expect(filas.join(' ')).toContain(M.configuracion.indice.tuEvaluacion.volverAHacerEvaluacion);
	});

	it('la fila de objetivo abre la pagina y su atras vuelve a Tu plan', () => {
		instancia = mount(PaginaPlan, { target: document.body });
		flushSync();

		const fila = [...document.querySelectorAll('button.fila-configuracion')].find((b) =>
			(b.textContent ?? '').includes(M.configuracion.indice.plan.objetivo)
		) as HTMLButtonElement;
		fila.click();
		expect(estadoMock.gotoMock).toHaveBeenCalledWith('/config/objetivo');
	});

	it('la fila de objetivo se oye en una sola parada con dos puntos', () => {
		instancia = mount(PaginaPlan, { target: document.body });
		flushSync();

		const fila = [...document.querySelectorAll('button.fila-configuracion')].find((b) =>
			(b.textContent ?? '').includes(M.configuracion.indice.plan.objetivo)
		) as HTMLButtonElement;
		expect(fila.getAttribute('aria-label')).toBe('Objetivo: Fuerza');
	});

	it('elegir 4 dias aplica, cierra, actualiza la fila y devuelve el foco', async () => {
		const polite = document.createElement('div');
		polite.id = 'live-polite';
		document.body.append(polite);
		instancia = mount(PaginaPlan, { target: document.body });
		flushSync();

		const fila = filaDias();
		fila.click();
		flushSync();
		expect(document.querySelector('[role="dialog"]')).not.toBeNull();

		(document.querySelector('input[value="4"]') as HTMLInputElement).click();
		flushSync();

		await vi.waitFor(() => {
			expect(estadoMock.actualizarPerfilMock).toHaveBeenCalledWith({ dias_semana: 4 });
		});
		await vi.waitFor(() => {
			expect(document.querySelector('[role="dialog"]')).toBeNull();
		});
		expect(fila.getAttribute('aria-label')).toBe(M.configuracion.indice.plan.diasFila(4));
		await vi.waitFor(() => {
			expect(document.activeElement).toBe(fila);
		});
	});
});
