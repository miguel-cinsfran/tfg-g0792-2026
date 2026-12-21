// Test scaffold for bootstrap.ts (ADR-0008, ADR-0012)
// Phase 1 (RED): these tests will fail until bootstrap.ts is implemented.
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { crearError } from '$lib/errores/crear';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { ejercicioBase } from '../../tests/fixtures/ejercicio-base';
import { estadoBase } from '../../tests/fixtures/estado-base';
import { AHORA } from '../../tests/fixtures/ahora';

// Mock popularCatalogo to control Zod success/fail
const popularCatalogoMock = vi.fn();
vi.mock('$lib/catalogo/cargar', () => ({
	popularCatalogo: (...args: unknown[]) => popularCatalogoMock(...args),
}));

// Mock obtenerPerfil y la escritura de la migración de variantes.
const obtenerPerfilMock = vi.fn();
const actualizarPerfilMock = vi.fn();
vi.mock('$lib/db/perfil', () => ({
	obtenerPerfil: (...args: unknown[]) => obtenerPerfilMock(...args),
	actualizarPerfil: (...args: unknown[]) => actualizarPerfilMock(...args),
}));

// Mock de los estados que se leen al migrar un perfil viejo.
const obtenerEstadosTodosMock = vi.fn();
vi.mock('$lib/db/estado', () => ({
	obtenerEstadosTodos: (...args: unknown[]) => obtenerEstadosTodosMock(...args),
}));

// Mock db.perfil.count via mocking the db module
vi.mock('$lib/db/db', () => ({
	db: { perfil: { count: vi.fn() } },
}));

// Mock de perf (no-op en tests)
vi.mock('$lib/perf', () => ({
	marcar: vi.fn(() => 0),
	medir: vi.fn(),
}));

import { db } from '$lib/db/db';

const perfilEjemplo = {
	id: 1 as const,
	nombre: 'Test',
	anio_nacimiento: 1990,
	peso_kg: 70,
	disclaimer_aceptado: true,
	fecha_aceptacion_disclaimer: 1000000,
	objetivo: 'fuerza' as const,
	nivel_experiencia: 'principiante' as const,
	evaluacion_por_patron: { PUSH: 'principiante' as const, PULL: 'principiante' as const, LEGS: 'principiante' as const, CORE: 'principiante' as const },
	ajuste_desbalance_activo: null,
	fecha_evaluacion: 1000000,
	dias_semana: 3,
	duracion_sesion_min: 30,
	split: 'FULL_BODY' as const,
	zonas_dolor_preexistente: [],
	tiene_anclaje: false,
	fecha_primera_sesion: null,
	variantes_actuales: {},
};

