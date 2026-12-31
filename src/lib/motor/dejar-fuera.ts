// Si la persona puede dejar un movimiento fuera del plan. Se comprueba
// contra las sesiones de todos los tipos que usa su plan: nunca se puede
// dejar fuera un movimiento si eso deja alguna sesión sin ejercicios.
import type { Ejercicio, EstadoEjercicio, Perfil, TipoSesion } from './schema.js';
import { rules } from './reglas.js';
import { generarSesion } from './generador.js';
import { elegirSplit } from './split.js';
import { alDejarFuera } from './movimientos-fuera.js';

export type ResultadoDejarFuera =
	| { tipo: 'si'; movimientos_fuera: string[] }
	| { tipo: 'tope' }
	| { tipo: 'sin_ejercicios' };

function tiposDelPlan(perfil: Perfil): TipoSesion[] {
	return elegirSplit(perfil.dias_semana, perfil.nivel_experiencia).split === 'FULL_BODY'
		? ['FULL_BODY']
		: ['UPPER', 'LOWER'];
}

export function evaluarDejarFuera(
	perfil: Perfil,
	ejercicio: Ejercicio,
	catalogo: readonly Ejercicio[],
	estados: readonly EstadoEjercicio[],
): ResultadoDejarFuera {
	const propuestos = alDejarFuera(perfil, ejercicio, catalogo);
	if (propuestos.length > rules.eleccion['RULE-ELECCION-MOVIMIENTOS-MAX']) {
		return { tipo: 'tope' };
	}
	const conFuera: Perfil = { ...perfil, movimientos_fuera: propuestos };
	for (const tipo of tiposDelPlan(perfil)) {
		const antes = generarSesion(tipo, perfil, [...catalogo], [...estados]);
		const despues = generarSesion(tipo, conFuera, [...catalogo], [...estados]);
		if (despues.plan.length === 0 && antes.plan.length > 0) {
			return { tipo: 'sin_ejercicios' };
		}
	}
	return { tipo: 'si', movimientos_fuera: propuestos };
}
