// @vitest-environment jsdom
// Aviso al empezar una sesión reducida, motivo en «Cómo se hace», objetivo
// sin margen, sin revisión semanal y reanudación de respaldos viejos.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { VUELTA } from '$lib/mensajes/vuelta';
import { perfilBase } from '$lib/../../tests/fixtures/perfil-base';
import { sesionBase } from '$lib/../../tests/fixtures/sesion-base';
import { ejercicioBase } from '$lib/../../tests/fixtures/ejercicio-base';
import { popularCatalogo } from '$lib/catalogo/cargar';
import { obtenerCatalogo } from '$lib/catalogo/estado';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { establecerCatalogo } from '$lib/catalogo/estado';
import { crearEstadoInicial } from '$lib/motor/cierre';
import { obtenerVistaPrevia } from '$lib/motor/vista-previa';
import { restaurar, obtenerSesion, descartar } from '$lib/stores/sesion.svelte';
import { DEMORA_TRAS_FOCO } from '$lib/sesion/aviso-de-sesion';

const estadoMock = vi.hoisted(() => ({
	historial: [] as ReturnType<typeof sesionBase>[],
	respaldo: null as unknown,
	anunciarPoliteMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
	cerrarSesionMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
vi.mock('$app/paths', () => ({ resolve: (r: string) => r }));
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...a: unknown[]) => estadoMock.anunciarPoliteMock(...a),
	anunciarAssertive: (...a: unknown[]) => estadoMock.anunciarAssertiveMock(...a),
}));
vi.mock('$lib/sonido/reproducir', () => ({ sonar: vi.fn(), precargar: vi.fn(), sonidosActivados: () => false }));
vi.mock('$lib/sonido/musica', () => ({
	callarFondo: vi.fn(), reproducirFondo: vi.fn(),
	musicaActivada: () => false, establecerMusicaActivada: () => {},
}));
vi.mock('$lib/haptica/vibrar', () => ({ vibrar: vi.fn() }));
vi.mock('$lib/errores/anunciar', () => ({ anunciarError: vi.fn() }));
vi.mock('$lib/db/consultas', () => ({
	suscribirPerfil: (cb: (v: unknown) => void) => { cb(perfilBase()); return () => {}; },
	suscribirEstados: (cb: (v: unknown) => void) => { cb([]); return () => {}; },
	suscribirHistorial: (cb: (v: unknown) => void) => { cb([...estadoMock.historial]); return () => {}; },
}));
vi.mock('$lib/db/sesion-en-curso', () => ({
	obtenerSesionEnCurso: () => Promise.resolve(estadoMock.respaldo),
	guardarSesionEnCurso: () => Promise.resolve(),
	borrarSesionEnCurso: () => Promise.resolve(),
}));
vi.mock('$lib/db/sesiones', () => ({
	obtenerHistorial: () => Promise.resolve([...estadoMock.historial]),
	cerrarSesion: (...a: unknown[]) => estadoMock.cerrarSesionMock(...a),
}));
vi.mock('$lib/db/estado', () => ({
	obtenerEstadosTodos: () => Promise.resolve([]),
	guardarEstado: () => Promise.resolve(),
	bloquearEjercicio: () => Promise.resolve(),
	ampliarBloqueo: () => Promise.resolve(),
}));
vi.mock('$lib/db/perfil', () => ({ obtenerPerfil: () => Promise.resolve(perfilBase()) }));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

function dia(desdeHoy: number, hora = 12): number {
	const hoy = new Date();
	return new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + desdeHoy, hora, 0).getTime();
}

function boton(texto: string): HTMLButtonElement | undefined {
	return Array.from(document.body.querySelectorAll('button'))
		.find((b) => b.textContent?.trim() === texto);
}

function dichos(): string[] {
	return estadoMock.anunciarPoliteMock.mock.calls.map((c) => String(c[0]));
}

