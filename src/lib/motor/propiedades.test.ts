// Propiedades del motor con fast-check: entradas al azar que comprueban lo
// que el motor promete para cualquier entrada válida. No cambia el motor:
// si una propiedad falla con el código actual, el defecto está en el motor
// y se para. El catálogo es el real, cargado igual que en
// matriz-perfiles.test.ts; lo generado (perfiles, estados, sesiones,
// ítems) respeta los esquemas del motor. Semilla y corridas fijas para que
// la suite sea determinista.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fc from 'fast-check';
import { generarSesion, recortarAPresupuesto, duracionEstimada } from './generador';
import type { ItemPlanConPrioridad } from './generador';
import { calcularRacha, calcularMejorRacha } from './racha';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { CatalogoSchema } from '$lib/catalogo/schema';
import { rules } from './reglas';
import { construirPerfil } from '$lib/onboarding/finalizar';
import { estadoOnboardingCompleto } from '../../../tests/fixtures/onboarding-base';
import { estadoBase } from '../../../tests/fixtures/estado-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import { grupoVaciadoPorDolor } from './evaluacion';
import type { GrupoEvaluable } from './evaluacion';
import type {
	EstadoEjercicio,
	EjercicioEjecutado,
	Objetivo,
	Perfil,
	SesionCompletada,
	Zona,
} from './schema';
import { OBJETIVOS, TIPOS_SESION, ZONAS } from './schema';
import { AHORA, diasAntes } from '../../../tests/fixtures/ahora';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };

const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;
const porId = new Map(catalogo.map((e) => [e.id, e]));
const idsCatalogo = catalogo.map((e) => e.id);

// Una sola semilla para toda la suite: cada corrida se puede repetir.
const SEMILLA = 918273;
// El generador recorre el catálogo real en cada corrida: 100 alcanzan.
// El recorte y la racha son baratos: 200 por propiedad.
const CORRIDAS_GENERADOR = 100;
const CORRIDAS_BARATAS = 200;

const segPorRep = rules.presupuesto['RULE-PRESUPUESTO-SEG-POR-REPETICION'];
const calentamientoSeg = rules.presupuesto['RULE-PRESUPUESTO-CALENTAMIENTO-SEG'];

interface BaseAlta {
	dias: number;
	minutos: number;
	anclaje: boolean;
	zonas: Zona[];
	objetivo: Objetivo;
}

const arbBaseAlta: fc.Arbitrary<BaseAlta> = fc.record({
	dias: fc.integer({ min: 2, max: 5 }),
	minutos: fc.constantFrom(20, 30, 45),
	anclaje: fc.boolean(),
	zonas: fc.uniqueArray(fc.constantFrom(...ZONAS), { maxLength: 3 }),
	objetivo: fc.constantFrom(...OBJETIVOS),
});

// Reps de un grupo: nulas solo si el dolor vacía el grupo y el alta saltea
// la prueba; si no, el alta exige un número (ver finalizar.ts).
function arbRepsGrupo(
	grupo: GrupoEvaluable,
	zonas: Zona[],
	max: number,
): fc.Arbitrary<number | null> {
	if (grupoVaciadoPorDolor(grupo, zonas, catalogo)) {
		return fc.oneof(fc.constant(null), fc.integer({ min: 0, max }));
	}
	return fc.integer({ min: 0, max }).map((n): number | null => n);
}

// Sin anclaje no hay prueba de tracción: la respuesta nula vale siempre.
function arbRepsTraccion(anclaje: boolean, zonas: Zona[]): fc.Arbitrary<number | null> {
	if (!anclaje || grupoVaciadoPorDolor('PULL', zonas, catalogo)) {
		return fc.oneof(fc.constant(null), fc.integer({ min: 0, max: 12 }));
	}
	return fc.integer({ min: 0, max: 12 }).map((n): number | null => n);
}

// Perfil armado por la vía real del alta, como en matriz-perfiles.test.ts:
// respuestas del registro que pasan por construirPerfil.
const arbPerfil: fc.Arbitrary<Perfil> = arbBaseAlta.chain((base) =>
	fc
		.record({
			push: arbRepsGrupo('PUSH', base.zonas, 25),
			pull: arbRepsTraccion(base.anclaje, base.zonas),
			legs: arbRepsGrupo('LEGS', base.zonas, 50),
			core: arbRepsGrupo('CORE', base.zonas, 90),
		})
		.map(({ push, pull, legs, core }): Perfil => {
			const construido = construirPerfil(
				estadoOnboardingCompleto({
					dias_semana: base.dias,
					duracion_sesion_min: base.minutos,
					tiene_anclaje: base.anclaje,
					zonas_dolor_preexistente: base.zonas,
					objetivo: base.objetivo,
					reps_push: push,
					reps_pull: pull,
					reps_legs: legs,
					segundos_core: core,
				}),
				AHORA,
			);
			return { ...construido.perfil, id: 1 };
		}),
);

