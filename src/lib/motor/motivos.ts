// Cómo se explica una decisión del motor. Solo arma listas de id a
// partir de lo que el generador ya decidió; no cambia ninguna decisión.

import type {
	DecisionSesion,
	Ejercicio,
	EstadoEjercicio,
	IdRegla,
	Objetivo,
	Patron,
} from './schema.js';
import type { PrioridadSeries } from './reglas.js';
import { limitarAlRango } from './reglas.js';
import { criterioDecisivo } from './seleccion.js';

// Las reglas de decisión van en otro campo del plan, no en `motivos`.
export const REGLAS_CON_MOTIVO = [
	'R-SEL-01', 'R-SEL-02', 'R-SEL-03', 'R-SEL-04', 'R-SEL-05', 'R-SEL-06', 'R-SEL-07', 'R-SEL-08', 'R-SEL-09',
	'R-CAN-01', 'R-CAN-02', 'R-CAN-03', 'R-CAN-04', 'R-CAN-05',
	'R-ORD-01',
	'R-TIE-01', 'R-TIE-02',
	'R-DOL-02', 'R-DOL-03',
] as const satisfies readonly IdRegla[];

export interface DatosSeleccion {
	pool: Ejercicio[];
	candidatos: Ejercicio[];
	novedad: boolean;
	hayFrescos: boolean;
	estados: EstadoEjercicio[];
	objetivo: Objetivo;
	catalogo: Ejercicio[];
}

export function motivosDeSeleccion(datos: DatosSeleccion): IdRegla[] {
	if (datos.pool.length === 1) return ['R-SEL-07'];
	const motivos: IdRegla[] = [];
	// La variedad solo se anota si dejó fuera a alguien. Si todos son
	// nuevos, no descartó nada y lo que decidió fue el comparador.
	const descartoAlguno = datos.candidatos.length < datos.pool.length;
	if (datos.novedad && descartoAlguno) motivos.push('R-SEL-01');
	else if (datos.novedad && !datos.hayFrescos) motivos.push('R-SEL-02');
	const decisivo = criterioDecisivo(
		datos.candidatos, datos.estados, datos.objetivo, datos.catalogo,
	);
	if (decisivo !== null) motivos.push(decisivo);
	return motivos;
}

export interface DesgloseCantidad {
	base: number;
	limitado: number;
	reduccion: boolean;
}

export function desgloseDeCantidad(
	estado: EstadoEjercicio | undefined,
	ejercicio: Ejercicio,
	objetivo: Objetivo,
): DesgloseCantidad {
	const unidad = ejercicio.medido_en === 'segundos' ? 'segundos' : 'repeticiones';
	const base = estado ? estado.reps_objetivo : ejercicio.reps_iniciales;
	const restantes = estado?.reintroduccion_sesiones_restantes ?? null;
	return {
		base,
		limitado: limitarAlRango(base, unidad, objetivo),
		reduccion: restantes !== null && restantes > 0,
	};
}

// El motivo de la variante que salió en un lugar: la actual, o la anterior
// de la cadena cuando la actual no estaba disponible.
export function motivosDeVariante(esRespaldo: boolean): IdRegla[] {
	return [esRespaldo ? 'R-SEL-09' : 'R-SEL-08'];
}

export function motivosDeCantidad(
	estado: EstadoEjercicio | undefined,
	ejercicio: Ejercicio,
	objetivo: Objetivo,
): IdRegla[] {
	const { base, limitado, reduccion } = desgloseDeCantidad(estado, ejercicio, objetivo);
	const motivos: IdRegla[] = ['R-CAN-01', estado ? 'R-CAN-03' : 'R-CAN-02'];
	if (limitado !== base) motivos.push('R-CAN-04');
	if (reduccion) motivos.push('R-CAN-05');
	return motivos;
}

export function motivosDeTiempo(
	perdioSeries: boolean,
	prioridad: PrioridadSeries,
	objetivo: Objetivo,
): IdRegla[] {
	if (!perdioSeries) return [];
	const motivos: IdRegla[] = ['R-TIE-01'];
	if (objetivo === 'fuerza' && prioridad === 'alta') motivos.push('R-TIE-02');
	return motivos;
}

export function decisionesDelGenerador(
	patronesSinPool: readonly Patron[],
	patronesFueraDelPlan: readonly Patron[],
	quitados: readonly { patron?: Patron }[],
): DecisionSesion[] {
	return [
		...patronesSinPool.map((patron) => ({ regla: 'R-ELE-09' as const, patron })),
		...patronesFueraDelPlan.map((patron) => ({ regla: 'R-ELE-08' as const, patron })),
		...quitados.map((item) => ({ regla: 'R-TIE-03' as const, patron: item.patron })),
	];
}

export function motivosDelSustituto(
	regla: IdRegla,
	estado: EstadoEjercicio | undefined,
	ejercicio: Ejercicio,
	objetivo: Objetivo,
): IdRegla[] {
	return [regla, ...motivosDeCantidad(estado, ejercicio, objetivo)];
}
