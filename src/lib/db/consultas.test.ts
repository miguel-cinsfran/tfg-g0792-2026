// @vitest-environment node
//
// Wiring de las consultas reactivas de la UI: cada suscripción entrega el
// dato, vuelve a avisar cuando cambia, corta al desuscribirse y traduce
// el fallo con su mensaje y su error original.

import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { db } from './db';
import { guardarPerfil } from './perfil';
import { guardarEstado } from './estado';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import {
	suscribirPerfil,
	suscribirEstados,
	suscribirBloqueados,
	suscribirHistorial,
	suscribirHistorialDolor,
} from './consultas';
import { mensajePara } from '$lib/errores/mensajes';
import type { Perfil, EstadoEjercicio, RegistroDolor } from '$lib/motor/schema';

beforeEach(async () => {
	if (!db.isOpen()) await db.open();
});

afterEach(async () => {
	vi.restoreAllMocks();
	await Promise.all(db.tables.map((t) => t.clear()));
});

const perfilEjemplo: Omit<Perfil, 'id'> = {
	nombre: 'Ana',
	anio_nacimiento: 1990,
	peso_kg: 70,
	disclaimer_aceptado: true,
	fecha_aceptacion_disclaimer: 1000000,
	objetivo: 'fuerza',
	nivel_experiencia: 'principiante',
	evaluacion_por_patron: { PUSH: 'principiante', PULL: 'principiante', LEGS: 'principiante', CORE: 'principiante' },
	ajuste_desbalance_activo: null,
	fecha_evaluacion: 1000000,
	dias_semana: 3,
	duracion_sesion_min: 30,
	split: 'FULL_BODY',
	zonas_dolor_preexistente: [],
	tiene_anclaje: false,
	fecha_primera_sesion: null,
};

const estadoBloqueado: EstadoEjercicio = {
	ejercicio_id: 'ej-001-push-h-flexion-pared',
	series_objetivo: 3,
	reps_objetivo: 8,
	bloqueado: true,
	razon_bloqueo: 'Dolor en hombros',
	fecha_bloqueo: 1000,
	fecha_revision: 1000 + 86_400_000,
	fecha_ultimo_uso: null,
};

const estadoLibre: EstadoEjercicio = {
	...estadoBloqueado,
	ejercicio_id: 'ej-002-push-v-flexion-inclinada',
	bloqueado: false,
	razon_bloqueo: null,
	fecha_bloqueo: null,
	fecha_revision: null,
};

const registroDolor: RegistroDolor = {
	id: 'dolor-1',
	ejercicio_id: estadoBloqueado.ejercicio_id,
	zonas: ['hombros'],
	fecha: 2000,
	estado: 'bloqueado',
};

async function esperarLlamadas(alRecibir: ReturnType<typeof vi.fn>, cantidad: number): Promise<void> {
	await vi.waitFor(() => {
		expect(alRecibir.mock.calls.length).toBeGreaterThanOrEqual(cantidad);
	});
}

async function comprobarFallo(
	alFallar: ReturnType<typeof vi.fn>,
	fallo: Error,
): Promise<void> {
	await vi.waitFor(() => {
		expect(alFallar).toHaveBeenCalledWith(
			mensajePara('ERR-DB-READ'),
			expect.objectContaining({ code: 'ERR-DB-READ' }),
		);
	});
	expect(alFallar.mock.calls[0]![1].causa).toBe(fallo);
}

