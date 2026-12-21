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
	type EsPorTiempo,
	type ItemPlanConPrioridad,
} from './presupuesto.js';
import { parametrosDeObjetivo, rules } from './reglas.js';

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
}

// `historial` son las sesiones recientes para el filtro de novedad
// (el generador recorta solo la ventana que necesita).
export function obtenerVistaPrevia(
	perfil: Perfil,
	estados: EstadoEjercicio[],
	historial: SesionCompletada[],
	ultimaSesion: SesionCompletada | null,
	catalogo: Ejercicio[],
	_ahora: number,
): VistaPrevia {
	const division = decidirTipo(perfil.dias_semana, perfil.nivel_experiencia, ultimaSesion);
	const tipo = division.tipo;
	const generacion = generarSesion(
		tipo, perfil, catalogo, estados, historial,
		{ regla: division.regla },
	);
	const porId = new Map(catalogo.map((e) => [e.id, e]));
	const esPorTiempo: EsPorTiempo = (id) => porId.get(id)?.medido_en === 'segundos';
	const items: ItemPlanConPrioridad[] = generacion.plan.map((entry) => ({
		entry, prioridad: 'alta',
	}));
	const presupuesto = rules.presupuesto;
	const duracionEstimadaSeg = duracionEstimada(
		items,
		presupuesto['RULE-PRESUPUESTO-SEG-POR-REPETICION'],
		presupuesto['RULE-PRESUPUESTO-CALENTAMIENTO-SEG'],
		esPorTiempo,
		parametrosDeObjetivo(perfil.objetivo).transicion_seg,
	);
	return {
		tipo,
		plan: generacion.plan,
		patrones_sin_pool: generacion.patrones_sin_pool,
		patrones_fuera_del_plan: generacion.patrones_fuera_del_plan,
		decisiones: generacion.decisiones,
		duracionEstimadaSeg,
	};
}
