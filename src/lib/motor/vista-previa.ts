// Vista previa de la próxima sesión sin iniciarla. Composición de
// split + tipo + generador, ya sobre el motor real.

import type {
	DecisionSesion,
	Ejercicio,
	EjercicioPlanificado,
	EstadoEjercicio,
	Patron,
	Perfil,
	SesionCompletada,
	TipoSesion,
} from './schema.js';
import { decidirTipo } from './split.js';
import { generarSesion } from './generador.js';
import {
	duracionEstimada,
	type ItemPlanConPrioridad,
} from './presupuesto.js';
import { medidaDeDe } from './trabajo.js';
import { parametrosDeObjetivo, rules } from './reglas.js';
import { aplicarVuelta } from './vuelta.js';

// Mismo redondeo para Inicio y para la duración que se anuncia al elegir.
export function redondearMinutos(segundos: number): number {
	return Math.max(5, Math.round(segundos / 300) * 5);
}

export interface VistaPrevia {
	tipo: TipoSesion;
	plan: EjercicioPlanificado[];
	// La UI avisa si algún patrón quedó sin ejercicios disponibles.
	patrones_sin_pool: Patron[];
	patrones_fuera_del_plan: Patron[];
	decisiones: DecisionSesion[];
	// Duración del plan ya recortado, con los mismos parámetros del generador.
	duracionEstimadaSeg: number;
	vuelta: { porcentaje: number; cantidades: Record<string, number> } | null;
}

export function obtenerVistaPrevia(
	perfil: Perfil,
	estados: EstadoEjercicio[],
	ultimaSesion: SesionCompletada | null,
	catalogo: Ejercicio[],
	segPorRepeticion = rules.presupuesto['RULE-PRESUPUESTO-SEG-POR-REPETICION'],
	vuelta: { porcentaje: number } | null = null,
): VistaPrevia {
	const division = decidirTipo(perfil.dias_semana, perfil.nivel_experiencia, ultimaSesion);
	const tipo = division.tipo;
	const generacion = generarSesion(
		tipo, perfil, catalogo, estados, { regla: division.regla }, segPorRepeticion,
	);
	const aplicada = vuelta === null
		? { plan: generacion.plan, cantidades: {} }
		: aplicarVuelta(generacion.plan, vuelta.porcentaje);
	const items: ItemPlanConPrioridad[] = aplicada.plan.map((entry) => ({
		entry, prioridad: 'alta',
	}));
	const presupuesto = rules.presupuesto;
	const duracionEstimadaSeg = duracionEstimada(
		items,
		segPorRepeticion,
		presupuesto['RULE-PRESUPUESTO-CALENTAMIENTO-SEG'],
		medidaDeDe(catalogo),
		parametrosDeObjetivo(perfil.objetivo).transicion_seg,
	);
	return {
		tipo,
		plan: aplicada.plan,
		patrones_sin_pool: generacion.patrones_sin_pool,
		patrones_fuera_del_plan: generacion.patrones_fuera_del_plan,
		decisiones: generacion.decisiones,
		duracionEstimadaSeg,
		vuelta: vuelta === null
			? null
			: { porcentaje: vuelta.porcentaje, cantidades: aplicada.cantidades },
	};
}
