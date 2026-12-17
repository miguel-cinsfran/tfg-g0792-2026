import { describe, it, expect } from 'vitest';
import {
	contarSeriesDeSesion,
	avisoAlEntrarDescanso,
	avisoAlSalirDescanso,
	textoEnSerie,
	textoEnSerieSinNombre,
	type DatosSiguiente,
} from './anuncios-de-serie';
import type { SesionEnCurso } from '$lib/motor/schema';
import type { Unidad } from '$lib/mensajes/formato';
import { AHORA } from '../../../tests/fixtures/ahora';

function sesion(sobre: Partial<SesionEnCurso>): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: AHORA,
		plan: [],
		indice_ejercicio: 0,
		indice_serie: 0,
		ejecutados: [],
		cancelada_por_dolor: false,
		...sobre,
	};
}

function siguiente(sobre: Partial<DatosSiguiente> = {}): DatosSiguiente {
	return { nombre: 'Flexión estándar', serie: 2, total: 2, cantidad: 6, unidad: 'repeticiones', ...sobre };
}

describe('contarSeriesDeSesion', () => {
	it('suma las series de los ejercicios previos mas las ya hechas del actual', () => {
		const s = sesion({
			plan: [
				{ ejercicio_id: 'ej-a', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
				{ ejercicio_id: 'ej-b', series: 2, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 },
			],
			indice_ejercicio: 1,
			indice_serie: 1,
		});

		expect(contarSeriesDeSesion(s)).toEqual({ hechas: 4, total: 5 });
	});

	it('sesion recien empezada: cero hechas y el total del plan', () => {
		const s = sesion({
			plan: [{ ejercicio_id: 'ej-a', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 60 }],
		});

		expect(contarSeriesDeSesion(s)).toEqual({ hechas: 0, total: 3 });
	});
});

describe('texto en serie al reanudar', () => {
	it('primera serie de varias nombra las series y la cantidad', () => {
		expect(textoEnSerie(siguiente({ serie: 1, total: 3, cantidad: 10 }))).toBe(
			'Flexión estándar, 3 series de 10 repeticiones',
		);
	});

	it('con una sola serie usa el singular', () => {
		expect(textoEnSerie(siguiente({ serie: 1, total: 1, cantidad: 10 }))).toBe(
			'Flexión estándar, 1 serie de 10 repeticiones',
		);
	});

	it('una serie intermedia nombra la serie, el total y la cantidad', () => {
		expect(textoEnSerie(siguiente({ serie: 2, total: 3, cantidad: 10 }))).toBe(
			'Flexión estándar, serie 2 de 3, 10 repeticiones',
		);
	});

	it('en un ejercicio por tiempo dice sus segundos', () => {
		expect(textoEnSerie(siguiente({ serie: 2, total: 3, cantidad: 45, unidad: 'segundos' }))).toBe(
			'Flexión estándar, serie 2 de 3, 45 segundos',
		);
	});
});

describe('texto en serie sin nombre, para manual', () => {
	it('dice la serie y la cantidad, sin nombrar el ejercicio', () => {
		expect(textoEnSerieSinNombre(siguiente({ serie: 1, total: 2, cantidad: 20, unidad: 'segundos' }))).toBe(
			'Serie 1 de 2, 20 segundos',
		);
		expect(textoEnSerieSinNombre(siguiente({ serie: 2, total: 3, cantidad: 10 }))).toBe(
			'Serie 2 de 3, 10 repeticiones',
		);
	});
});

describe('aviso al entrar al descanso', () => {
	it('descanso de 60 s: dice la serie y el descanso, y suena inicio-descanso', () => {
		const aviso = avisoAlEntrarDescanso(1, 2, 60, siguiente(), { cantidad: 10, indicada: 10, unidad: 'repeticiones' });
		expect(aviso.texto).toBe('Serie 1 de 2 completada. Descansa 1 minuto.');
		expect(aviso.sonido).toBe('inicio-descanso');
	});

	it('la cantidad ejecutada se dice cuando no es la indicada', () => {
		const aviso = avisoAlEntrarDescanso(1, 3, 90, siguiente(), {
			cantidad: 4, indicada: 10, unidad: 'repeticiones',
		});
		expect(aviso.texto).toBe('Serie 1 de 3 completada, con 4 repeticiones. Descansa 1 minuto 30 segundos.');
	});

	it('descanso de 15 s: añade lo que sigue en el mismo aviso', () => {
		const aviso = avisoAlEntrarDescanso(1, 2, 15, siguiente(), { cantidad: 10, indicada: 10, unidad: 'repeticiones' });
		expect(aviso.texto).toBe(
			'Serie 1 de 2 completada. Descansa 15 segundos. Sigue con Flexión estándar, serie 2 de 2, 6 repeticiones.',
		);
		expect(aviso.sonido).toBe('inicio-descanso');
	});

	it('en un ejercicio por tiempo lo que sigue dice la duración', () => {
		const aviso = avisoAlEntrarDescanso(1, 2, 15, siguiente({ cantidad: 45, unidad: 'segundos' as Unidad }), { cantidad: 45, indicada: 45, unidad: 'segundos' });
		expect(aviso.texto).toContain('Sigue con Flexión estándar, serie 2 de 2, 45 segundos.');
	});
});

describe('aviso al salir del descanso', () => {
	it('si no se dijo durante el descanso, dice lo que sigue y suena fin-descanso', () => {
		const aviso = avisoAlSalirDescanso(siguiente(), false);
		expect(aviso.texto).toBe('Sigue con Flexión estándar, serie 2 de 2, 6 repeticiones.');
		expect(aviso.sonido).toBe('fin-descanso');
	});

	it('si ya se dijo durante el descanso, solo suena fin-descanso', () => {
		const aviso = avisoAlSalirDescanso(siguiente(), true);
		expect(aviso.texto).toBeNull();
		expect(aviso.sonido).toBe('fin-descanso');
	});

	it('en un ejercicio por tiempo dice la duración', () => {
		const aviso = avisoAlSalirDescanso(siguiente({ cantidad: 45, unidad: 'segundos' as Unidad }), false);
		expect(aviso.texto).toBe('Sigue con Flexión estándar, serie 2 de 2, 45 segundos.');
	});
});
