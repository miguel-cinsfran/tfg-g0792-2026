// Importa y reexporta los JSONs de reglas con tipos verificados por el
// compilador. Si `npm run check` falla, la forma del JSON cambió y hay
// que actualizar los tipos.

import type { Patron, SubpatronCore } from './schema.js';

// rules.json
import rulesRaw from '$lib/../../static/data/rules.json' with { type: 'json' };

interface RulesShape {
	evaluacion_inicial: {
		'RULE-EVAL-PUSH-PRINC-MAX': number;
		'RULE-EVAL-PUSH-INT-MAX': number;
		'RULE-EVAL-PULL-PRINC-MAX': number;
		'RULE-EVAL-PULL-INT-MAX': number;
		'RULE-EVAL-LEGS-PRINC-MAX': number;
		'RULE-EVAL-LEGS-INT-MAX': number;
		'RULE-EVAL-CORE-PRINC-MAX-SEG': number;
		'RULE-EVAL-CORE-INT-MAX-SEG': number;
	};
	desbalance_inicial: {
		'RULE-DESB-PORCENTAJE': number;
		'RULE-DESB-DURACION-SEMANAS': number;
	};
	split: {
		'RULE-SPLIT-MIN-DIAS-UL': number;
		'RULE-SPLIT-MAX-DIAS-FB': number;
	};
	progresion: {
		'RULE-PROG-SESIONES-CONSEC': number;
	};
	dolor: {
		'RULE-DOLOR-BLOQUEO-DIAS': number;
		'RULE-DOLOR-REINTRO-PORCENTAJE': number;
		'RULE-DOLOR-REINTRO-SESIONES': number;
	};
	vuelta: {
		'RULE-VUELTA-PAUSA-DIAS': number;
		'RULE-VUELTA-PORCENTAJE-SEMANA-1': number;
		'RULE-VUELTA-PORCENTAJE-SEMANA-2': number;
	};
	ejercicio_seleccion: {
		'RULE-SEL-HISTORIAL-SESIONES': number;
	};
	eleccion: {
		'RULE-ELECCION-MOVIMIENTOS-MAX': number;
	};
	presupuesto: {
		'RULE-PRESUPUESTO-SEG-POR-REPETICION': number;
		'RULE-PRESUPUESTO-CALENTAMIENTO-SEG': number;
		'RULE-PRESUPUESTO-MIN-SERIES': number;
		'RULE-PRESUPUESTO-MAX-SERIES-CON-EXPERIENCIA': number;
	};
	haptica: {
		'RULE-HAP-INICIO-MS': number;
		'RULE-HAP-FIN-MS': number;
		'RULE-HAP-DESCANSO-AVISO-MS': number;
		'RULE-HAP-DESCANSO-FIN-MS': number;
	};
	rendimiento_ui: {
		'RNF-09-LATENCIA-MAX-MS': number;
	};
	sesion: {
		'RULE-SESION-PREPARACION-SEG': number;
		'RULE-SESION-CAMBIO-LADO-SEG': number;
	};
	registro: {
		'RULE-AVISO-MEDICO-EDAD': number;
	};
}

const rules: RulesShape = rulesRaw;
export { rules };
export type { RulesShape };

// objetivos.json
import objetivosRaw from '$lib/../../static/data/objetivos.json' with { type: 'json' };

type ObjetivoParams = Record<string, number>;

interface ObjetivosShape {
	fuerza: {
		'OBJ-FUERZA-REPS-MIN': number;
		'OBJ-FUERZA-REPS-MAX': number;
		'OBJ-FUERZA-SEG-MIN': number;
		'OBJ-FUERZA-SEG-MAX': number;
		'OBJ-FUERZA-DESCANSO-SEG': number;
		'OBJ-FUERZA-TRANSICION-SEG': number;
		'OBJ-FUERZA-RIR': number;
		'OBJ-FUERZA-SERIES-POR-EJERCICIO': number;
		'OBJ-FUERZA-PASO-REPS': number;
		'OBJ-FUERZA-PASO-SEG': number;
	};
	hipertrofia: {
		'OBJ-HIPER-REPS-MIN': number;
		'OBJ-HIPER-REPS-MAX': number;
		'OBJ-HIPER-SEG-MIN': number;
		'OBJ-HIPER-SEG-MAX': number;
		'OBJ-HIPER-DESCANSO-SEG': number;
		'OBJ-HIPER-TRANSICION-SEG': number;
		'OBJ-HIPER-RIR': number;
		'OBJ-HIPER-SERIES-POR-EJERCICIO': number;
		'OBJ-HIPER-PASO-REPS': number;
		'OBJ-HIPER-PASO-SEG': number;
	};
	resistencia: {
		'OBJ-RESIS-REPS-MIN': number;
		'OBJ-RESIS-REPS-MAX': number;
		'OBJ-RESIS-SEG-MIN': number;
		'OBJ-RESIS-SEG-MAX': number;
		'OBJ-RESIS-DESCANSO-SEG': number;
		'OBJ-RESIS-TRANSICION-SEG': number;
		'OBJ-RESIS-RIR': number;
		'OBJ-RESIS-SERIES-POR-EJERCICIO': number;
		'OBJ-RESIS-PASO-REPS': number;
		'OBJ-RESIS-PASO-SEG': number;
	};
}

