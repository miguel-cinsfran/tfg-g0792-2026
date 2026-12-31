// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '$lib/db/db';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import type { Ejercicio } from '$lib/motor/schema';
import { aplicarSugerencia } from './aplicar-sugerencia';

function completadaDe(ejercicio_id: string, reps: number) {
	return sesionBase({
		ejercicios: [{
			ejercicio_id,
			series_planificadas: 3,
			series_completadas: 3,
			reps_planificadas: reps,
			reps_reales: [reps],
			rir_declarado: [3],
			zonas_dolor_reportadas: [],
		}],
	});
}

describe('aplicar una sugerencia al cerrar', () => {
	beforeEach(async () => {
		if (!db.isOpen()) await db.open();
		await Promise.all(db.tables.map((t) => t.clear()));
	});

	afterEach(async () => {
		establecerCatalogo([]);
		await Promise.all(db.tables.map((t) => t.clear()));
	});

	it('subir repeticiones guarda el número nuevo y devuelve el nombre del ejercicio', async () => {
		const ejercicio = ejercicioBase({ id: 'ej-medio', nombre: 'Ejercicio medio' });
		establecerCatalogo([ejercicio]);
		const nombre = await aplicarSugerencia(
			{ ejercicio, sentido: 'subir', valor_actual: 10, nuevo_valor: 12, unidad: 'repeticiones' },
			'hipertrofia',
			completadaDe(ejercicio.id, 10),
		);

		expect(nombre).toBe('Ejercicio medio');
		expect((await db.estado_ejercicios.get(ejercicio.id))?.reps_objetivo).toBe(12);
	});

	it('bajar repeticiones guarda el número menor', async () => {
		const ejercicio = ejercicioBase({ id: 'ej-tiempo', nombre: 'Ejercicio de sostener', medido_en: 'segundos' });
		establecerCatalogo([ejercicio]);
		const nombre = await aplicarSugerencia(
			{ ejercicio, sentido: 'bajar', valor_actual: 30, nuevo_valor: 25, unidad: 'segundos' },
			'hipertrofia',
			completadaDe(ejercicio.id, 30),
		);

		expect(nombre).toBe('Ejercicio de sostener');
		expect((await db.estado_ejercicios.get(ejercicio.id))?.reps_objetivo).toBe(25);
	});

	it('cambiar de variante escribe el destino y devuelve su nombre', async () => {
		const origen = ejercicioBase({ id: 'ej-base', nombre: 'Variante base', progresion_id: 'ej-arriba' });
		const destino = ejercicioBase({ id: 'ej-arriba', nombre: 'Variante superior' });
		const catalogo: Ejercicio[] = [origen, destino];
		establecerCatalogo(catalogo);

		const nombre = await aplicarSugerencia(
			{ ejercicio: origen, destino_id: destino.id, sentido: 'subir' },
			'hipertrofia',
			completadaDe(origen.id, 10),
		);

		expect(nombre).toBe('Variante superior');
		expect((await db.estado_ejercicios.get(destino.id))?.ejercicio_id).toBe(destino.id);
	});

	it('la variante sin destino en el catálogo no escribe y devuelve null', async () => {
		const ejercicio = ejercicioBase({ id: 'ej-solo', nombre: 'Sin salida', progresion_id: 'ej-ausente' });
		establecerCatalogo([ejercicio]);

		const nombre = await aplicarSugerencia(
			{ ejercicio, destino_id: 'ej-ausente', sentido: 'subir' },
			'hipertrofia',
			completadaDe(ejercicio.id, 10),
		);

		expect(nombre).toBeNull();
		expect(await db.estado_ejercicios.count()).toBe(0);
	});
});
