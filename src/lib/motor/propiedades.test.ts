// Propiedades del motor con fast-check: entradas al azar que comprueban lo
// que el motor promete para cualquier entrada válida. No cambia el motor:
// si una propiedad falla con el código actual, el defecto está en el motor
// y se para. Los generadores compartidos con garantias.test.ts viven en
// generadores-de-prueba.ts.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fc from 'fast-check';
import { generarSesion, recortarAPresupuesto, duracionEstimada } from './generador';
import { formarBloques, siguientePaso } from './bloques';
import { calcularRacha, calcularMejorRacha } from './racha';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { cadenaDe, idVarianteActualDe } from './variante-actual';
import { grupoDePatron } from './evaluacion';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import type {
	EjercicioEjecutado,
	EjercicioPlanificado,
	Objetivo,
	SesionCompletada,
	SesionEnCurso,
} from './schema';
import { OBJETIVOS } from './schema';
import {
	catalogo,
	porId,
	idsCatalogo,
	SEMILLA,
	CORRIDAS_GENERADOR,
	CORRIDAS_BARATAS,
	segPorRep,
	calentamientoSeg,
	arbEntradaGenerador,
	arbItems,
	arbPresupuesto,
	arbMinSeries,
} from './generadores-de-prueba';

// Mediodía local N días después de un lunes de referencia: el motor fija
// las semanas en hora local, así que las fechas de prueba se arman igual.
function fechaLocal(desfase: number, hora: number): number {
	return new Date(2026, 0, 5 + desfase, hora, 0, 0).getTime();
}

interface CasoRacha {
	ahora: number;
	dias: number;
	sesiones: SesionCompletada[];
	agregada: SesionCompletada;
}

const arbCasoRacha: fc.Arbitrary<CasoRacha> = fc
	.record({
		ahoraEn: fc.integer({ min: 60, max: 300 }),
		dias: fc.integer({ min: 1, max: 5 }),
		marcas: fc.array(
			fc.record({
				desfase: fc.integer({ min: 0, max: 313 }),
				hora: fc.constantFrom(9, 12, 18),
				cancelada: fc.boolean(),
			}),
			{ maxLength: 20 },
		),
		extra: fc.record({
			desfase: fc.integer({ min: 0, max: 300 }),
			hora: fc.constantFrom(9, 12),
			cancelada: fc.boolean(),
		}),
	})
	.map(({ ahoraEn, dias, marcas, extra }): CasoRacha => ({
		ahora: fechaLocal(ahoraEn, 12),
		dias,
		sesiones: marcas.map((marca, i) =>
			sesionBase({
				id: `racha-${i}`,
				fecha: fechaLocal(Math.min(marca.desfase, ahoraEn + 13), marca.hora),
				cancelada_por_dolor: marca.cancelada,
			}),
		),
		// La agregada nunca pasa de ahora: la propiedad pide fecha
		// anterior o igual.
		agregada: sesionBase({
			id: 'racha-agregada',
			fecha: fechaLocal(Math.min(extra.desfase, ahoraEn), extra.hora),
			cancelada_por_dolor: extra.cancelada,
		}),
	}));