const arbEstado: fc.Arbitrary<EstadoEjercicio> = fc
	.record({
		ejercicio_id: fc.constantFrom(...idsCatalogo),
		series_objetivo: fc.integer({ min: 2, max: 5 }),
		reps_objetivo: fc.integer({ min: 1, max: 30 }),
		bloqueado: fc.boolean(),
		ultimo_uso: fc.oneof(fc.constant(null), fc.integer({ min: diasAntes(90), max: AHORA })),
		reintro: fc.constantFrom(null, 0, 1, 2, 3),
	})
	.map((e) =>
		estadoBase({
			ejercicio_id: e.ejercicio_id,
			series_objetivo: e.series_objetivo,
			reps_objetivo: e.reps_objetivo,
			bloqueado: e.bloqueado,
			fecha_ultimo_uso: e.ultimo_uso,
			reintroduccion_sesiones_restantes: e.reintro,
		}),
	);

// Sin ejercicios duplicados, como en la tabla real (una fila por
// ejercicio): el mapa interno del generador se queda con la última.
function sinEjerciciosDuplicados(estados: EstadoEjercicio[]): EstadoEjercicio[] {
	const vistos = new Set<string>();
	return estados.filter((estado) => {
		if (vistos.has(estado.ejercicio_id)) return false;
		vistos.add(estado.ejercicio_id);
		return true;
	});
}

const arbEstados: fc.Arbitrary<EstadoEjercicio[]> = fc
	.array(arbEstado, { maxLength: 8 })
	.map(sinEjerciciosDuplicados);

const arbEjecutado: fc.Arbitrary<EjercicioEjecutado> = fc.record({
	ejercicio_id: fc.constantFrom(...idsCatalogo),
	series_planificadas: fc.integer({ min: 1, max: 5 }),
	series_completadas: fc.integer({ min: 0, max: 5 }),
	reps_planificadas: fc.integer({ min: 1, max: 30 }),
	reps_reales: fc.array(fc.integer({ min: 0, max: 30 }), { maxLength: 5 }),
	rir_declarado: fc.array(fc.oneof(fc.constant(null), fc.integer({ min: 0, max: 4 })), {
		maxLength: 5,
	}),
	zonas_dolor_reportadas: fc.uniqueArray(fc.constantFrom(...ZONAS), { maxLength: 2 }),
});

const arbSesiones: fc.Arbitrary<SesionCompletada[]> = fc
	.array(
		fc.record({
			fecha: fc.integer({ min: diasAntes(90), max: AHORA }),
			tipo: fc.constantFrom(...TIPOS_SESION),
			ejercicios: fc.array(arbEjecutado, { maxLength: 4 }),
			duracion_minutos: fc.integer({ min: 5, max: 60 }),
			cancelada_por_dolor: fc.boolean(),
		}),
		{ maxLength: 8 },
	)
	.map((sesiones) => sesiones.map((sesion, i) => sesionBase({ ...sesion, id: `reciente-${i}` })));

const arbEntradaGenerador = fc.record({
	tipo: fc.constantFrom(...TIPOS_SESION),
	perfil: arbPerfil,
	estados: arbEstados,
	sesiones: arbSesiones,
});

const arbItems: fc.Arbitrary<ItemPlanConPrioridad[]> = fc
	.array(
		fc.record({
			series: fc.integer({ min: 1, max: 5 }),
			reps_objetivo: fc.integer({ min: 1, max: 30 }),
			rir_objetivo: fc.integer({ min: 0, max: 4 }),
			descanso_segundos: fc.constantFrom(45, 60, 90, 180),
			prioridad: fc.constantFrom('alta', 'media', 'baja'),
		}),
		{ maxLength: 6 },
	)
	.map((items) =>
		items.map(
			(item, i): ItemPlanConPrioridad => ({
				entry: {
					ejercicio_id: `item-${i}`,
					series: item.series,
					reps_objetivo: item.reps_objetivo,
					rir_objetivo: item.rir_objetivo,
					descanso_segundos: item.descanso_segundos,
				},
				prioridad: item.prioridad,
			}),
		),
	);

const arbPresupuesto = fc.integer({ min: 0, max: 3600 });
const arbMinSeries = fc.integer({ min: 1, max: 4 });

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
