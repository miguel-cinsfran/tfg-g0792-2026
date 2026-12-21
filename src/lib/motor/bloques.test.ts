// Los bloques deciden el orden de las series dentro de la sesión. Las
// pruebas recorren el plan como lo haría la pantalla: completan la serie
// que devuelve siguientePaso y vuelven a preguntar.

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { formarBloques, siguientePaso } from './bloques';
import { aplicarSerieCompletada, omitirEjercicio } from './serie';
import { aplicarSustitucion, registrarZonasDolor } from './dolor';
import { parametrosDeObjetivo } from './reglas';
import type {
	Ejercicio,
	EjercicioEjecutado,
	EjercicioPlanificado,
	Patron,
	SesionEnCurso,
} from './schema';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';

interface Lugar {
	id: string;
	patron: Patron;
	series: number;
}

function lugares(...entradas: Lugar[]): Lugar[] {
	return entradas;
}

function planDe(entradas: readonly Lugar[]): EjercicioPlanificado[] {
	return entradas.map(({ id, series }) => ({
		ejercicio_id: id,
		series,
		reps_objetivo: 10,
		rir_objetivo: 2,
		descanso_segundos: 90,
	}));
}

function catalogoDe(entradas: readonly Lugar[]): Ejercicio[] {
	return entradas.map(({ id, patron }) => ejercicioBase({ id, patron }));
}

function sesionDe(
	plan: readonly EjercicioPlanificado[],
	completadas: Readonly<Record<string, number>> = {},
	omitidos: number[] = [],
): SesionEnCurso {
	const ejecutados: EjercicioEjecutado[] = Object.entries(completadas).map(([ejercicio_id, n]) => ({
		ejercicio_id,
		series_planificadas: plan.find((p) => p.ejercicio_id === ejercicio_id)?.series ?? n,
		series_completadas: n,
		reps_planificadas: 10,
		reps_reales: Array.from({ length: n }, () => 10),
		rir_declarado: Array.from({ length: n }, () => null),
		zonas_dolor_reportadas: [],
	}));
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: 0,
		plan: [...plan],
		indice_ejercicio: 0,
		indice_serie: 0,
		ejecutados,
		cancelada_por_dolor: false,
		omitidos: [...omitidos],
	};
}

interface PasoVisto {
	ejercicio: string;
	serie: number;
	descanso: string;
	momento: string;
}

function recorrer(sesionInicial: SesionEnCurso): PasoVisto[] {
	let sesion = sesionInicial;
	const vistos: PasoVisto[] = [];
	const tope = sesion.plan.reduce((acc, p) => acc + p.series, 0);
	for (;;) {
		const paso = siguientePaso(sesion);
		if (paso.tipo === 'fin') return vistos;
		expect(vistos.length).toBeLessThan(tope);
		const entry = sesion.plan[paso.indice_ejercicio];
		vistos.push({
			ejercicio: entry.ejercicio_id,
			serie: paso.indice_serie,
			descanso: paso.descanso_antes,
			momento: paso.momento,
		});
		const ejecutados = sesion.ejecutados.map((e) =>
			e.ejercicio_id === entry.ejercicio_id
				? { ...e, series_completadas: paso.indice_serie + 1 }
				: e,
		);
		if (!ejecutados.some((e) => e.ejercicio_id === entry.ejercicio_id)) {
			ejecutados.push({
				ejercicio_id: entry.ejercicio_id,
				series_planificadas: entry.series,
				series_completadas: paso.indice_serie + 1,
				reps_planificadas: entry.reps_objetivo,
				reps_reales: [],
				rir_declarado: [],
				zonas_dolor_reportadas: [],
			});
		}
		sesion = { ...sesion, ejecutados };
	}
}