const objetivos: ObjetivosShape = objetivosRaw;
export type { ObjetivosShape, ObjetivoParams };

// templates.json
import templatesRaw from '$lib/../../static/data/templates.json' with { type: 'json' };

type PrioridadSeries = 'alta' | 'media' | 'baja';

interface Slot {
	id: string;
	patron: Patron;
	subpatron?: SubpatronCore;
	novedad: boolean;
	prioridad_series: PrioridadSeries;
	opcional?: boolean;
}

interface TemplateDef {
	descripcion: string;
	slots: Slot[];
}

interface TemplatesShape {
	FULL_BODY: TemplateDef;
	UPPER: TemplateDef;
	LOWER: TemplateDef;
}

// El cast es necesario: el JSON infiere `patron` como `string`, pero
// Slot.patron es la unión `Patron` (literal TS que el JSON no expresa).
const templates: TemplatesShape = templatesRaw as TemplatesShape;
export { templates };
export type { TemplatesShape, TemplateDef, Slot, PrioridadSeries };

// objetivos.json prefija cada clave con el objetivo (OBJ-FUERZA-*,
// OBJ-HIPER-*, ...); este accessor los normaliza para que el generador
// y la progresión no repitan el switch de prefijos.

import type { Objetivo } from './schema.js';

export interface ParametrosObjetivo {
	series_por_ejercicio: number;
	rir: number;
	descanso_seg: number;
	transicion_seg: number;
	reps_min: number;
	reps_max: number;
	seg_min: number;
	seg_max: number;
	paso_reps: number;
	paso_seg: number;
}

export function parametrosDeObjetivo(objetivo: Objetivo): ParametrosObjetivo {
	switch (objetivo) {
		case 'fuerza':
			return {
				series_por_ejercicio: objetivos.fuerza['OBJ-FUERZA-SERIES-POR-EJERCICIO'],
				rir: objetivos.fuerza['OBJ-FUERZA-RIR'],
				descanso_seg: objetivos.fuerza['OBJ-FUERZA-DESCANSO-SEG'],
				transicion_seg: objetivos.fuerza['OBJ-FUERZA-TRANSICION-SEG'],
				reps_min: objetivos.fuerza['OBJ-FUERZA-REPS-MIN'],
				reps_max: objetivos.fuerza['OBJ-FUERZA-REPS-MAX'],
				seg_min: objetivos.fuerza['OBJ-FUERZA-SEG-MIN'],
				seg_max: objetivos.fuerza['OBJ-FUERZA-SEG-MAX'],
				paso_reps: objetivos.fuerza['OBJ-FUERZA-PASO-REPS'],
				paso_seg: objetivos.fuerza['OBJ-FUERZA-PASO-SEG'],
			};
		case 'hipertrofia':
			return {
				series_por_ejercicio: objetivos.hipertrofia['OBJ-HIPER-SERIES-POR-EJERCICIO'],
				rir: objetivos.hipertrofia['OBJ-HIPER-RIR'],
				descanso_seg: objetivos.hipertrofia['OBJ-HIPER-DESCANSO-SEG'],
				transicion_seg: objetivos.hipertrofia['OBJ-HIPER-TRANSICION-SEG'],
				reps_min: objetivos.hipertrofia['OBJ-HIPER-REPS-MIN'],
				reps_max: objetivos.hipertrofia['OBJ-HIPER-REPS-MAX'],
				seg_min: objetivos.hipertrofia['OBJ-HIPER-SEG-MIN'],
				seg_max: objetivos.hipertrofia['OBJ-HIPER-SEG-MAX'],
				paso_reps: objetivos.hipertrofia['OBJ-HIPER-PASO-REPS'],
				paso_seg: objetivos.hipertrofia['OBJ-HIPER-PASO-SEG'],
			};
		case 'resistencia':
			return {
				series_por_ejercicio: objetivos.resistencia['OBJ-RESIS-SERIES-POR-EJERCICIO'],
				rir: objetivos.resistencia['OBJ-RESIS-RIR'],
				descanso_seg: objetivos.resistencia['OBJ-RESIS-DESCANSO-SEG'],
				transicion_seg: objetivos.resistencia['OBJ-RESIS-TRANSICION-SEG'],
				reps_min: objetivos.resistencia['OBJ-RESIS-REPS-MIN'],
				reps_max: objetivos.resistencia['OBJ-RESIS-REPS-MAX'],
				seg_min: objetivos.resistencia['OBJ-RESIS-SEG-MIN'],
				seg_max: objetivos.resistencia['OBJ-RESIS-SEG-MAX'],
				paso_reps: objetivos.resistencia['OBJ-RESIS-PASO-REPS'],
				paso_seg: objetivos.resistencia['OBJ-RESIS-PASO-SEG'],
			};
	}
}

// Límite del rango de trabajo del objetivo según la unidad del
// ejercicio. Lo usa quien arma la cantidad y quien la explica.
export function limitarAlRango(
	base: number,
	unidad: 'repeticiones' | 'segundos',
	objetivo: Objetivo,
): number {
	const params = parametrosDeObjetivo(objetivo);
	const piso = unidad === 'segundos' ? params.seg_min : params.reps_min;
	const tope = unidad === 'segundos' ? params.seg_max : params.reps_max;
	return Math.min(tope, Math.max(piso, base));
}