describe('suscribirPerfil', () => {
	it('entrega el perfil guardado y avisa al cambiar', async () => {
		await guardarPerfil({ ...perfilEjemplo, nombre: 'Ana' });
		const alRecibir = vi.fn();
		const desuscribir = suscribirPerfil(alRecibir, vi.fn());
		await esperarLlamadas(alRecibir, 1);
		expect(alRecibir).toHaveBeenCalledWith(expect.objectContaining({ nombre: 'Ana' }));

		await guardarPerfil({ ...perfilEjemplo, nombre: 'Beto' });
		await esperarLlamadas(alRecibir, 2);
		expect(alRecibir).toHaveBeenLastCalledWith(expect.objectContaining({ nombre: 'Beto' }));
		desuscribir();
	});

	it('entrega null cuando no hay perfil guardado y corta al desuscribirse', async () => {
		const alRecibir = vi.fn();
		const desuscribir = suscribirPerfil(alRecibir, vi.fn());
		await esperarLlamadas(alRecibir, 1);
		expect(alRecibir).toHaveBeenCalledWith(null);

		desuscribir();
		await guardarPerfil({ ...perfilEjemplo, nombre: 'Ana' });
		await new Promise((r) => setTimeout(r, 20));
		expect(alRecibir).toHaveBeenCalledTimes(1);
	});

	it('entrega el mensaje y el error de la lectura fallida', async () => {
		const fallo = new Error('fallo de lectura');
		vi.spyOn(db.perfil, 'get').mockImplementation(() => { throw fallo; });
		const alFallar = vi.fn();
		const desuscribir = suscribirPerfil(vi.fn(), alFallar);
		await comprobarFallo(alFallar, fallo);
		desuscribir();
	});
});

describe('suscribirEstados', () => {
	it('entrega los estados guardados y avisa al cambiar', async () => {
		await guardarEstado(estadoBloqueado);
		const alRecibir = vi.fn();
		const desuscribir = suscribirEstados(alRecibir, vi.fn());
		await esperarLlamadas(alRecibir, 1);
		expect(alRecibir).toHaveBeenCalledWith([
			expect.objectContaining({ ejercicio_id: estadoBloqueado.ejercicio_id }),
		]);

		await guardarEstado(estadoLibre);
		await esperarLlamadas(alRecibir, 2);
		expect(alRecibir).toHaveBeenLastCalledWith([
			expect.objectContaining({ ejercicio_id: estadoBloqueado.ejercicio_id }),
			expect.objectContaining({ ejercicio_id: estadoLibre.ejercicio_id }),
		]);
		desuscribir();
	});

	it('entrega lista vacia sin estados y corta al desuscribirse', async () => {
		const alRecibir = vi.fn();
		const desuscribir = suscribirEstados(alRecibir, vi.fn());
		await esperarLlamadas(alRecibir, 1);
		expect(alRecibir).toHaveBeenCalledWith([]);

		desuscribir();
		await guardarEstado(estadoBloqueado);
		await new Promise((r) => setTimeout(r, 20));
		expect(alRecibir).toHaveBeenCalledTimes(1);
	});

	it('entrega el mensaje y el error de la lectura fallida', async () => {
		const fallo = new Error('fallo de lectura');
		vi.spyOn(db.estado_ejercicios, 'toArray').mockImplementation(() => { throw fallo; });
		const alFallar = vi.fn();
		const desuscribir = suscribirEstados(vi.fn(), alFallar);
		await comprobarFallo(alFallar, fallo);
		desuscribir();
	});
});

describe('suscribirBloqueados', () => {
	it('entrega solo los estados bloqueados y avisa al cambiar', async () => {
		await guardarEstado(estadoBloqueado);
		const alRecibir = vi.fn();
		const desuscribir = suscribirBloqueados(alRecibir, vi.fn());
		await esperarLlamadas(alRecibir, 1);
		expect(alRecibir).toHaveBeenCalledWith([
			expect.objectContaining({ ejercicio_id: estadoBloqueado.ejercicio_id }),
		]);

		await guardarEstado(estadoLibre);
		await esperarLlamadas(alRecibir, 2);
		expect(alRecibir).toHaveBeenLastCalledWith([
			expect.objectContaining({ ejercicio_id: estadoBloqueado.ejercicio_id }),
		]);
		desuscribir();
	});

	it('entrega lista vacia sin bloqueados y corta al desuscribirse', async () => {
		await guardarEstado(estadoLibre);
		const alRecibir = vi.fn();
		const desuscribir = suscribirBloqueados(alRecibir, vi.fn());
		await esperarLlamadas(alRecibir, 1);
		expect(alRecibir).toHaveBeenCalledWith([]);

		desuscribir();
		await guardarEstado(estadoBloqueado);
		await new Promise((r) => setTimeout(r, 20));
		expect(alRecibir).toHaveBeenCalledTimes(1);
	});

	it('entrega el mensaje y el error de la lectura fallida', async () => {
		const fallo = new Error('fallo de lectura');
		vi.spyOn(db.estado_ejercicios, 'filter').mockImplementation(() => { throw fallo; });
		const alFallar = vi.fn();
		const desuscribir = suscribirBloqueados(vi.fn(), alFallar);
		await comprobarFallo(alFallar, fallo);
		desuscribir();
	});
});

