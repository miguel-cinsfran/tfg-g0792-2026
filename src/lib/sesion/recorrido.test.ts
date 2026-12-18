// El recorrido se cuenta desde ejecutados: lo hecho, lo que se está
// haciendo y lo que falta, agrupado por ejercicio del plan.

import { describe, it, expect } from 'vitest';
import { recorrido, type EstadoSerie } from './recorrido';
import type { EjercicioEjecutado, EjercicioPlanificado, SesionEnCurso } from '$lib/motor/schema';

function plan(id: string, series: number): EjercicioPlanificado {
	return {
		ejercicio_id: id,
		series,
		reps_objetivo: 10,
		rir_objetivo: 2,
		descanso_segundos: 60,
	};
}

function ejecutado(id: string, series: number, hechas: number): EjercicioEjecutado {
	return {
		ejercicio_id: id,
		series_planificadas: series,
		series_completadas: hechas,
		reps_planificadas: 10,
		reps_reales: Array<number>(hechas).fill(10),
		rir_declarado: Array<number | null>(hechas).fill(null),
		zonas_dolor_reportadas: [],
	};
}

function sesion(
	planActual: EjercicioPlanificado[],
	ejecutados: EjercicioEjecutado[],
	indiceEjercicio: number,
	indiceSerie: number,
): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: 0,
		plan: planActual,
		indice_ejercicio: indiceEjercicio,
		indice_serie: indiceSerie,
		ejecutados,
		cancelada_por_dolor: false,
	};
}

describe('recorrido de la sesión', () => {
	it('al empezar, la primera serie es la actual y el resto falta', () => {
		const s = sesion([plan('a', 2), plan('b', 2)], [], 0, 0);
		expect(recorrido(s, true)).toEqual([
			['actual', 'falta'],
			['falta', 'falta'],
		]);
	});

	it('a mitad del segundo ejercicio, lo anterior está hecho y la serie siguiente es la actual', () => {
		const s = sesion(
			[plan('a', 2), plan('b', 2)],
			[ejecutado('a', 2, 2), ejecutado('b', 2, 1)],
			1,
			1,
		);
		expect(recorrido(s, true)).toEqual([
			['hecha', 'hecha'],
			['hecha', 'actual'],
		]);
	});

	it('en el descanso tras la última serie, la serie recién hecha cuenta como hecha y no hay actual', () => {
		const s = sesion([plan('a', 2), plan('b', 2)], [ejecutado('a', 2, 2)], 0, 2);
		expect(recorrido(s, false)).toEqual([
			['hecha', 'hecha'],
			['falta', 'falta'],
		]);
	});

	it('un ejercicio omitido atrás queda en falta, nunca como hecho', () => {
		const s = sesion(
			[plan('a', 2), plan('b', 2)],
			[ejecutado('a', 2, 0), ejecutado('b', 2, 1)],
			1,
			1,
		);
		expect(recorrido(s, true)).toEqual([
			['falta', 'falta'],
			['hecha', 'actual'],
		]);
	});

	it('un ejercicio sustituido no hereda las series del ejercicio que ocupó su lugar', () => {
		const s = sesion(
			[plan('a', 1), plan('sustituto', 2)],
			[ejecutado('a', 1, 1), ejecutado('anterior', 2, 2)],
			1,
			0,
		);
		expect(recorrido(s, true)).toEqual([['hecha'], ['actual', 'falta']]);
	});

	it('las hechas nunca pasan de las series planificadas', () => {
		const s = sesion([plan('a', 2)], [ejecutado('a', 2, 5)], 0, 2);
		expect(recorrido(s, false)).toEqual([['hecha', 'hecha']]);
	});

	it('el total de barras es la suma del plan y las hechas no bajan al avanzar', () => {
		const estados: SesionEnCurso[] = [
			sesion([plan('a', 2), plan('b', 3)], [], 0, 0),
			sesion([plan('a', 2), plan('b', 3)], [ejecutado('a', 2, 2)], 1, 0),
			sesion(
				[plan('a', 2), plan('b', 3)],
				[ejecutado('a', 2, 2), ejecutado('b', 3, 2)],
				1,
				2,
			),
			sesion(
				[plan('a', 2), plan('b', 3)],
				[ejecutado('a', 2, 2), ejecutado('b', 3, 3)],
				1,
				3,
			),
		];
		const total = 5;
		let hechasAntes = 0;
		for (const estado of estados) {
			const grupos: EstadoSerie[][] = recorrido(estado, true);
			expect(grupos.flat()).toHaveLength(total);
			const hechas = grupos.flat().filter((e) => e === 'hecha').length;
			expect(hechas).toBeGreaterThanOrEqual(hechasAntes);
			hechasAntes = hechas;
		}
	});
});
