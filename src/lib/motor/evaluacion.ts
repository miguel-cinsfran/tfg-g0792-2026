// Nivel global desde la evaluación inicial. Umbrales en rules.evaluacion_inicial.

import type { AjusteDesbalance, Nivel, Patron, Perfil, Zona } from './schema.js';
import { NIVELES } from './schema.js';
import { rules } from './reglas.js';
import { DIA_MS } from './dias.js';

// Para comparar niveles: principiante 1, intermedio 2, avanzado 3.
// La comparte el generador para el filtro de nivel_requerido.
export function nivelNumerico(nivel: Nivel): number {
	return NIVELES.indexOf(nivel) + 1;
}

export interface EntradaEvaluacion {
	reps_push: number;
	reps_pull: number;
	reps_legs: number;
	segundos_core: number;
	// Sin anclaje no hay evaluación de PULL: queda en principiante con 0 reps.
	tiene_anclaje: boolean;
}

export interface ResultadoEvaluacion {
	nivel_global: Nivel;
	evaluacion_por_patron: Record<'PUSH' | 'PULL' | 'LEGS' | 'CORE', Nivel>;
	// null si no hay patrón débil. En MVP se guarda y se informa, pero
	// no modifica el volumen.
	ajuste_desbalance_activo: AjusteDesbalance | null;
}

// Grupo evaluable en el alta y su correspondencia con patrones del
// catálogo. El generador filtra nivel por grupo, no por global.
export const PATRONES_POR_GRUPO = {
	PUSH: ['PUSH_H', 'PUSH_V'],
	PULL: ['PULL_H', 'PULL_V'],
	LEGS: ['SQUAT', 'HINGE', 'UNILATERAL'],
	CORE: ['CORE'],
} as const;

export type GrupoEvaluable = keyof typeof PATRONES_POR_GRUPO;

export function grupoDePatron(patron: Patron): GrupoEvaluable {
	for (const [grupo, patrones] of Object.entries(PATRONES_POR_GRUPO)) {
		if ((patrones as readonly string[]).includes(patron)) return grupo as GrupoEvaluable;
	}
	throw new RangeError(`Patron desconocido: ${patron}`);
}

// Dice si las zonas con dolor declarado vacían el pool de TODOS los
// patrones del grupo (mismo criterio que el generador). El alta
// saltea la prueba de un grupo vaciado: no se va a entrenar.
export function grupoVaciadoPorDolor(
	grupo: GrupoEvaluable,
	zonasDolor: readonly Zona[],
	catalogo: readonly { patron: Patron; zonas_involucradas: readonly Zona[] }[],
): boolean {
	const dolor = new Set(zonasDolor);
	return PATRONES_POR_GRUPO[grupo].every(
		(patron) =>
			!catalogo.some(
				(e) => e.patron === patron && e.zonas_involucradas.every((z) => !dolor.has(z)),
			),
	);
}

// Una prueba corresponde si hay equipo para ella y el dolor no vacía
// todos los patrones de su grupo.
export function correspondePrueba(
	grupo: GrupoEvaluable,
	perfil: Pick<Perfil, 'tiene_anclaje' | 'zonas_dolor_preexistente'>,
	catalogo: readonly { patron: Patron; zonas_involucradas: readonly Zona[] }[],
): boolean {
	if (grupo === 'PULL' && !perfil.tiene_anclaje) return false;
	return (
		catalogo.length === 0 ||
		!grupoVaciadoPorDolor(grupo, perfil.zonas_dolor_preexistente, catalogo)
	);
}

function clasificar(valor: number, maxPrincipiante: number, maxIntermedio: number): Nivel {
	if (valor <= maxPrincipiante) return 'principiante';
	if (valor <= maxIntermedio) return 'intermedio';
	return 'avanzado';
}

