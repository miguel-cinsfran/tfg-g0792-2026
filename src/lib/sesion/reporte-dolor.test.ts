import { describe, it, expect, beforeEach, vi } from 'vitest';
import { registrarReporte, buscarSustitutoDelReporte, mismasZonas } from './reporte-dolor';
import { AHORA } from '../../../tests/fixtures/ahora';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import type { EstadoEjercicio, Zona } from '$lib/motor/schema';
import type { PerfilParaSustituto } from '$lib/motor/dolor';

const dobles = vi.hoisted(() => ({
	registrarDolor: vi.fn(),
	corregirDolor: vi.fn(),
	bloquearEjercicio: vi.fn(),
	ampliarBloqueo: vi.fn(),
	obtenerEstadosTodos: vi.fn(),
	buscarSustituto: vi.fn(),
}));

vi.mock('$lib/stores/sesion.svelte', () => ({
	registrarDolor: (...args: unknown[]) => dobles.registrarDolor(...args),
	corregirDolor: (...args: unknown[]) => dobles.corregirDolor(...args),
}));

vi.mock('$lib/db/estado', () => ({
	obtenerEstadosTodos: (...args: unknown[]) => dobles.obtenerEstadosTodos(...args),
	bloquearEjercicio: (...args: unknown[]) => dobles.bloquearEjercicio(...args),
	ampliarBloqueo: (...args: unknown[]) => dobles.ampliarBloqueo(...args),
}));

vi.mock('$lib/motor/dolor', () => ({
	buscarSustituto: (...args: unknown[]) => dobles.buscarSustituto(...args),
}));

const perfil: PerfilParaSustituto = {
	evaluacion_por_patron: {
		PUSH: 'principiante', PULL: 'principiante', LEGS: 'principiante', CORE: 'principiante',
	},
	zonas_dolor_preexistente: ['rodillas'] as Zona[],
	tiene_anclaje: true,
};

function estadoBase(sobre: Partial<EstadoEjercicio> = {}): EstadoEjercicio {
	return {
		ejercicio_id: 'ej-a',
		series_objetivo: 3,
		reps_objetivo: 10,
		fecha_ultimo_uso: null,
		bloqueado: false,
		razon_bloqueo: null,
		fecha_bloqueo: null,
		fecha_revision: null,
		reintroduccion_sesiones_restantes: null,
		...sobre,
	};
}

beforeEach(() => {
	vi.clearAllMocks();
	dobles.bloquearEjercicio.mockResolvedValue(undefined);
	dobles.ampliarBloqueo.mockResolvedValue(undefined);
});

describe('registrarReporte', () => {
	it('sin zonas ya bloqueadas registra y despues bloquea con las zonas marcadas', async () => {
		const resultado = await registrarReporte('ej-a', ['hombros'], [], AHORA);

		expect(resultado).toBe('nuevo');
		expect(dobles.registrarDolor).toHaveBeenCalledWith(['hombros'], AHORA, false);
		expect(dobles.bloquearEjercicio).toHaveBeenCalledWith('ej-a', ['hombros'], AHORA);
		expect(dobles.registrarDolor.mock.invocationCallOrder[0]).toBeLessThan(
			dobles.bloquearEjercicio.mock.invocationCallOrder[0],
		);
		expect(dobles.ampliarBloqueo).not.toHaveBeenCalled();
		expect(dobles.corregirDolor).not.toHaveBeenCalled();
	});

	it('con zonas ya bloqueadas distintas amplia y despues corrige con previas y confirmadas', async () => {
		const previas: Zona[] = ['hombros'];
		const resultado = await registrarReporte('ej-a', ['codos'], previas, AHORA);

		expect(resultado).toBe('corregido');
		expect(dobles.ampliarBloqueo).toHaveBeenCalledWith('ej-a', ['codos'], AHORA);
		expect(dobles.corregirDolor).toHaveBeenCalledWith(previas, ['codos'], AHORA, false);
		expect(dobles.ampliarBloqueo.mock.invocationCallOrder[0]).toBeLessThan(
			dobles.corregirDolor.mock.invocationCallOrder[0],
		);
		expect(dobles.registrarDolor).not.toHaveBeenCalled();
		expect(dobles.bloquearEjercicio).not.toHaveBeenCalled();
	});

	it('con las mismas zonas en otro orden no llama a nada', async () => {
		const resultado = await registrarReporte(
			'ej-a',
			['codos', 'hombros'],
			['hombros', 'codos'],
			AHORA,
		);

		expect(resultado).toBe('igual');
		expect(dobles.registrarDolor).not.toHaveBeenCalled();
		expect(dobles.bloquearEjercicio).not.toHaveBeenCalled();
		expect(dobles.ampliarBloqueo).not.toHaveBeenCalled();
		expect(dobles.corregirDolor).not.toHaveBeenCalled();
	});

	it('abierto desde el descanso pasa el origen a registrar y a corregir', async () => {
		await registrarReporte('ej-a', ['hombros'], [], AHORA, true);
		expect(dobles.registrarDolor).toHaveBeenCalledWith(['hombros'], AHORA, true);

		vi.clearAllMocks();
		dobles.ampliarBloqueo.mockResolvedValue(undefined);
		await registrarReporte('ej-a', ['codos'], ['hombros'], AHORA, true);
		expect(dobles.corregirDolor).toHaveBeenCalledWith(['hombros'], ['codos'], AHORA, true);
	});

	it('mismasZonas ignora el orden de marcado', () => {
		expect(mismasZonas(['hombros', 'codos'], ['codos', 'hombros'])).toBe(true);
		expect(mismasZonas(['hombros'], ['hombros', 'codos'])).toBe(false);
	});
});

describe('buscarSustitutoDelReporte', () => {
	it('pasa a buscarSustituto los estados leidos con los mismos argumentos', async () => {
		const leidos = [estadoBase(), estadoBase({ ejercicio_id: 'ej-b', bloqueado: true })];
		dobles.obtenerEstadosTodos.mockResolvedValue(leidos);
		const ejercicio = ejercicioBase({ id: 'ej-a' });
		const catalogo = [ejercicio, ejercicioBase({ id: 'ej-b' })];
		const plan = [
			{
				ejercicio_id: 'ej-a',
				series: 2,
				reps_objetivo: 10,
				rir_objetivo: 2,
				descanso_segundos: 60,
			},
		] as const;
		const sustituto = ejercicioBase({ id: 'ej-c' });
		dobles.buscarSustituto.mockReturnValue(sustituto);

		const resultado = await buscarSustitutoDelReporte(
			ejercicio,
			['hombros'],
			catalogo,
			perfil,
			[...plan],
		);

		expect(resultado).toEqual({ sustituto, estados: leidos });
		expect(dobles.buscarSustituto).toHaveBeenCalledWith(
			ejercicio,
			['hombros'],
			catalogo,
			leidos,
			perfil,
			[...plan],
		);
	});

	it('cuando no hay sustituto devuelve null con los estados leidos', async () => {
		const leidos = [estadoBase()];
		dobles.obtenerEstadosTodos.mockResolvedValue(leidos);
		dobles.buscarSustituto.mockReturnValue(null);
		const ejercicio = ejercicioBase({ id: 'ej-a' });

		const resultado = await buscarSustitutoDelReporte(ejercicio, ['hombros'], [ejercicio], perfil, []);

		expect(resultado).toEqual({ sustituto: null, estados: leidos });
	});
});
