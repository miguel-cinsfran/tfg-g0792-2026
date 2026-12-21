// Garantías del motor enunciadas como propiedades: seguridad, totalidad,
// terminación, tiempo y progresión acotada. Usa el catálogo real y los
// generadores compartidos con propiedades.test.ts. Si una garantía falla
// con el motor arreglado, el defecto está en el motor y se para.

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fc from 'fast-check';
import { generarSesion, recortarAPresupuesto, duracionEstimada } from './generador';
import { evaluarSugerenciasDeCierre } from './progresion-sugerida';
import { buscarSustituto } from './dolor';
import { ordenarParaSeleccion } from './seleccion';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { parametrosDeObjetivo, rules, templates } from './reglas';
import { grupoDePatron, nivelNumerico } from './evaluacion';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import { AHORA, diasAntes } from '../../../tests/fixtures/ahora';
import type {
	Ejercicio,
	EjercicioEjecutado,
	EjercicioPlanificado,
	EstadoEjercicio,
	Objetivo,
	Perfil,
	SesionCompletada,
	Zona,
} from './schema';
import { OBJETIVOS, TIPOS_SESION, ZONAS } from './schema';
import {
	catalogo,
	porId,
	idsCatalogo,
	SEMILLA,
	CORRIDAS_GENERADOR,
	CORRIDAS_BARATAS,
	segPorRep,
	calentamientoSeg,
	arbPerfil,
	arbEstados,
	arbSesiones,
	arbEntradaGenerador,
	arbItems,
	arbMinSeries,
} from './generadores-de-prueba';

const arbZonas = fc.uniqueArray(fc.constantFrom(...ZONAS), { minLength: 1, maxLength: 4 });
const arbPlanIds = fc.uniqueArray(fc.constantFrom(...idsCatalogo), { maxLength: 3 });
const CORRIDAS_TIEMPO = 10;
const DIA_MS = 86_400_000;

function planDeIds(ids: string[]): EjercicioPlanificado[] {
	return ids.map((ejercicio_id) => ({
		ejercicio_id,
		series: 3,
		reps_objetivo: 10,
		rir_objetivo: 2,
		descanso_segundos: 90,
	}));
}

function progresionesDesde(ejercicio: Ejercicio): Set<string> {
	const progresiones = new Set<string>();
	let actual: Ejercicio | undefined = ejercicio;
	while (actual !== undefined) {
		const id = actual.progresion_id;
		if (id === null || progresiones.has(id)) break;
		progresiones.add(id);
		actual = porId.get(id);
	}
	return progresiones;
}

function expectSustitutoSeguro(
	sustituto: Ejercicio,
	ejercicio: Ejercicio,
	zonas: Zona[],
	perfil: Perfil,
	estados: EstadoEjercicio[],
	planIds: Set<string>,
): void {
	const prohibidas = new Set([...zonas, ...perfil.zonas_dolor_preexistente]);
	expect(sustituto.patron).toBe(ejercicio.patron);
	expect(sustituto.id).not.toBe(ejercicio.id);
	expect(estados.some((s) => s.ejercicio_id === sustituto.id && s.bloqueado)).toBe(false);
	expect(planIds.has(sustituto.id)).toBe(false);
	expect(!sustituto.requiere_anclaje || perfil.tiene_anclaje).toBe(true);
	expect(sustituto.zonas_involucradas.every((z) => !prohibidas.has(z))).toBe(true);
	expect(nivelNumerico(sustituto.nivel_requerido)).toBeLessThanOrEqual(
		nivelNumerico(ejercicio.nivel_requerido),
	);
	expect(nivelNumerico(sustituto.nivel_requerido)).toBeLessThanOrEqual(
		nivelNumerico(perfil.evaluacion_por_patron[grupoDePatron(ejercicio.patron)]),
	);
	expect(progresionesDesde(ejercicio).has(sustituto.id)).toBe(false);
}

interface CasoSugerencias {
	historial: SesionCompletada[];
	sesionActual: SesionCompletada;
	objetivo: Objetivo;
}

const reglaChequeo = rules.progresion['RULE-PROG-SESIONES-CONSEC'];