describe('/sesion en una sesión reducida', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		descartar();
		localStorage.setItem('modo-sesion', 'manual');
		estadoMock.anunciarPoliteMock.mockReset();
		estadoMock.anunciarAssertiveMock.mockReset();
		estadoMock.cerrarSesionMock.mockReset();
		estadoMock.cerrarSesionMock.mockResolvedValue(undefined);
		estadoMock.respaldo = null;
		popularCatalogo(catalogoRaw);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		descartar();
		localStorage.removeItem('modo-sesion');
	});

	it('avisa la mitad con la demora de avisoChequeo, sin anunciar revisión y con objetivo reducido', async () => {
		const ultima = dia(-20, 23);
		estadoMock.historial = [sesionBase({ id: 'ultima', fecha: ultima })];
		const catalogo = [...obtenerCatalogo()];
		const ultimaSesion = sesionBase({ fecha: ultima });
		const completa = obtenerVistaPrevia(perfilBase(), [], ultimaSesion, catalogo);
		const reducida = obtenerVistaPrevia(perfilBase(), [], ultimaSesion, catalogo, undefined, { porcentaje: 50 });

		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(obtenerSesion()).not.toBeNull());
		const sesion = obtenerSesion()!;
		expect(sesion.vuelta?.porcentaje).toBe(50);
		expect(sesion.plan.map((p) => p.reps_objetivo)).toEqual(reducida.plan.map((p) => p.reps_objetivo));
		expect(sesion.plan[0].reps_objetivo).toBeLessThan(completa.plan[0].reps_objetivo);
		expect(sesion.plan[0].motivos).toContain('R-CAN-08');

		const parrafoObjetivo = Array.from(document.body.querySelectorAll('p'))
			.find((p) => p.textContent?.includes(M.sesion.progresoEjercicio(1, sesion.plan.length)))!
			.nextElementSibling!;
		expect(parrafoObjetivo.textContent).toContain(
			M.sesion.objetivo(sesion.plan[0].reps_objetivo, 'repeticiones', null),
		);
		expect(parrafoObjetivo.textContent).not.toContain('Finaliza la serie cuando creas');

		await new Promise((r) => setTimeout(r, DEMORA_TRAS_FOCO + 100));
		flushSync();
		expect(dichos()).toContain(VUELTA.avisoAlEmpezar(50));
		expect(dichos()).not.toContain(M.sesion.avisoChequeo);
	});

	it('en «Cómo se hace» el motivo dice que la cantidad baja por la pausa', async () => {
		estadoMock.historial = [sesionBase({ fecha: dia(-20) })];
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(boton(M.sesion.botonComoHacer)).toBeDefined());
		boton(M.sesion.botonComoHacer)!.click();
		flushSync();
		expect(document.body.textContent).toContain(M.motivos.frases['R-CAN-08']);
	});

	it('sin pregunta de esfuerzo en la última serie de una sesión reducida, pese a dos revisiones fáciles', async () => {
		const facil = ejercicioBase({
			id: 'ej-unico', nombre: 'Ejercicio único', patron: 'PUSH_H', progresion_id: 'ej-siguiente',
		});
		establecerCatalogo([facil, ejercicioBase({ id: 'ej-siguiente', patron: 'PUSH_H' })]);
		estadoMock.historial = [
			sesionBase({ id: 'rev-1', fecha: dia(-60), ejercicios: [{
				ejercicio_id: 'ej-unico', series_planificadas: 1, series_completadas: 1,
				reps_planificadas: 10, reps_reales: [12], rir_declarado: [4], zonas_dolor_reportadas: [],
			}] }),
			sesionBase({ id: 'rev-2', fecha: dia(-53), ejercicios: [{
				ejercicio_id: 'ej-unico', series_planificadas: 1, series_completadas: 1,
				reps_planificadas: 10, reps_reales: [12], rir_declarado: [4], zonas_dolor_reportadas: [],
			}] }),
			sesionBase({ id: 'ultima', fecha: dia(-20) }),
		];
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(boton(M.sesion.botonSerieTerminada)).toBeDefined());
		for (let i = 0; i < 20; i++) {
			const serie = boton(M.sesion.botonSerieTerminada);
			const descanso = boton(M.sesion.botonSaltarDescanso);
			if (serie) serie.click();
			else if (descanso) descanso.click();
			else break;
			flushSync();
			expect(document.body.textContent).not.toContain(M.sesion.preguntaEsfuerzo('repeticiones'));
		}
		await vi.waitFor(() => expect(estadoMock.cerrarSesionMock).toHaveBeenCalled());
	});

	it('una sesión guardada sin vuelta se reanuda y se cierra', async () => {
		const plan = [{
			ejercicio_id: 'ej-unico', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60,
		}];
		const sesion = crearEstadoInicial(plan, 'FULL_BODY', dia(0));
		restaurar(sesion);
		estadoMock.respaldo = { sesion, guardada: dia(0) };
		establecerCatalogo([ejercicioBase({ id: 'ej-unico', nombre: 'Ejercicio único' })]);
		estadoMock.historial = [];

		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(boton(M.sesion.botonSerieTerminada)).toBeDefined());
		boton(M.sesion.botonSerieTerminada)!.click();
		flushSync();
		await vi.waitFor(() => expect(estadoMock.cerrarSesionMock).toHaveBeenCalled());
	});
});