describe('formarBloques', () => {
	it('con hipertrofia empareja grupos distintos en el orden del plan', () => {
		const entradas = lugares(
			{ id: 'flexion', patron: 'PUSH_H', series: 3 },
			{ id: 'remo', patron: 'PULL_H', series: 3 },
			{ id: 'sentadilla', patron: 'SQUAT', series: 3 },
			{ id: 'pica', patron: 'PUSH_V', series: 3 },
			{ id: 'cadera', patron: 'HINGE', series: 3 },
			{ id: 'abdomen', patron: 'CORE', series: 3 },
		);
		const plan = planDe(entradas);
		expect(formarBloques(plan, 'hipertrofia', catalogoDe(entradas)).map((p) => p.bloque)).toEqual([
			0, 0, 1, 1, 2, 2,
		]);
		expect(plan.every((p) => p.bloque === undefined)).toBe(true);
	});

	it('con fuerza deja solo el ejercicio que repite grupo', () => {
		const entradas = lugares(
			{ id: 'sentadilla', patron: 'SQUAT', series: 3 },
			{ id: 'cadera', patron: 'HINGE', series: 3 },
			{ id: 'una-pierna', patron: 'UNILATERAL', series: 3 },
			{ id: 'abdomen', patron: 'CORE', series: 3 },
		);
		expect(formarBloques(planDe(entradas), 'fuerza', catalogoDe(entradas)).map((p) => p.bloque)).toEqual([
			0, 1, 2, 2,
		]);
	});

	it('con resistencia pone todo en un circuito', () => {
		const entradas = lugares(
			{ id: 'flexion', patron: 'PUSH_H', series: 3 },
			{ id: 'remo', patron: 'PULL_H', series: 3 },
			{ id: 'sentadilla', patron: 'SQUAT', series: 3 },
			{ id: 'abdomen', patron: 'CORE', series: 3 },
		);
		expect(
			formarBloques(planDe(entradas), 'resistencia', catalogoDe(entradas)).map((p) => p.bloque),
		).toEqual([0, 0, 0, 0]);
	});

	it('devuelve una lista vacía para un plan vacío', () => {
		expect(formarBloques([], 'fuerza', [])).toEqual([]);
	});
});

describe('descanso de transición del objetivo', () => {
	it('vale 30 segundos en los tres objetivos', () => {
		for (const objetivo of ['fuerza', 'hipertrofia', 'resistencia'] as const) {
			expect(parametrosDeObjetivo(objetivo).transicion_seg).toBe(30);
		}
	});
});