// Dos chequeos previos y el actual, todos con rir capturado, orientados a
// subir o a bajar según la zona de la entrada. Así las sugerencias no
// salen vacías y la propiedad comprueba algo.
const arbCasoSugerencias: fc.Arbitrary<CasoSugerencias> = fc
	.record({
		ids: fc.uniqueArray(fc.constantFrom(...idsCatalogo), { minLength: 1, maxLength: 3 }),
		objetivo: fc.constantFrom(...OBJETIVOS),
		dentroDelRango: fc.array(fc.integer({ min: 0, max: 15 }), { minLength: 1, maxLength: 3 }),
		sube: fc.array(fc.boolean(), { minLength: 1, maxLength: 3 }),
	})
	.map(({ ids, objetivo, dentroDelRango, sube }): CasoSugerencias => {
		const params = parametrosDeObjetivo(objetivo);
		const ejercicios: EjercicioEjecutado[] = ids.map((ejercicio_id, i) => {
			const ejercicio = porId.get(ejercicio_id)!;
			const porTiempo = ejercicio.medido_en === 'segundos';
			const piso = porTiempo ? params.seg_min : params.reps_min;
			const tope = porTiempo ? params.seg_max : params.reps_max;
			const planificado = piso + ((dentroDelRango[i] ?? 0) % (tope - piso + 1));
			const haciaArriba = sube[i] ?? true;
			return {
				ejercicio_id,
				series_planificadas: 1,
				series_completadas: 1,
				reps_planificadas: planificado,
				reps_reales: [haciaArriba ? planificado : Math.max(0, planificado - 1)],
				rir_declarado: [4],
				zonas_dolor_reportadas: [],
			};
		});
		const historial = [
			sesionBase({ id: 'chequeo-1', fecha: diasAntes(60), ejercicios }),
			sesionBase({ id: 'chequeo-2', fecha: diasAntes(30), ejercicios }),
		];
		const sesionActual = sesionBase({
			id: 'chequeo-actual',
			fecha: AHORA + 14 * DIA_MS,
			ejercicios,
		});
		return { historial, sesionActual, objetivo };
	});

