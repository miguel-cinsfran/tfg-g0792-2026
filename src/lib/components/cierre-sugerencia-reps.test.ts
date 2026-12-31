// @vitest-environment jsdom
// Sugerencia de repeticiones en el cierre: la tarjeta muestra el número
// nuevo con su unidad y aceptarla lo guarda en el estado.
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import CierreSesion from './CierreSesion.svelte';
import { db } from '$lib/db/db';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { M } from '$lib/mensajes/ui';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import type { SesionCompletada } from '$lib/motor/schema';
import type { EstadoSerie } from '$lib/sesion/recorrido';
import type { SugerenciaProgresion } from '$lib/motor/progresion-sugerida';

const avisos = vi.hoisted(() => ({
	anunciarPolite: vi.fn(),
	goto: vi.fn(),
	sonar: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => avisos.goto(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => avisos.anunciarPolite(...args),
	anunciarAssertive: vi.fn(),
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => avisos.sonar(...args),
}));

// jsdom no trae ResizeObserver (BarraAccion lo usa en mount); stub inerte.
class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

function completadaCon(ejercicio_id: string, series: number, reps: number): SesionCompletada {
	return sesionBase({
		id: 'sesion-cierre-reps',
		tipo: 'FULL_BODY',
		ejercicios: [
			{
				ejercicio_id,
				series_planificadas: series,
				series_completadas: series,
				reps_planificadas: reps,
				reps_reales: [reps],
				rir_declarado: [3],
				zonas_dolor_reportadas: [],
			},
		],
		duracion_minutos: 20,
		cancelada_por_dolor: false,
	});
}

function montar(sugerencias: SugerenciaProgresion[], completada: SesionCompletada) {
	return mount(CierreSesion, {
		target: document.body,
		props: {
			cerrando: false,
			errorCerrar: null,
			completada,
			rachaCierre: null,
			progresoCierre: null,
			vistaPreviaCierre: null,
			sugerencias,
			objetivo: 'hipertrofia' as const,
			recorrido: [['hecha']] as EstadoSerie[][],
			sonido: null,
			onReintentar: () => Promise.resolve(),
		},
	});
}

function boton(texto: string): HTMLButtonElement | undefined {
	return Array.from(document.body.querySelectorAll<HTMLButtonElement>('button')).find(
		(b) => b.textContent?.trim() === texto,
	);
}

describe('sugerencia de repeticiones en el cierre', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(async () => {
		document.body.innerHTML = '';
		if (!db.isOpen()) await db.open();
		avisos.anunciarPolite.mockReset();
	});

	afterEach(async () => {
		if (instancia) unmount(instancia);
		establecerCatalogo([]);
		await Promise.all(db.tables.map((t) => t.clear()));
	});

	it('subir de 10 a 12 repeticiones muestra título y pregunta con los números', () => {
		const ejercicio = ejercicioBase({ id: 'ej-medio', nombre: 'Ejercicio medio' });
		establecerCatalogo([ejercicio]);
		instancia = montar(
			[{ ejercicio, sentido: 'subir', valor_actual: 10, nuevo_valor: 12, unidad: 'repeticiones' }],
			completadaCon('ej-medio', 3, 10),
		);
		flushSync();
		expect(document.body.textContent).toContain(M.sesion.sugerenciaRepsSubirTitulo);
		expect(document.body.textContent).toContain(
			M.sesion.sugerenciaRepsSubirPregunta('Ejercicio medio', 10, 12, 'repeticiones'),
		);
	});

	it('seguir igual no guarda nada y deja el continuar', async () => {
		const ejercicio = ejercicioBase({ id: 'ej-medio', nombre: 'Ejercicio medio' });
		establecerCatalogo([ejercicio]);
		instancia = montar(
			[{ ejercicio, sentido: 'subir', valor_actual: 10, nuevo_valor: 12, unidad: 'repeticiones' }],
			completadaCon('ej-medio', 3, 10),
		);
		flushSync();
		boton(M.sesion.sugerenciaRepsBotonNo)?.click();
		flushSync();
		expect(document.body.textContent).toContain(M.sesion.botonContinuar);
		expect(await db.estado_ejercicios.count()).toBe(0);
	});

	it('aceptar subir guarda el número nuevo y lo anuncia', async () => {
		const ejercicio = ejercicioBase({ id: 'ej-medio', nombre: 'Ejercicio medio' });
		establecerCatalogo([ejercicio]);
		instancia = montar(
			[{ ejercicio, sentido: 'subir', valor_actual: 10, nuevo_valor: 12, unidad: 'repeticiones' }],
			completadaCon('ej-medio', 3, 10),
		);
		flushSync();
		boton(M.sesion.sugerenciaProgresionBotonSi)?.click();
		await vi.waitFor(async () => {
			expect((await db.estado_ejercicios.get('ej-medio'))?.reps_objetivo).toBe(12);
		});
		expect(avisos.anunciarPolite).toHaveBeenCalledWith(
			M.sesion.anuncioProgresionAplicada('Ejercicio medio'),
		);
	});

	it('bajar de 30 a 25 segundos muestra título y pregunta con los segundos', () => {
		const ejercicio = ejercicioBase({
			id: 'ej-tiempo',
			nombre: 'Ejercicio de sostener',
			medido_en: 'segundos',
		});
		establecerCatalogo([ejercicio]);
		instancia = montar(
			[{ ejercicio, sentido: 'bajar', valor_actual: 30, nuevo_valor: 25, unidad: 'segundos' }],
			completadaCon('ej-tiempo', 2, 30),
		);
		flushSync();
		expect(document.body.textContent).toContain(M.sesion.sugerenciaRepsBajarTitulo);
		expect(document.body.textContent).toContain(
			M.sesion.sugerenciaRepsBajarPregunta('Ejercicio de sostener', 30, 25, 'segundos'),
		);
	});

	it('aceptar bajar guarda el número nuevo y lo anuncia', async () => {
		const ejercicio = ejercicioBase({
			id: 'ej-tiempo',
			nombre: 'Ejercicio de sostener',
			medido_en: 'segundos',
		});
		establecerCatalogo([ejercicio]);
		instancia = montar(
			[{ ejercicio, sentido: 'bajar', valor_actual: 30, nuevo_valor: 25, unidad: 'segundos' }],
			completadaCon('ej-tiempo', 2, 30),
		);
		flushSync();
		boton(M.sesion.sugerenciaRegresionBotonSi)?.click();
		await vi.waitFor(async () => {
			expect((await db.estado_ejercicios.get('ej-tiempo'))?.reps_objetivo).toBe(25);
		});
		expect(avisos.anunciarPolite).toHaveBeenCalledWith(
			M.sesion.anuncioProgresionAplicada('Ejercicio de sostener'),
		);
	});
});