describe('propiedades del motor con fast-check', () => {
	beforeAll(() => {
		establecerCatalogo(catalogo);
	});

	afterAll(() => {
		establecerCatalogo([]);
	});

	describe('determinismo de generarSesion', () => {
		it('con las mismas entradas devuelve resultados iguales', () => {
			fc.assert(
				fc.property(arbEntradaGenerador, ({ tipo, perfil, estados, sesiones }) => {
					const primero = generarSesion(tipo, perfil, catalogo, estados, sesiones);
					const segundo = generarSesion(tipo, perfil, catalogo, estados, sesiones);
					expect(segundo).toEqual(primero);
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_GENERADOR },
			);
		});

		it('no modifica las entradas que recibe', () => {
			fc.assert(
				fc.property(arbEntradaGenerador, ({ tipo, perfil, estados, sesiones }) => {
					const imagen = JSON.stringify({ perfil, estados, sesiones, catalogo });
					generarSesion(tipo, perfil, catalogo, estados, sesiones);
					expect(JSON.stringify({ perfil, estados, sesiones, catalogo })).toBe(imagen);
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_GENERADOR },
			);
		});
	});

	describe('recorte a presupuesto', () => {
		it('solo devuelve ítems que estaban en la entrada', () => {
			fc.assert(
				fc.property(arbItems, arbPresupuesto, arbMinSeries, (items, presupuesto, minSeries) => {
					const recortado = recortarAPresupuesto(
						items,
						presupuesto,
						segPorRep,
						calentamientoSeg,
						minSeries,
					);
					const idsEntrada = new Set(items.map((i) => i.entry.ejercicio_id));
					for (const item of recortado) {
						expect(idsEntrada.has(item.entry.ejercicio_id)).toBe(true);
					}
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_BARATAS },
			);
		});

		it('nunca deja un ítem con más series que las de entrada', () => {
			fc.assert(
				fc.property(arbItems, arbPresupuesto, arbMinSeries, (items, presupuesto, minSeries) => {
					const recortado = recortarAPresupuesto(
						items,
						presupuesto,
						segPorRep,
						calentamientoSeg,
						minSeries,
					);
					const seriesEntrada = new Map(items.map((i) => [i.entry.ejercicio_id, i.entry.series]));
					for (const item of recortado) {
						expect(item.entry.series).toBeLessThanOrEqual(
							seriesEntrada.get(item.entry.ejercicio_id)!,
						);
					}
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_BARATAS },
			);
		});

		it('conserva todos los ítems de prioridad alta', () => {
			fc.assert(
				fc.property(arbItems, arbPresupuesto, arbMinSeries, (items, presupuesto, minSeries) => {
					const recortado = recortarAPresupuesto(
						items,
						presupuesto,
						segPorRep,
						calentamientoSeg,
						minSeries,
					);
					const idsSalida = new Set(recortado.map((i) => i.entry.ejercicio_id));
					for (const item of items) {
						if (item.prioridad === 'alta') {
							expect(idsSalida.has(item.entry.ejercicio_id)).toBe(true);
						}
					}
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_BARATAS },
			);
		});

		it('respeta el piso entre las series de entrada y el mínimo', () => {
			fc.assert(
				fc.property(arbItems, arbPresupuesto, arbMinSeries, (items, presupuesto, minSeries) => {
					const recortado = recortarAPresupuesto(
						items,
						presupuesto,
						segPorRep,
						calentamientoSeg,
						minSeries,
					);
					const seriesEntrada = new Map(items.map((i) => [i.entry.ejercicio_id, i.entry.series]));
					for (const item of recortado) {
						const inicial = seriesEntrada.get(item.entry.ejercicio_id)!;
						expect(item.entry.series).toBeGreaterThanOrEqual(Math.min(inicial, minSeries));
					}
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_BARATAS },
			);
		});

		it('no supera la duración estimada de la entrada', () => {
			fc.assert(
				fc.property(arbItems, arbPresupuesto, arbMinSeries, (items, presupuesto, minSeries) => {
					const recortado = recortarAPresupuesto(
						items,
						presupuesto,
						segPorRep,
						calentamientoSeg,
						minSeries,
					);
					expect(duracionEstimada(recortado, segPorRep, calentamientoSeg)).toBeLessThanOrEqual(
						duracionEstimada(items, segPorRep, calentamientoSeg),
					);
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_BARATAS },
			);
		});

		it('aplicado dos veces no cambia el resultado', () => {
			fc.assert(
				fc.property(arbItems, arbPresupuesto, arbMinSeries, (items, presupuesto, minSeries) => {
					const unaVez = recortarAPresupuesto(
						items,
						presupuesto,
						segPorRep,
						calentamientoSeg,
						minSeries,
					);
					const dosVeces = recortarAPresupuesto(
						unaVez,
						presupuesto,
						segPorRep,
						calentamientoSeg,
						minSeries,
					);
					expect(dosVeces).toEqual(unaVez);
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_BARATAS },
			);
		});
	});

	describe('restricciones del perfil en el plan', () => {
		it('nunca pide un equipo que el perfil no tiene', () => {
			fc.assert(
				fc.property(arbEntradaGenerador, ({ tipo, perfil, estados, sesiones }) => {
					const resultado = generarSesion(tipo, perfil, catalogo, estados, sesiones);
					for (const item of resultado.plan) {
						const ejercicio = porId.get(item.ejercicio_id)!;
						if (ejercicio.requiere_anclaje) {
							expect(perfil.tiene_anclaje).toBe(true);
						}
					}
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_GENERADOR },
			);
		});

		it('nunca carga una zona con dolor declarado', () => {
			fc.assert(
				fc.property(arbEntradaGenerador, ({ tipo, perfil, estados, sesiones }) => {
					const resultado = generarSesion(tipo, perfil, catalogo, estados, sesiones);
					for (const item of resultado.plan) {
						const ejercicio = porId.get(item.ejercicio_id)!;
						for (const zona of perfil.zonas_dolor_preexistente) {
							expect(ejercicio.zonas_involucradas).not.toContain(zona);
						}
					}
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_GENERADOR },
			);
		});

		it('nunca repite un ejercicio dentro de la sesión', () => {
			fc.assert(
				fc.property(arbEntradaGenerador, ({ tipo, perfil, estados, sesiones }) => {
					const resultado = generarSesion(tipo, perfil, catalogo, estados, sesiones);
					const ids = resultado.plan.map((p) => p.ejercicio_id);
					expect(new Set(ids).size).toBe(ids.length);
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_GENERADOR },
			);
		});

		it('ningún lugar pide una variante más exigente que la actual de su cadena', () => {
			fc.assert(
				fc.property(arbEntradaGenerador, ({ tipo, perfil, estados, sesiones }) => {
					const { plan } = generarSesion(tipo, perfil, catalogo, estados, sesiones);
					for (const item of plan) {
						const ejercicio = porId.get(item.ejercicio_id)!;
						const cadena = cadenaDe(ejercicio, catalogo);
						const indiceActual = cadena.findIndex(
							(e) => e.id === idVarianteActualDe(ejercicio, perfil, catalogo),
						);
						const indiceElegido = cadena.findIndex((e) => e.id === ejercicio.id);
						expect(indiceElegido).toBeLessThanOrEqual(indiceActual);
					}
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_GENERADOR },
			);
		});
	});

	describe('rachas', () => {
		it('la racha actual queda entre cero y la mejor racha', () => {
			fc.assert(
				fc.property(arbCasoRacha, ({ ahora, dias, sesiones }) => {
					const racha = calcularRacha(sesiones, dias, ahora);
					const mejor = calcularMejorRacha(sesiones, dias, ahora);
					expect(racha).toBeGreaterThanOrEqual(0);
					expect(mejor).toBeGreaterThanOrEqual(racha);
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_BARATAS },
			);
		});

		it('agregar una sesión pasada no baja ninguna racha', () => {
			fc.assert(
				fc.property(arbCasoRacha, ({ ahora, dias, sesiones, agregada }) => {
					const rachaAntes = calcularRacha(sesiones, dias, ahora);
					const mejorAntes = calcularMejorRacha(sesiones, dias, ahora);
					const despues = [...sesiones, agregada];
					expect(calcularRacha(despues, dias, ahora)).toBeGreaterThanOrEqual(rachaAntes);
					expect(calcularMejorRacha(despues, dias, ahora)).toBeGreaterThanOrEqual(mejorAntes);
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_BARATAS },
			);
		});
	});
});

const arbPlanParaBloques: fc.Arbitrary<EjercicioPlanificado[]> = fc
	.array(
		fc.record({
			id: fc.constantFrom(...idsCatalogo),
			series: fc.integer({ min: 1, max: 4 }),
		}),
		{ minLength: 1, maxLength: 6 },
	)
	.map((entradas) => {
		const vistos = new Set<string>();
		const plan: EjercicioPlanificado[] = [];
		for (const { id, series } of entradas) {
			if (vistos.has(id)) continue;
			vistos.add(id);
			plan.push({
				ejercicio_id: id,
				series,
				reps_objetivo: 10,
				rir_objetivo: 2,
				descanso_segundos: 60,
			});
		}
		return plan;
	});

function sesionVacia(plan: readonly EjercicioPlanificado[], omitidos: number[] = []): SesionEnCurso {
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: 0,
		plan: [...plan],
		indice_ejercicio: 0,
		indice_serie: 0,
		ejecutados: [],
		cancelada_por_dolor: false,
		omitidos: [...omitidos],
	};
}

function completar(sesion: SesionEnCurso, indice: number, serie: number): SesionEnCurso {
	const slot = sesion.plan[indice];
	const encontrada = sesion.ejecutados.find((e) => e.ejercicio_id === slot.ejercicio_id);
	const actualizada: EjercicioEjecutado = {
		ejercicio_id: slot.ejercicio_id,
		series_planificadas: slot.series,
		series_completadas: serie + 1,
		reps_planificadas: slot.reps_objetivo,
		reps_reales: [],
		rir_declarado: [],
		zonas_dolor_reportadas: [],
	};
	return {
		...sesion,
		ejecutados:
			encontrada === undefined
				? [...sesion.ejecutados, actualizada]
				: sesion.ejecutados.map((e) => (e.ejercicio_id === slot.ejercicio_id ? actualizada : e)),
	};
}

function recorrido(sesionInicial: SesionEnCurso) {
	let sesion = sesionInicial;
	const pasos: { indice: number; serie: number }[] = [];
	const tope = sesion.plan.reduce((acc, p) => acc + p.series, 0);
	while (pasos.length < tope) {
		const paso = siguientePaso(sesion);
		if (paso.tipo === 'fin') break;
		pasos.push({ indice: paso.indice_ejercicio, serie: paso.indice_serie });
		sesion = completar(sesion, paso.indice_ejercicio, paso.indice_serie);
	}
	return pasos;
}

describe('sesión por bloques', () => {
	it('hace exactamente todas las series del plan, una vez cada una y en orden', () => {
		fc.assert(
			fc.property(arbPlanParaBloques, fc.constantFrom(...OBJETIVOS), (planBase, objetivo) => {
				const plan = formarBloques(planBase, objetivo, catalogo);
				const pasos = recorrido(sesionVacia(plan));
				const hechos = pasos.map((p) => `${p.indice}:${p.serie}`);
				const esperados = plan.flatMap((p, i) =>
					Array.from({ length: p.series }, (_, s) => `${i}:${s}`),
				);
				expect(hechos.length).toBe(esperados.length);
				expect(new Set(hechos).size).toBe(hechos.length);
				expect([...hechos].sort()).toEqual([...esperados].sort());
				plan.forEach((p, i) => {
					expect(pasos.filter((paso) => paso.indice === i).map((paso) => paso.serie)).toEqual(
						Array.from({ length: p.series }, (_, s) => s),
					);
				});
			}),
			{ seed: SEMILLA, numRuns: CORRIDAS_BARATAS },
		);
	});

	it('nunca empareja dos ejercicios del mismo grupo con fuerza o hipertrofia', () => {
		fc.assert(
			fc.property(
				arbPlanParaBloques,
				fc.constantFrom<Objetivo>('fuerza', 'hipertrofia'),
				(planBase, objetivo) => {
					const plan = formarBloques(planBase, objetivo, catalogo);
					const porBloque = new Map<number, string[]>();
					for (const entry of plan) {
						const bloque = entry.bloque ?? 0;
						porBloque.set(bloque, [...(porBloque.get(bloque) ?? []), entry.ejercicio_id]);
					}
					for (const ids of porBloque.values()) {
						const grupos = ids.map((id) => grupoDePatron(porId.get(id)!.patron));
						expect(new Set(grupos).size).toBe(grupos.length);
					}
				},
			),
			{ seed: SEMILLA, numRuns: CORRIDAS_BARATAS },
		);
	});

	it('nunca pasa de dos ejercicios por bloque salvo en resistencia', () => {
		fc.assert(
			fc.property(arbPlanParaBloques, fc.constantFrom(...OBJETIVOS), (planBase, objetivo) => {
				const plan = formarBloques(planBase, objetivo, catalogo);
				const porBloque = new Map<number, number>();
				for (const entry of plan) {
					const bloque = entry.bloque ?? 0;
					porBloque.set(bloque, (porBloque.get(bloque) ?? 0) + 1);
				}
				for (const cantidad of porBloque.values()) {
					expect(cantidad).toBeLessThanOrEqual(objetivo === 'resistencia' ? plan.length : 2);
				}
			}),
			{ seed: SEMILLA, numRuns: CORRIDAS_BARATAS },
		);
	});

	it('un lugar omitido nunca vuelve a ofrecerse', () => {
		fc.assert(
			fc.property(arbPlanParaBloques, fc.constantFrom(...OBJETIVOS), (planBase, objetivo) => {
				const plan = formarBloques(planBase, objetivo, catalogo);
				const pasos = recorrido(sesionVacia(plan, [0]));
				expect(pasos.some((paso) => paso.indice === 0)).toBe(false);
			}),
			{ seed: SEMILLA, numRuns: CORRIDAS_BARATAS },
		);
	});
});
