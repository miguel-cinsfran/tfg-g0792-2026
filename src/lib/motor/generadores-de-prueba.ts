// Generadores de datos compartidos entre las propiedades del motor y las
// garantías. El catálogo es el real, cargado igual que en
// matriz-perfiles.test.ts; lo generado (perfiles, estados, sesiones,
// ítems) respeta los esquemas del motor. Semilla y corridas fijas para que
// la suite sea determinista.

import * as fc from 'fast-check';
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
import type { ItemPlanConPrioridad } from './presupuesto';
import { AHORA, diasAntes } from '../../../tests/fixtures/ahora';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };

export const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;
export const porId = new Map(catalogo.map((e) => [e.id, e]));
export const idsCatalogo = catalogo.map((e) => e.id);

// Una sola semilla para toda la suite: cada corrida se puede repetir.
export const SEMILLA = 918273;
// El generador recorre el catálogo real en cada corrida: 100 alcanzan.
// El recorte y la racha son baratos: 200 por propiedad.
export const CORRIDAS_GENERADOR = 100;
export const CORRIDAS_BARATAS = 200;

export const segPorRep = rules.presupuesto['RULE-PRESUPUESTO-SEG-POR-REPETICION'];
export const calentamientoSeg = rules.presupuesto['RULE-PRESUPUESTO-CALENTAMIENTO-SEG'];

export interface BaseAlta {
	dias: number;
	minutos: number;
	anclaje: boolean;
	zonas: Zona[];
	objetivo: Objetivo;
}

export const arbBaseAlta: fc.Arbitrary<BaseAlta> = fc.record({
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
export const arbPerfil: fc.Arbitrary<Perfil> = arbBaseAlta.chain((base) =>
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

export const arbEstado: fc.Arbitrary<EstadoEjercicio> = fc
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

export const arbEstados: fc.Arbitrary<EstadoEjercicio[]> = fc
	.array(arbEstado, { maxLength: 8 })
	.map(sinEjerciciosDuplicados);

export const arbEjecutado: fc.Arbitrary<EjercicioEjecutado> = fc.record({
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

export const arbSesiones: fc.Arbitrary<SesionCompletada[]> = fc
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

export const arbEntradaGenerador = fc.record({
	tipo: fc.constantFrom(...TIPOS_SESION),
	perfil: arbPerfil,
	estados: arbEstados,
	sesiones: arbSesiones,
});

export const arbItems: fc.Arbitrary<ItemPlanConPrioridad[]> = fc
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

export const arbPresupuesto = fc.integer({ min: 0, max: 3600 });
export const arbMinSeries = fc.integer({ min: 1, max: 4 });