describe('suscribirHistorial', () => {
	it('entrega el historial ordenado y avisa al cambiar', async () => {
		await db.sesiones.bulkAdd([sesionBase({ id: 'antigua', fecha: 1000 }), sesionBase({ id: 'reciente', fecha: 3000 })]);
		const alRecibir = vi.fn();
		const desuscribir = suscribirHistorial(alRecibir, vi.fn());
		await esperarLlamadas(alRecibir, 1);
		expect(alRecibir.mock.calls[0]![0].map((s: { id: string }) => s.id)).toEqual(['reciente', 'antigua']);

		await db.sesiones.add(sesionBase({ id: 'nueva', fecha: 4000 }));
		await esperarLlamadas(alRecibir, 2);
		expect(alRecibir.mock.calls[1]![0].map((s: { id: string }) => s.id)).toEqual(['nueva', 'reciente', 'antigua']);
		desuscribir();
	});

	it('entrega lista vacia sin sesiones y corta al desuscribirse', async () => {
		const alRecibir = vi.fn();
		const desuscribir = suscribirHistorial(alRecibir, vi.fn());
		await esperarLlamadas(alRecibir, 1);
		expect(alRecibir).toHaveBeenCalledWith([]);

		desuscribir();
		await db.sesiones.add(sesionBase());
		await new Promise((r) => setTimeout(r, 20));
		expect(alRecibir).toHaveBeenCalledTimes(1);
	});

	it('entrega el mensaje y el error de la lectura fallida', async () => {
		const fallo = new Error('fallo de lectura');
		vi.spyOn(db.sesiones, 'orderBy').mockImplementation(() => { throw fallo; });
		const alFallar = vi.fn();
		const desuscribir = suscribirHistorial(vi.fn(), alFallar);
		await comprobarFallo(alFallar, fallo);
		desuscribir();
	});
});

describe('suscribirHistorialDolor', () => {
	it('entrega el historial de dolor y avisa al cambiar', async () => {
		await db.historial_dolor.add(registroDolor);
		const alRecibir = vi.fn();
		const desuscribir = suscribirHistorialDolor(alRecibir, vi.fn());
		await esperarLlamadas(alRecibir, 1);
		expect(alRecibir).toHaveBeenCalledWith([registroDolor]);

		await db.historial_dolor.add({ ...registroDolor, id: 'dolor-2', fecha: 3000 });
		await esperarLlamadas(alRecibir, 2);
		expect(alRecibir.mock.calls[1]![0].map((r: RegistroDolor) => r.id)).toEqual(['dolor-2', 'dolor-1']);
		desuscribir();
	});

	it('entrega lista vacia sin registros y corta al desuscribirse', async () => {
		const alRecibir = vi.fn();
		const desuscribir = suscribirHistorialDolor(alRecibir, vi.fn());
		await esperarLlamadas(alRecibir, 1);
		expect(alRecibir).toHaveBeenCalledWith([]);

		desuscribir();
		await db.historial_dolor.add(registroDolor);
		await new Promise((r) => setTimeout(r, 20));
		expect(alRecibir).toHaveBeenCalledTimes(1);
	});

	it('entrega el mensaje y el error de la lectura fallida', async () => {
		const fallo = new Error('fallo de lectura');
		vi.spyOn(db.historial_dolor, 'orderBy').mockImplementation(() => { throw fallo; });
		const alFallar = vi.fn();
		const desuscribir = suscribirHistorialDolor(vi.fn(), alFallar);
		await comprobarFallo(alFallar, fallo);
		desuscribir();
	});
});
