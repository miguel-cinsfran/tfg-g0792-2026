// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { db } from './db';
import { obtenerSesionPorId } from './sesiones';
import { sesionDelHistorial } from '$lib/../../tests/fixtures/sesion-del-historial';

beforeEach(async () => {
	if (!db.isOpen()) await db.open();
});

afterEach(async () => {
	vi.restoreAllMocks();
	await Promise.all(db.tables.map((t) => t.clear()));
});

describe('obtenerSesionPorId', () => {
	it('devuelve la sesión guardada con ese identificador', async () => {
		const sesion = sesionDelHistorial({ id: 'sesion-elegida' });
		await db.sesiones.add(sesion);

		expect(await obtenerSesionPorId('sesion-elegida')).toEqual(sesion);
	});

	it('un identificador que no está devuelve undefined', async () => {
		await db.sesiones.add(sesionDelHistorial());

		expect(await obtenerSesionPorId('sesion-inexistente')).toBeUndefined();
	});

	it('un fallo de Dexie se convierte en ERR-DB-READ', async () => {
		vi.spyOn(db.sesiones, 'get').mockRejectedValue(new Error('dexie error'));

		await expect(obtenerSesionPorId('sesion-elegida')).rejects.toMatchObject({
			code: 'ERR-DB-READ',
		});
	});
});
