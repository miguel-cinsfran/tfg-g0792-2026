// @vitest-environment jsdom
//
// Pantalla entera de cambiar u omitir durante la sesión, con la base de
// datos de prueba: el cambio y el descarte pasan por el store y Dexie.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { mount, unmount, flushSync } from 'svelte';
import PaginaSesion from './+page.svelte';
import { M } from '$lib/mensajes/ui';
import { db } from '$lib/db/db';
import { comenzar, descartar, obtenerSesion } from '$lib/stores/sesion.svelte';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { CatalogoSchema } from '$lib/catalogo/schema';
import { piloto } from '$lib/sesion/cableado-piloto.svelte';
import type { EjercicioPlanificado, VueltaAplicada } from '$lib/motor/schema';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { estadoBase } from '../../../tests/fixtures/estado-base';
import { AHORA, DIA_MS } from '../../../tests/fixtures/ahora';
import catalogoRaw from '../../../static/data/catalogo.json' with { type: 'json' };

const ACTUAL = 'ej-003-push-h-flexion-rodillas';
const VARIANTE = 'ej-002-push-h-flexion-inclinada';
const OTRA = 'ej-041-squat-sentadilla-silla';
const ACTUAL_TIEMPO = 'ej-072-core-hollow-hold';

const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;
const nombreDe = (id: string) => catalogo.find((e) => e.id === id)!.nombre;

const mock = vi.hoisted(() => ({
	goto: vi.fn(),
	anunciarPolite: vi.fn(),
	anunciarAssertive: vi.fn(),
	anunciarYa: vi.fn(),
	anunciarEnTurno: vi.fn(),
	sonar: vi.fn(),
	vibrar: vi.fn(),
	anunciarError: vi.fn(),
}));

vi.mock('$app/navigation', () => ({ goto: (...a: unknown[]) => mock.goto(...a) }));
vi.mock('$app/paths', () => ({ resolve: (r: string) => r }));
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...a: unknown[]) => mock.anunciarPolite(...a),
	anunciarAssertive: (...a: unknown[]) => mock.anunciarAssertive(...a),
}));
vi.mock('$lib/a11y/anunciar-ya', () => ({
	anunciarYa: (t: string) => { mock.anunciarYa(t); mock.anunciarPolite(t); },
	anunciarEnTurno: (t: string) => { mock.anunciarEnTurno(t); mock.anunciarPolite(t); },
}));
vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...a: unknown[]) => mock.sonar(...a),
	precargar: () => {}, sonidosActivados: () => false,
}));
vi.mock('$lib/sonido/musica', () => ({
	callarFondo: () => {}, reproducirFondo: () => {},
	musicaActivada: () => false, establecerMusicaActivada: () => {},
}));
vi.mock('$lib/haptica/vibrar', () => ({ vibrar: (...a: unknown[]) => mock.vibrar(...a) }));
vi.mock('$lib/errores/anunciar', () => ({ anunciarError: (...a: unknown[]) => mock.anunciarError(...a) }));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

function boton(texto: string): HTMLButtonElement | undefined {
	return Array.from(document.body.querySelectorAll('button')).find(
		(b) => b.textContent?.trim() === texto,
	);
}

function tocar(texto: string): void {
	const b = boton(texto);
	expect(b, `Falta «${texto}»`).toBeDefined();
	b?.click();
	flushSync();
}

function finalizarSerie(): void {
	tocar(M.sesion.botonSerieTerminada);
	if (boton(M.sesion.botonSaltarDescanso)) tocar(M.sesion.botonSaltarDescanso);
}

function slot(id: string, series = 3, bloque?: number): EjercicioPlanificado {
	return {
		ejercicio_id: id, series, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60,
		...(bloque === undefined ? {} : { bloque }),
	};
}

async function asentar(): Promise<void> {
	await new Promise((r) => setTimeout(r, 0));
	await new Promise((r) => setTimeout(r, 0));
	flushSync();
}