describe('garantias del motor', () => {
	beforeAll(() => {
		establecerCatalogo(catalogo);
	});

	afterAll(() => {
		establecerCatalogo([]);
	});

	describe('Seguridad', () => {
		it('ningun ejercicio del plan carga una zona declarada, esta bloqueado o pide equipo ausente', () => {
			fc.assert(
				fc.property(arbEntradaGenerador, ({ tipo, perfil, estados, sesiones }) => {
					const { plan } = generarSesion(tipo, perfil, catalogo, estados, sesiones);
					for (const item of plan) {
						const ejercicio = porId.get(item.ejercicio_id)!;
						expect(
							ejercicio.zonas_involucradas.every(
								(z) => !perfil.zonas_dolor_preexistente.includes(z),
							),
						).toBe(true);
						expect(
							estados.some((s) => s.ejercicio_id === ejercicio.id && s.bloqueado),
						).toBe(false);
						if (ejercicio.requiere_anclaje) expect(perfil.tiene_anclaje).toBe(true);
					}
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_GENERADOR },
			);
		});

		it('el sustituto es null o cumple el predicado de seguridad', () => {
			let huboSustituto = false;
			fc.assert(
				fc.property(
					fc.constantFrom(...catalogo),
					arbZonas,
					arbPerfil,
					arbEstados,
					arbPlanIds,
					(ejercicio, zonas, perfil, estados, ids) => {
						const sustituto = buscarSustituto(
							ejercicio,
							zonas,
							catalogo,
							estados,
							perfil,
							planDeIds(ids),
						);
						if (sustituto === null) return;
						huboSustituto = true;
						expectSustitutoSeguro(sustituto, ejercicio, zonas, perfil, estados, new Set(ids));
					},
				),
				{ seed: SEMILLA, numRuns: CORRIDAS_GENERADOR },
			);
			expect(huboSustituto).toBe(true);
		});
	});

	describe('Totalidad', () => {
		it('sin recorte, cada lugar de la plantilla tiene un solo destino', () => {
			fc.assert(
				fc.property(arbEntradaGenerador, ({ tipo, perfil, estados, sesiones }) => {
					const resultado = generarSesion(
						tipo,
						{ ...perfil, duracion_sesion_min: 600 },
						catalogo,
						estados,
						sesiones,
					);
					const destinos =
						resultado.plan.length +
						resultado.patrones_sin_pool.length +
						resultado.patrones_fuera_del_plan.length;
					expect(destinos).toBeGreaterThanOrEqual(templates[tipo].slots.filter((s) => !s.opcional).length);
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_GENERADOR },
			);
		});

		it('con los tres tiempos reales el plan es subconjunto del plan sin recorte', () => {
			fc.assert(
				fc.property(arbEntradaGenerador, ({ tipo, perfil, estados, sesiones }) => {
					const sinRecorte = generarSesion(
						tipo,
						{ ...perfil, duracion_sesion_min: 600 },
						catalogo,
						estados,
						sesiones,
					);
					const resultado = generarSesion(tipo, perfil, catalogo, estados, sesiones);
					const ids = new Set(sinRecorte.plan.map((p) => p.ejercicio_id));
					for (const item of resultado.plan) {
						expect(ids.has(item.ejercicio_id)).toBe(true);
					}
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_GENERADOR },
			);
		});

		it('toda busqueda de sustituto termina con un sustituto del catalogo o con null', () => {
			fc.assert(
				fc.property(
					fc.constantFrom(...catalogo),
					arbZonas,
					arbPerfil,
					arbEstados,
					(ejercicio, zonas, perfil, estados) => {
						let sustituto: Ejercicio | null = null;
						expect(() => {
							sustituto = buscarSustituto(ejercicio, zonas, catalogo, estados, perfil);
						}).not.toThrow();
						const encontrado = sustituto as Ejercicio | null;
						if (encontrado !== null) {
							expect(catalogo.some((e) => e.id === encontrado.id)).toBe(true);
						}
					},
				),
				{ seed: SEMILLA, numRuns: CORRIDAS_GENERADOR },
			);
		});
	});

	describe('Terminación', () => {
		it('el recorte con presupuesto cero deja solo ejercicios de alta en el piso de series', () => {
			fc.assert(
				fc.property(arbItems, arbMinSeries, (items, minSeries) => {
					const recortado = recortarAPresupuesto(
						items,
						0,
						segPorRep,
						calentamientoSeg,
						minSeries,
					);
					const seriesEntrada = new Map(
						items.map((i) => [i.entry.ejercicio_id, i.entry.series]),
					);
					for (const item of recortado) {
						expect(item.prioridad).toBe('alta');
						expect(item.entry.series).toBe(
							Math.min(seriesEntrada.get(item.entry.ejercicio_id)!, minSeries),
						);
					}
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_BARATAS },
			);
		});

		it('la dificultad y la busqueda terminan con un ciclo o una referencia colgada', () => {
			const cicloA = ejercicioBase({
				id: 'ciclo-a', progresion_id: 'ciclo-b', zonas_involucradas: [],
			});
			const cicloB = ejercicioBase({
				id: 'ciclo-b', progresion_id: 'ciclo-a', zonas_involucradas: [],
			});
			const colgado = ejercicioBase({
				id: 'colgado', progresion_id: 'no-existe', zonas_involucradas: [],
			});
			const otro = ejercicioBase({ id: 'otro', zonas_involucradas: [] });
			const armado = [cicloA, cicloB, colgado, otro];
			expect(() => ordenarParaSeleccion(armado, [], 'fuerza', armado)).not.toThrow();
			expect(() =>
				buscarSustituto(cicloA, ['hombros'], armado, [], perfilBase()),
			).not.toThrow();
			expect(() =>
				buscarSustituto(colgado, ['hombros'], armado, [], perfilBase()),
			).not.toThrow();
		});
	});

	describe('Tiempo', () => {
		it('la duracion estimada no supera la declarada para todo tiempo, tipo y objetivo', () => {
			for (const minutos of [20, 30, 45] as const) {
				for (const tipo of TIPOS_SESION) {
					for (const objetivo of OBJETIVOS) {
						fc.assert(
							fc.property(arbEstados, arbSesiones, (estados, sesiones) => {
								const perfil = perfilBase({
									objetivo,
									duracion_sesion_min: minutos,
									evaluacion_por_patron: {
										PUSH: 'avanzado',
										PULL: 'avanzado',
										LEGS: 'avanzado',
										CORE: 'avanzado',
									},
								});
								const { plan } = generarSesion(tipo, perfil, catalogo, estados, sesiones);
								const porIdLocal = new Map(catalogo.map((e) => [e.id, e]));
								const items = plan.map((entry) => ({ entry, prioridad: 'alta' as const }));
								const esPorTiempo = (id: string) =>
									porIdLocal.get(id)?.medido_en === 'segundos';
								expect(
									duracionEstimada(items, segPorRep, calentamientoSeg, esPorTiempo),
								).toBeLessThanOrEqual(minutos * 60);
							}),
							{ seed: SEMILLA, numRuns: CORRIDAS_TIEMPO },
						);
					}
				}
			}
		});
	});

	describe('Trazabilidad', () => {
		it('cada ejercicio explica selección y cantidad, y cada lugar de la plantilla tiene un destino', () => {
			fc.assert(
				fc.property(arbEntradaGenerador, ({ tipo, perfil, estados, sesiones }) => {
					const resultado = generarSesion(tipo, perfil, catalogo, estados, sesiones);
					for (const item of resultado.plan) {
						expect(
							item.motivos?.some((id) => id.startsWith('R-SEL-')),
							`${item.ejercicio_id} sin motivo de selección`,
						).toBe(true);
						expect(
							item.motivos?.some((id) => id.startsWith('R-CAN-')),
							`${item.ejercicio_id} sin motivo de cantidad`,
						).toBe(true);
					}
					const explicados = resultado.decisiones.filter((d) =>
						d.regla === 'R-ELE-08' || d.regla === 'R-ELE-09' || d.regla === 'R-TIE-03',
					).length;
					expect(resultado.plan.length + explicados).toBeGreaterThanOrEqual(templates[tipo].slots.filter((s) => !s.opcional).length);
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_GENERADOR },
			);
		});
	});

	describe('Progresión acotada', () => {
		it('la cantidad planificada esta en el rango o es la reducida de la reintroduccion', () => {
			fc.assert(
				fc.property(arbEntradaGenerador, ({ tipo, perfil, estados, sesiones }) => {
					const { plan } = generarSesion(tipo, perfil, catalogo, estados, sesiones);
					const estadoPorId = new Map(estados.map((s) => [s.ejercicio_id, s]));
					const params = parametrosDeObjetivo(perfil.objetivo);
					for (const item of plan) {
						const ejercicio = porId.get(item.ejercicio_id)!;
						const piso = ejercicio.medido_en === 'segundos' ? params.seg_min : params.reps_min;
						const tope = ejercicio.medido_en === 'segundos' ? params.seg_max : params.reps_max;
						const estado = estadoPorId.get(ejercicio.id);
						const restantes = estado?.reintroduccion_sesiones_restantes ?? null;
						if (restantes !== null && restantes > 0) {
							const limitado = Math.min(tope, Math.max(piso, estado!.reps_objetivo));
							const reducido = Math.max(
								1,
								Math.floor(
									(limitado * rules.dolor['RULE-DOLOR-REINTRO-PORCENTAJE']) / 100,
								),
							);
							expect(item.reps_objetivo).toBe(reducido);
						} else {
							expect(item.reps_objetivo).toBeGreaterThanOrEqual(piso);
							expect(item.reps_objetivo).toBeLessThanOrEqual(tope);
						}
					}
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_GENERADOR },
			);
		});

		it('el cierre propone a lo sumo una cosa por ejercicio, acotada, sin modificar entradas', () => {
			let huboSugerencia = false;
			fc.assert(
				fc.property(arbCasoSugerencias, ({ historial, sesionActual, objetivo }) => {
					const imagen = JSON.stringify({ historial, sesionActual });
					const sugerencias = evaluarSugerenciasDeCierre(
						historial,
						sesionActual,
						catalogo,
						reglaChequeo,
						[],
						objetivo,
					);
					expect(JSON.stringify({ historial, sesionActual })).toBe(imagen);
					expect(new Set(sugerencias.map((s) => s.ejercicio.id)).size).toBe(
						sugerencias.length,
					);
					const params = parametrosDeObjetivo(objetivo);
					for (const sugerencia of sugerencias) {
						huboSugerencia = true;
						const ejercicio = porId.get(sugerencia.ejercicio.id)!;
						const piso = ejercicio.medido_en === 'segundos' ? params.seg_min : params.reps_min;
						const tope = ejercicio.medido_en === 'segundos' ? params.seg_max : params.reps_max;
						const paso = ejercicio.medido_en === 'segundos' ? params.paso_seg : params.paso_reps;
						if ('nuevo_valor' in sugerencia) {
							expect(sugerencia.nuevo_valor).toBeGreaterThanOrEqual(piso);
							expect(sugerencia.nuevo_valor).toBeLessThanOrEqual(tope);
							expect(Math.abs(sugerencia.nuevo_valor - sugerencia.valor_actual)).toBeLessThanOrEqual(
								paso,
							);
						} else {
							const destino =
								sugerencia.sentido === 'subir'
									? ejercicio.progresion_id
									: ejercicio.regresion_id;
							expect(destino).not.toBeNull();
							expect(sugerencia.destino_id).toBe(destino);
						}
					}
				}),
				{ seed: SEMILLA, numRuns: CORRIDAS_GENERADOR },
			);
			expect(huboSugerencia).toBe(true);
		});
	});
});
