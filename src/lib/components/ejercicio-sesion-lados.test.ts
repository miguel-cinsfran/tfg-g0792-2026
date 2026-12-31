// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { CatalogoSchema } from '$lib/catalogo/schema';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { M } from '$lib/mensajes/ui';
import { avisoAlEntrarDescanso, type DatosSiguiente } from '$lib/sesion/anuncios-de-serie';
import type { SesionEnCurso } from '$lib/motor/schema';

const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;
const ESTOCADA = 'ej-060-uni-zancada-estatica';
const FLEXION = 'ej-004-push-h-flexion-estandar';
const PLANCHA = 'ej-075-core-plancha-lateral';
const CRUZADA = 'ej-073-core-extension-cruzada';

const piloto = vi.hoisted(() => ({
	estado: null as unknown,
	modo: vi.fn(() => 'automatico'),
	enPausa: vi.fn(() => false),
	obtenerEstado: vi.fn(() => piloto.estado),
	entrarSiCorresponde: vi.fn(),
	vigilarSegundoPlano: vi.fn(() => () => {}),
	registrarDestino: vi.fn(),
	toqueTardio: vi.fn(() => false),
	omitirPreparacion: vi.fn(),
	iniciarTiempo: vi.fn(),
}));

const figura = vi.hoisted(() => ({ segPorRep: [] as number[] }));

vi.mock('$lib/sesion/cableado-piloto.svelte', () => ({ piloto }));

vi.mock('$lib/figuras/reloj-figura', async (importOriginal) => {
	const real = await importOriginal<typeof import('$lib/figuras/reloj-figura')>();
	return {
		...real,
		cuadroDeSerie: (entrada: Parameters<typeof real.cuadroDeSerie>[0]) => {
			figura.segPorRep.push(entrada.segPorRep);
			return { cuadro: null, memoria: entrada.memoria };
		},
	};
});

import EjercicioSesion from './EjercicioSesion.svelte';

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

function sesionCon(ejercicio_id: string, reps_objetivo = 8): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: 0,
		plan: [{ ejercicio_id, series: 3, reps_objetivo, rir_objetivo: 2, descanso_segundos: 90 }],
		indice_ejercicio: 0,
		indice_serie: 0,
		ejecutados: [],
		cancelada_por_dolor: false,
	};
}

function montar(sesion: SesionEnCurso, onSerieTerminada = vi.fn()) {
	const instancia = mount(EjercicioSesion, {
		target: document.body,
		props: {
			sesion,
			onAbrirCambio: vi.fn(),
			onReportarDolor: vi.fn(),
			onTerminarSesion: vi.fn(),
			onSerieTerminada,
			onCronometroParado: vi.fn(),
		},
	});
	flushSync();
	return { instancia, onSerieTerminada };
}

function textoAccesible(): string {
	const partes: string[] = [];
	const visitar = (nodo: Node): void => {
		if (nodo.nodeType === Node.ELEMENT_NODE) {
			const elemento = nodo as Element;
			if (elemento.getAttribute('aria-hidden') === 'true') return;
			for (const hijo of elemento.childNodes) visitar(hijo);
		} else if (nodo.nodeType === Node.TEXT_NODE) {
			partes.push(nodo.textContent ?? '');
		}
	};
	visitar(document.body);
	return partes.join('').replace(/\s+/g, ' ').trim();
}

describe('EjercicioSesion con ejercicios de dos lados', () => {
	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		localStorage.setItem('sesion-seg-por-rep', '3');
		establecerCatalogo(catalogo);
		piloto.estado = null;
		figura.segPorRep = [];
		vi.clearAllMocks();
	});
	afterEach(() => {
		establecerCatalogo([]);
		vi.useRealTimers();
	});

	it('durante el cambio el botón omite la cuenta y no cierra la serie', () => {
		piloto.estado = { accion: 'cambio', restantes: 5, duracion: 5, enPausa: false, ciclo: 2 };
		const { instancia, onSerieTerminada } = montar(sesionCon(ESTOCADA, 2));
		const boton = document.getElementById('sesion-finalizar-serie') as HTMLButtonElement;

		expect(boton.textContent?.trim()).toBe(M.sesion.botonOmitirPreparacion);
		boton.click();
		expect(piloto.omitirPreparacion).toHaveBeenCalledTimes(1);
		expect(onSerieTerminada).not.toHaveBeenCalled();
		unmount(instancia);
	});

	it('la extensión cruzada mueve la figura con el doble de segundos que la cuenta', async () => {
		vi.useFakeTimers();
		piloto.estado = { accion: 'ritmo', repeticion: 1, total: 4, enPausa: false, ciclo: 1 };
		const { instancia } = montar(sesionCon(CRUZADA, 4));
		await vi.advanceTimersByTimeAsync(30);
		flushSync();
		expect(figura.segPorRep).toContain(6);
		unmount(instancia);

		document.body.innerHTML = '';
		figura.segPorRep = [];
		const otra = montar(sesionCon(ESTOCADA, 4));
		await vi.advanceTimersByTimeAsync(30);
		flushSync();
		expect(figura.segPorRep).toContain(3);
		unmount(otra.instancia);
	});

	it('el objetivo visible y el del lector dicen por lado solo en los ocho por-serie', () => {
		const casos = [
			{ id: ESTOCADA, reps: 8, esperado: '8 repeticiones por lado.' },
			{ id: PLANCHA, reps: 15, esperado: '15 segundos por lado.' },
			{ id: FLEXION, reps: 8, esperado: '8 repeticiones.' },
		];
		for (const caso of casos) {
			document.body.innerHTML = '';
			const { instancia } = montar(sesionCon(caso.id, caso.reps));
			expect(document.querySelector('.cantidad-objetivo')?.textContent?.trim(), caso.id)
				.toBe(caso.esperado);
			expect(textoAccesible(), caso.id).toContain(caso.esperado);
			unmount(instancia);
		}
	});

	it('el aviso del descanso dice por lado la serie terminada, no la que viene', () => {
		const estocada: DatosSiguiente = {
			nombre: 'Estocada', serie: 2, total: 3, cantidad: 8, unidad: 'repeticiones', porLado: true,
		};
		const flexion: DatosSiguiente = {
			nombre: 'Flexión estándar', serie: 2, total: 3, cantidad: 8, unidad: 'repeticiones',
		};
		const registroEstocada = { cantidad: 7, indicada: 8, unidad: 'repeticiones' as const, porLado: true };
		const registroFlexion = { cantidad: 7, indicada: 8, unidad: 'repeticiones' as const };

		const deEstocadaAFlexion = avisoAlEntrarDescanso(
			1, 3, 20, flexion, registroEstocada,
		);
		expect(deEstocadaAFlexion).toBe(
			'Serie 1 de 3 completada, con 7 repeticiones por lado. Descansa 20 segundos. Después, serie 2 de 3, 8 repeticiones.',
		);
		const deFlexionAEstocada = avisoAlEntrarDescanso(
			1, 3, 20, estocada, registroFlexion,
		);
		expect(deFlexionAEstocada).toBe(
			'Serie 1 de 3 completada, con 7 repeticiones. Descansa 20 segundos. Después, serie 2 de 3, 8 repeticiones por lado.',
		);
	});
});