describe('siguientePaso', () => {
	it('alterna las vueltas de una pareja de 3 y 2 series', () => {
		const entradas = lugares(
			{ id: 'a', patron: 'PUSH_H', series: 3 },
			{ id: 'b', patron: 'PULL_H', series: 2 },
		);
		const plan = formarBloques(planDe(entradas), 'hipertrofia', catalogoDe(entradas));
		expect(recorrer(sesionDe(plan))).toEqual([
			{ ejercicio: 'a', serie: 0, descanso: 'ninguno', momento: 'primera' },
			{ ejercicio: 'b', serie: 0, descanso: 'transicion', momento: 'primera' },
			{ ejercicio: 'a', serie: 1, descanso: 'vuelta', momento: 'intermedia' },
			{ ejercicio: 'b', serie: 1, descanso: 'transicion', momento: 'ultima' },
			{ ejercicio: 'a', serie: 2, descanso: 'vuelta', momento: 'ultima' },
		]);
	});

	it('recorre el circuito de tres ejercicios vuelta a vuelta', () => {
		const entradas = lugares(
			{ id: 'a', patron: 'PUSH_H', series: 2 },
			{ id: 'b', patron: 'PULL_H', series: 2 },
			{ id: 'c', patron: 'SQUAT', series: 2 },
		);
		const plan = formarBloques(planDe(entradas), 'resistencia', catalogoDe(entradas));
		expect(recorrer(sesionDe(plan))).toEqual([
			{ ejercicio: 'a', serie: 0, descanso: 'ninguno', momento: 'primera' },
			{ ejercicio: 'b', serie: 0, descanso: 'transicion', momento: 'primera' },
			{ ejercicio: 'c', serie: 0, descanso: 'transicion', momento: 'primera' },
			{ ejercicio: 'a', serie: 1, descanso: 'vuelta', momento: 'ultima' },
			{ ejercicio: 'b', serie: 1, descanso: 'transicion', momento: 'ultima' },
			{ ejercicio: 'c', serie: 1, descanso: 'transicion', momento: 'ultima' },
		]);
	});

	it('el bloque siguiente con el mismo grupo empieza con el descanso del objetivo', () => {
		const entradas = lugares(
			{ id: 'a', patron: 'PUSH_H', series: 1 },
			{ id: 'a2', patron: 'PUSH_V', series: 1 },
			{ id: 'b', patron: 'PULL_H', series: 1 },
		);
		const plan = formarBloques(planDe(entradas), 'hipertrofia', catalogoDe(entradas));
		expect(plan.map((p) => p.bloque)).toEqual([0, 1, 1]);
		expect(recorrer(sesionDe(plan))).toEqual([
			{ ejercicio: 'a', serie: 0, descanso: 'ninguno', momento: 'primera' },
			{ ejercicio: 'a2', serie: 0, descanso: 'vuelta', momento: 'primera' },
			{ ejercicio: 'b', serie: 0, descanso: 'transicion', momento: 'primera' },
		]);
	});

	it('el bloque siguiente con otro grupo empieza con un descanso de transición', () => {
		const entradas = lugares(
			{ id: 'a', patron: 'PUSH_H', series: 1 },
			{ id: 'b', patron: 'PULL_H', series: 1 },
			{ id: 'c', patron: 'SQUAT', series: 1 },
			{ id: 'd', patron: 'CORE', series: 1 },
		);
		const plan = formarBloques(planDe(entradas), 'hipertrofia', catalogoDe(entradas));
		expect(plan.map((p) => p.bloque)).toEqual([0, 0, 1, 1]);
		expect(recorrer(sesionDe(plan))).toEqual([
			{ ejercicio: 'a', serie: 0, descanso: 'ninguno', momento: 'primera' },
			{ ejercicio: 'b', serie: 0, descanso: 'transicion', momento: 'primera' },
			{ ejercicio: 'c', serie: 0, descanso: 'transicion', momento: 'primera' },
			{ ejercicio: 'd', serie: 0, descanso: 'transicion', momento: 'primera' },
		]);
	});

	it('un lugar omitido deja al otro solo con descanso del objetivo', () => {
		const entradas = lugares(
			{ id: 'a', patron: 'PUSH_H', series: 3 },
			{ id: 'b', patron: 'PULL_H', series: 3 },
		);
		const plan = formarBloques(planDe(entradas), 'fuerza', catalogoDe(entradas));
		expect(recorrer(sesionDe(plan, {}, [0]))).toEqual([
			{ ejercicio: 'b', serie: 0, descanso: 'ninguno', momento: 'primera' },
			{ ejercicio: 'b', serie: 1, descanso: 'vuelta', momento: 'intermedia' },
			{ ejercicio: 'b', serie: 2, descanso: 'vuelta', momento: 'ultima' },
		]);
	});

	it('un plan sin bloque sigue haciendo todas las series de cada ejercicio', () => {
		const plan = planDe(lugares(
			{ id: 'a', patron: 'PUSH_H', series: 2 },
			{ id: 'b', patron: 'PULL_H', series: 2 },
		));
		expect(recorrer(sesionDe(plan))).toEqual([
			{ ejercicio: 'a', serie: 0, descanso: 'ninguno', momento: 'primera' },
			{ ejercicio: 'a', serie: 1, descanso: 'vuelta', momento: 'ultima' },
			{ ejercicio: 'b', serie: 0, descanso: 'vuelta', momento: 'primera' },
			{ ejercicio: 'b', serie: 1, descanso: 'vuelta', momento: 'ultima' },
		]);
	});

	it('termina cuando ya están hechas todas las series', () => {
		const entradas = lugares({ id: 'a', patron: 'PUSH_H', series: 2 });
		const plan = formarBloques(planDe(entradas), 'fuerza', catalogoDe(entradas));
		expect(siguientePaso(sesionDe(plan, { a: 2 }))).toEqual({ tipo: 'fin' });
	});

	it('lee lo hecho y no un contador propio', () => {
		const entradas = lugares(
			{ id: 'a', patron: 'PUSH_H', series: 3 },
			{ id: 'b', patron: 'PULL_H', series: 3 },
		);
		const plan = formarBloques(planDe(entradas), 'fuerza', catalogoDe(entradas));
		const imagen = JSON.stringify(sesionDe(plan, { a: 2, b: 1 }));
		const sesion = sesionDe(plan, { a: 2, b: 1 });
		expect(siguientePaso(sesion)).toEqual({
			tipo: 'serie',
			indice_ejercicio: 1,
			indice_serie: 1,
			descanso_antes: 'transicion',
			momento: 'intermedia',
		});
		expect(JSON.stringify(sesion)).toBe(imagen);
	});
});