describe('cambiar u omitir en /sesion', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	async function montar(
		plan: EjercicioPlanificado[],
		opciones: { modo?: 'manual' | 'automatico'; vuelta?: VueltaAplicada } = {},
	): Promise<void> {
		localStorage.setItem('modo-sesion', opciones.modo ?? 'manual');
		if (opciones.modo === 'automatico') localStorage.setItem('sesion-preparacion-seg', '10');
		comenzar(plan, 'FULL_BODY', AHORA, undefined, opciones.vuelta ?? null);
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await asentar();
	}

	beforeEach(async () => {
		document.body.innerHTML = '';
		localStorage.clear();
		descartar();
		await Promise.all([
			db.perfil.clear(), db.estado_ejercicios.clear(), db.sesiones.clear(),
			db.historial_dolor.clear(), db.sesion_en_curso.clear(),
		]);
		await db.perfil.put(perfilBase());
		establecerCatalogo(catalogo);
		for (const f of [mock.goto, mock.anunciarPolite, mock.anunciarAssertive,
			mock.anunciarYa, mock.anunciarEnTurno, mock.sonar, mock.vibrar, mock.anunciarError]) {
			f.mockReset();
		}
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		descartar();
		establecerCatalogo([]);
		localStorage.clear();
	});

	it('P1: el botón va antes de Reportar dolor, abre la pantalla y volver retoma la cuenta en pausa', async () => {
		await montar([slot(ACTUAL, 3)], { modo: 'automatico' });
		const botones = Array.from(document.body.querySelectorAll('button')).map((b) => b.textContent?.trim());
		expect(botones.indexOf(M.sesion.botonCambiarUOmitir)).toBeGreaterThan(botones.indexOf(M.sesion.botonComoHacer));
		expect(botones.indexOf(M.sesion.botonCambiarUOmitir)).toBeLessThan(botones.indexOf(M.sesion.botonReportarDolor));
		expect(piloto.enPausa()).toBe(false);

		tocar(M.sesion.botonCambiarUOmitir);
		expect(document.querySelector('h1')?.textContent).toBe(M.sesion.botonCambiarUOmitir);
		const texto = Array.from(document.body.querySelectorAll('p')).map((p) => p.textContent?.trim());
		expect(texto).toContain(M.sesion.textoCambio);
		expect(texto).toContain(M.sesion.fraseDolorAlFinal);
		expect(boton(M.sesion.botonCambiarPor(nombreDe(VARIANTE)))).toBeDefined();
		expect(boton(M.sesion.botonOmitirPatron)).toBeDefined();
		expect(boton(M.sesion.botonVolverAlEjercicio)).toBeDefined();
		expect(texto.indexOf(M.sesion.textoCambio)).toBeLessThan(texto.indexOf(M.sesion.fraseDolorAlFinal));
		expect(piloto.enPausa()).toBe(true);

		tocar(M.sesion.botonVolverAlEjercicio);
		expect(document.querySelector('h1')?.textContent).toBe(nombreDe(ACTUAL));
		expect(piloto.enPausa()).toBe(true);
		expect(document.activeElement?.id).toBe('piloto-pausa');
		tocar(M.sesion.botonReanudarPiloto);
		expect(piloto.enPausa()).toBe(false);
		expect(await db.historial_dolor.count()).toBe(0);
	});

	it('P2 y P4: cambiar a mitad guarda la variante de hoy con las series que faltan y no toca el plan', async () => {
		await montar([slot(ACTUAL, 3)]);
		finalizarSerie();
		finalizarSerie();
		tocar(M.sesion.botonCambiarUOmitir);
		tocar(M.sesion.botonCambiarPor(nombreDe(VARIANTE)));

		const s = obtenerSesion()!;
		expect(s.plan[0].ejercicio_id).toBe(VARIANTE);
		expect(s.plan[0].series).toBe(1);
		expect(s.plan[0].motivos).toContain('R-ELE-11');
		expect(s.cancelada_por_dolor).toBe(false);
		expect((await db.perfil.get(1))?.variantes_actuales).toEqual({});
		expect(await db.historial_dolor.count()).toBe(0);

		finalizarSerie();
		await vi.waitFor(async () => expect(await db.sesiones.count()).toBe(1));
		const completada = (await db.sesiones.toArray())[0];
		expect(completada.ejercicios.reduce((n, e) => n + e.series_completadas, 0)).toBe(3);
		expect(completada.ejercicios.find((e) => e.ejercicio_id === VARIANTE)?.motivos).toContain('R-ELE-11');
	});

	it('P2: con la cantidad reducida por una pausa larga la variante de hoy también va reducida', async () => {
		const vuelta: VueltaAplicada = { porcentaje: 50, cantidades: { [ACTUAL]: 10 } };
		await montar([slot(ACTUAL, 3)], { vuelta });
		tocar(M.sesion.botonCambiarUOmitir);
		tocar(M.sesion.botonCambiarPor(nombreDe(VARIANTE)));
		expect(obtenerSesion()?.plan[0].reps_objetivo).toBe(4);
		expect(obtenerSesion()?.plan[0].motivos).toContain('R-CAN-08');
	});

	it('cerrar la app justo después de cambiar, sin series hechas, retoma la variante de hoy', async () => {
		await montar([slot(ACTUAL, 3)]);
		tocar(M.sesion.botonCambiarUOmitir);
		tocar(M.sesion.botonCambiarPor(nombreDe(VARIANTE)));
		const respaldo = await vi.waitFor(async () => {
			const guardada = await db.sesion_en_curso.get(1);
			expect(guardada?.sesion.plan[0].ejercicio_id).toBe(VARIANTE);
			return guardada;
		});
		if (instancia) unmount(instancia);
		instancia = undefined;
		descartar();
		await asentar();
		await db.sesion_en_curso.put(respaldo!);
		instancia = mount(PaginaSesion, { target: document.body });
		flushSync();
		await vi.waitFor(() => expect(obtenerSesion()?.plan[0].ejercicio_id).toBe(VARIANTE));
		expect(obtenerSesion()?.plan[0].motivos).toContain('R-ELE-11');
		expect(obtenerSesion()?.plan[0].series).toBe(3);
		expect(obtenerSesion()?.ejecutados).toEqual([]);
	});

	it('P3: sin variante ofrece omitir y la sesión sigue con el ejercicio que viene', async () => {
		const sinVariante = ['ej-001-push-h-flexion-pared', OTRA];
		await montar(sinVariante.map((id) => slot(id, 3)));
		tocar(M.sesion.botonCambiarUOmitir);
		expect(document.body.textContent).toContain(M.sesion.sinVarianteHoy);
		expect(boton(M.sesion.botonCambiarPor(nombreDe(ACTUAL)))).toBeUndefined();
		tocar(M.sesion.botonOmitirPatron);
		expect(document.querySelector('h1')?.textContent).toBe(nombreDe(OTRA));
		expect(obtenerSesion()?.omitidos).toEqual([0]);
		expect(await db.historial_dolor.count()).toBe(0);
	});

	it('P3: omitir el último con series hechas cierra y guarda la sesión', async () => {
		await montar([slot(ACTUAL, 2), slot(OTRA, 1)]);
		finalizarSerie();
		finalizarSerie();
		expect(document.querySelector('h1')?.textContent).toBe(nombreDe(OTRA));
		tocar(M.sesion.botonCambiarUOmitir);
		tocar(M.sesion.botonOmitirPatron);
		await vi.waitFor(async () => expect(await db.sesiones.count()).toBe(1));
		expect(await db.historial_dolor.count()).toBe(0);
		expect((await db.perfil.get(1))?.fecha_primera_sesion).not.toBeNull();
	});

	it('P6: omitir el último sin ninguna serie descarta la sesión sin sumar a la semana ni a la racha', async () => {
		await montar([slot(ACTUAL, 1)]);
		tocar(M.sesion.botonCambiarUOmitir);
		tocar(M.sesion.botonOmitirPatron);
		await asentar();
		expect(obtenerSesion()).toBeNull();
		expect(await db.sesiones.count()).toBe(0);
		expect(await db.sesion_en_curso.count()).toBe(0);
		expect((await db.perfil.get(1))?.fecha_primera_sesion).toBeNull();
		expect(mock.anunciarPolite).toHaveBeenCalledWith(M.sesion.anuncioSesionDescartada);
		expect(mock.goto).toHaveBeenCalledWith('/');
	});

	it('1: al cambiar en automático el ejercicio nuevo arranca su cuenta, no la del anterior en pausa', async () => {
		await montar([slot(ACTUAL, 3)], { modo: 'automatico' });
		tocar(M.sesion.botonCambiarUOmitir);
		tocar(M.sesion.botonCambiarPor(nombreDe(VARIANTE)));
		expect(piloto.enPausa()).toBe(false);
		expect(piloto.obtenerEstado()).toMatchObject({ accion: 'preparar', enPausa: false, ciclo: 1 });
		await vi.waitFor(
			() => expect(mock.anunciarYa.mock.calls.filter(([t]) => String(t).includes(nombreDe(VARIANTE))))
				.toHaveLength(1),
			{ timeout: 4000 },
		);
	});

	it('2: al omitir y seguir en automático el que viene arranca su cuenta, no la pausada', async () => {
		await montar([slot(ACTUAL, 3), slot(OTRA, 2)], { modo: 'automatico' });
		tocar(M.sesion.botonCambiarUOmitir);
		tocar(M.sesion.botonOmitirPatron);
		expect(piloto.enPausa()).toBe(false);
		expect(piloto.obtenerEstado()).toMatchObject({ accion: 'preparar', enPausa: false, ciclo: 1 });
		await vi.waitFor(
			() => expect(mock.anunciarYa.mock.calls.filter(([t]) => String(t).includes(nombreDe(OTRA))))
				.toHaveLength(1),
			{ timeout: 4000 },
		);
	});

	it('3: una variante en pausa no se ofrece en la pantalla', async () => {
		await db.estado_ejercicios.put(estadoBase({
			ejercicio_id: VARIANTE, bloqueado: true, razon_bloqueo: 'Hombros',
			fecha_bloqueo: AHORA, fecha_revision: AHORA + 28 * DIA_MS,
		}));
		await montar([slot(ACTUAL, 3)]);
		tocar(M.sesion.botonCambiarUOmitir);
		expect(boton(M.sesion.botonCambiarPor(nombreDe(VARIANTE)))).toBeUndefined();
		expect(boton(M.sesion.botonCambiarPor(nombreDe('ej-001-push-h-flexion-pared')))).toBeDefined();
	});

	it('4: una variante que ya está en la sesión de hoy no se ofrece', async () => {
		await montar([slot(ACTUAL, 3), slot(VARIANTE, 3)]);
		tocar(M.sesion.botonCambiarUOmitir);
		expect(boton(M.sesion.botonCambiarPor(nombreDe(VARIANTE)))).toBeUndefined();
		expect(boton(M.sesion.botonCambiarPor(nombreDe('ej-001-push-h-flexion-pared')))).toBeDefined();
		tocar(M.sesion.botonOmitirPatron);
		expect(obtenerSesion()?.plan[1].ejercicio_id).toBe(VARIANTE);
		expect(obtenerSesion()?.omitidos).toEqual([0]);
	});

	it('5: el gesto Atrás en CAMBIO vuelve al ejercicio, conserva la sesión y no navega', async () => {
		await montar([slot(ACTUAL, 3)], { modo: 'automatico' });
		tocar(M.sesion.botonCambiarUOmitir);
		const ev = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(ev);
		flushSync();
		expect(ev.defaultPrevented).toBe(true);
		expect(document.querySelector('h1')?.textContent).toBe(nombreDe(ACTUAL));
		expect(obtenerSesion()?.plan[0].ejercicio_id).toBe(ACTUAL);
		expect(mock.goto).not.toHaveBeenCalled();
	});

	it('6: al volver con la cuenta en pausa el foco queda en Reanudar', async () => {
		await montar([slot(ACTUAL_TIEMPO, 3, 0)]);
		tocar(M.sesion.sostenerEmpezar);
		expect(piloto.enPausa()).toBe(false);
		tocar(M.sesion.botonCambiarUOmitir);
		expect(piloto.enPausa()).toBe(true);
		tocar(M.sesion.botonVolverAlEjercicio);
		expect(document.activeElement?.id).toBe('piloto-pausa');
		expect(boton(M.sesion.botonReanudarPiloto)).toBeDefined();
		expect(piloto.enPausa()).toBe(true);
	});
});