// Nivel de un grupo a partir del número de su prueba, con los umbrales
// de siempre. Lo usan el registro y la corrección de un resultado.
export function nivelDePrueba(grupo: GrupoEvaluable, valor: number): Nivel {
	const ev = rules.evaluacion_inicial;
	const umbrales = {
		PUSH: ['RULE-EVAL-PUSH-PRINC-MAX', 'RULE-EVAL-PUSH-INT-MAX'],
		PULL: ['RULE-EVAL-PULL-PRINC-MAX', 'RULE-EVAL-PULL-INT-MAX'],
		LEGS: ['RULE-EVAL-LEGS-PRINC-MAX', 'RULE-EVAL-LEGS-INT-MAX'],
		CORE: ['RULE-EVAL-CORE-PRINC-MAX-SEG', 'RULE-EVAL-CORE-INT-MAX-SEG'],
	} as const;
	const [principiante, intermedio] = umbrales[grupo];
	return clasificar(valor, ev[principiante], ev[intermedio]);
}

// Nivel general y desbalance a partir de los cuatro niveles por grupo,
// sin necesitar los números de las pruebas (perfiles y copias viejos).
export function evaluarNivelPorPatron(
	porPatron: ResultadoEvaluacion['evaluacion_por_patron'],
	ahora: number,
): ResultadoEvaluacion {
	const nivelGlobal = nivelGlobalPorModa(porPatron);
	const masDebil = patronMasDebil(porPatron, nivelGlobal);
	return {
		nivel_global: nivelGlobal,
		evaluacion_por_patron: porPatron,
		ajuste_desbalance_activo: ajustePorDesbalance(masDebil, ahora),
	};
}

// `ahora` fija fecha_inicio y fecha_revision del ajuste de desbalance.
export function evaluarNivelInicial(entrada: EntradaEvaluacion, ahora: number): ResultadoEvaluacion {
	return evaluarNivelPorPatron(nivelPorPatron(entrada), ahora);
}

function nivelPorPatron(
	entrada: EntradaEvaluacion,
): ResultadoEvaluacion['evaluacion_por_patron'] {
	return {
		PUSH: nivelDePrueba('PUSH', entrada.reps_push),
		PULL: entrada.tiene_anclaje
			? nivelDePrueba('PULL', entrada.reps_pull)
			: 'principiante',
		LEGS: nivelDePrueba('LEGS', entrada.reps_legs),
		CORE: nivelDePrueba('CORE', entrada.segundos_core),
	};
}

function nivelGlobalPorModa(porPatron: ResultadoEvaluacion['evaluacion_por_patron']): Nivel {
	// nivel_global = moda de los cuatro; empate gana el más conservador.
	// NIVELES ya está en orden conservador -> ">" estricto deja al primero.
	const niveles = Object.values(porPatron);
	let nivelGlobal: Nivel = 'principiante';
	let mejorConteo = -1;
	for (const nivel of NIVELES) {
		const conteo = niveles.filter((n) => n === nivel).length;
		if (conteo > mejorConteo) {
			nivelGlobal = nivel;
			mejorConteo = conteo;
		}
	}
	return nivelGlobal;
}

function patronMasDebil(
	porPatron: ResultadoEvaluacion['evaluacion_por_patron'],
	nivelGlobal: Nivel,
): GrupoEvaluable | null {
	// Patrón más débil: mayor diferencia con el global. Empate por la
	// prioridad PULL > PUSH > LEGS > CORE (orden de este recorrido).
	const globalNum = nivelNumerico(nivelGlobal);
	const prioridad = ['PULL', 'PUSH', 'LEGS', 'CORE'] as const;
	let masDebil: GrupoEvaluable | null = null;
	let mayorDiferencia = 0;
	for (const patron of prioridad) {
		const diferencia = globalNum - nivelNumerico(porPatron[patron]);
		if (diferencia > mayorDiferencia) {
			mayorDiferencia = diferencia;
			masDebil = patron;
		}
	}
	return masDebil;
}

function ajustePorDesbalance(
	masDebil: GrupoEvaluable | null,
	ahora: number,
): AjusteDesbalance | null {
	if (masDebil === null) return null;
	const desb = rules.desbalance_inicial;
	return {
		patron: masDebil,
		porcentaje: desb['RULE-DESB-PORCENTAJE'],
		fecha_inicio: ahora,
		fecha_revision: ahora + desb['RULE-DESB-DURACION-SEMANAS'] * 7 * DIA_MS,
	};
}