describe('propiedad del orden de la sesión', () => {
	it('cada serie del plan se registra una sola vez y en su ejercicio, y la sesión llega al fin', () => {
		const patrones = ['PUSH_H', 'PULL_H', 'SQUAT', 'HINGE', 'CORE'] as const;
		const lugaresArb = fc.array(
			fc.record({
				patron: fc.constantFrom(...patrones),
				series: fc.integer({ min: 1, max: 4 }),
			}),
			{ minLength: 1, maxLength: 6 },
		);
		const decisionesArb = fc.array(fc.integer({ min: 0, max: 2 }), {
			minLength: 0,
			maxLength: 40,
		});

		fc.assert(
			fc.property(lugaresArb, decisionesArb, fc.constantFrom('fuerza', 'hipertrofia', 'resistencia'), (
				lugares, decisiones, objetivo,
			) => {
				const entradas: Lugar[] = lugares.map((lugar, i) => ({
					id: `ej-${i}`, patron: lugar.patron, series: lugar.series,
				}));
				const catalogo = catalogoDe(entradas);
				const plan = formarBloques(planDe(entradas), objetivo, catalogo);
				const sesionInicial = sesionDe(plan);

				let sesion = sesionInicial;
				let decision = 0;
				const yaDesviado = new Set<number>();
				const tope = lugares.length * 5 + 10;
				for (let paso = 0; paso < tope; paso++) {
					if (siguientePaso(sesion).tipo === 'fin') break;
					const indice = (siguientePaso(sesion) as { indice_ejercicio: number }).indice_ejercicio;
					const id = sesion.plan[indice].ejercicio_id;
					const empezado = sesion.ejecutados.some(
						(e) => e.ejercicio_id === id && e.series_completadas > 0,
					);
					const elegida = decisiones[decision % decisiones.length] ?? 0;
					decision += 1;
					if (elegida === 1 && !empezado && !yaDesviado.has(indice)) {
						yaDesviado.add(indice);
						sesion = omitirEjercicio(sesion, 0);
					} else if (elegida === 2 && !empezado && !yaDesviado.has(indice)) {
						yaDesviado.add(indice);
						const conDolor = registrarZonasDolor(sesion, ['hombros']);
						const sustituto = {
							...ejercicioBase({ id: `sust-${indice}`, patron: 'PUSH_H' }),
							regla: 'R-DOL-03' as const,
						};
						sesion = aplicarSustitucion(conDolor, sustituto, [], objetivo, 0);
					} else {
						sesion = aplicarSerieCompletada(sesion, 10, null, 0);
					}
				}

				expect(siguientePaso(sesion).tipo).toBe('fin');
				const omitidos = sesion.omitidos ?? [];
				sesion.plan.forEach((slot, indice) => {
					const completadas = sesion.ejecutados.find(
						(e) => e.ejercicio_id === slot.ejercicio_id,
					)?.series_completadas ?? 0;
					expect(completadas).toBe(omitidos.includes(indice) ? 0 : slot.series);
				});
			}),
			{ numRuns: 100 },
		);
	});
});