describe('iniciarApp', () => {
	beforeEach(() => {
		popularCatalogoMock.mockReset();
		obtenerPerfilMock.mockReset();
		actualizarPerfilMock.mockReset();
		obtenerEstadosTodosMock.mockReset().mockResolvedValue([]);
		vi.mocked(db.perfil.count).mockReset();
	});

	afterEach(() => {
		vi.clearAllMocks();
		establecerCatalogo([]);
	});

	it('sin perfil guardado devuelve { perfil: null }', async () => {
		vi.resetModules();
		popularCatalogoMock.mockReturnValue(undefined);
		vi.mocked(db.perfil.count).mockResolvedValue(0);
		obtenerPerfilMock.mockResolvedValue(undefined);
		const { iniciarApp } = await import('$lib/bootstrap');
		const result = await iniciarApp();
		expect(result).toEqual({ perfil: null });
	});

	it('con perfil guardado devuelve { perfil: <Perfil> }', async () => {
		vi.resetModules();
		popularCatalogoMock.mockReturnValue(undefined);
		vi.mocked(db.perfil.count).mockResolvedValue(1);
		obtenerPerfilMock.mockResolvedValue(perfilEjemplo);
		const { iniciarApp } = await import('$lib/bootstrap');
		const result = await iniciarApp();
		expect(result).toEqual({ perfil: perfilEjemplo });
	});

	it('propaga ERR-BOOT-CATALOGO si popularCatalogo falla', async () => {
		vi.resetModules();
		popularCatalogoMock.mockImplementation(() => {
			throw crearError('ERR-BOOT-CATALOGO', 'Catálogo inválido: (raíz)');
		});
		const { iniciarApp } = await import('$lib/bootstrap');
		await expect(iniciarApp()).rejects.toMatchObject({ code: 'ERR-BOOT-CATALOGO' });
	});

	it('lanza ERR-BOOT-DEXIE si db.perfil.count falla', async () => {
		vi.resetModules();
		popularCatalogoMock.mockReturnValue(undefined);
		vi.mocked(db.perfil.count).mockRejectedValue(new Error('db closed'));
		const { iniciarApp } = await import('$lib/bootstrap');
		await expect(iniciarApp()).rejects.toMatchObject({ code: 'ERR-BOOT-DEXIE' });
	});

	it('envuelve ERR-DB-READ de obtenerPerfil como ERR-BOOT-DEXIE', async () => {
		vi.resetModules();
		popularCatalogoMock.mockReturnValue(undefined);
		vi.mocked(db.perfil.count).mockResolvedValue(0);
		obtenerPerfilMock.mockRejectedValue(crearError('ERR-DB-READ', 'Error al obtener perfil'));
		const { iniciarApp } = await import('$lib/bootstrap');
		await expect(iniciarApp()).rejects.toMatchObject({ code: 'ERR-BOOT-DEXIE' });
	});

	it('migra una sola vez las variantes al abrir con un perfil anterior', async () => {
		vi.resetModules();
		const { establecerCatalogo: establecer } = await import('$lib/catalogo/estado');
		establecer([
			ejercicioBase({ id: 'ej-base', patron: 'PUSH_H', progresion_id: 'ej-dificil' }),
			ejercicioBase({ id: 'ej-dificil', patron: 'PUSH_H', regresion_id: 'ej-base' }),
		]);
		const sinVariantes = { ...perfilEjemplo, variantes_actuales: undefined };
		popularCatalogoMock.mockReturnValue(undefined);
		vi.mocked(db.perfil.count).mockResolvedValue(1);
		obtenerPerfilMock.mockResolvedValue(sinVariantes);
		obtenerEstadosTodosMock.mockResolvedValue([
			estadoBase({ ejercicio_id: 'ej-base', fecha_ultimo_uso: AHORA }),
		]);
		try {
			const { iniciarApp } = await import('$lib/bootstrap');
			const result = await iniciarApp();
			expect(result.perfil?.variantes_actuales).toEqual({ 'ej-base': 'ej-base' });
			expect(actualizarPerfilMock).toHaveBeenCalledWith({
				variantes_actuales: { 'ej-base': 'ej-base' },
			});
			await iniciarApp();
			expect(actualizarPerfilMock).toHaveBeenCalledTimes(1);
		} finally {
			establecer([]);
		}
	});

	it('la segunda llamada devuelve el perfil cacheado sin re-ejecutar', async () => {
		vi.resetModules();
		popularCatalogoMock.mockReturnValue(undefined);
		vi.mocked(db.perfil.count).mockResolvedValue(1);
		obtenerPerfilMock.mockResolvedValue(perfilEjemplo);
		const { iniciarApp } = await import('$lib/bootstrap');
		const first = await iniciarApp();
		const second = await iniciarApp();
		expect(first).toEqual({ perfil: perfilEjemplo });
		expect(second).toEqual({ perfil: perfilEjemplo });
		expect(popularCatalogoMock).toHaveBeenCalledTimes(1);
	});
});

describe('+layout.ts load()', () => {
	it('traduce ERR-BOOT-CATALOGO a { error: code }', async () => {
		vi.resetModules();
		popularCatalogoMock.mockImplementation(() => {
			throw crearError('ERR-BOOT-CATALOGO', 'Catálogo inválido: (raíz)');
		});
		const mod = await import('../routes/+layout') as Record<string, unknown>;
		const loadFn = mod.load as () => Promise<Record<string, unknown>>;
		await expect(loadFn()).resolves.toEqual({ error: 'ERR-BOOT-CATALOGO' });
	});
});