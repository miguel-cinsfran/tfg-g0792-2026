// Qué cambia en el perfil cuando se corrige el resultado de una prueba.
// Puro: `ahora` entra por argumento y no se escribe nada.

import type { Ejercicio, Nivel, Perfil } from './schema.js';
import {
	evaluarNivelPorPatron,
	nivelDePrueba,
	nivelNumerico,
	PATRONES_POR_GRUPO,
	type GrupoEvaluable,
} from './evaluacion.js';
import { cadenaDe, ID_BASE_PRUEBA, variantesIniciales } from './variante-actual.js';
import { parametrosDeObjetivo } from './reglas.js';
import { elegirSplit } from './split.js';

// Sin número guardado, un grupo que arrancó desde la base vale 0;
// en los demás casos el resultado se desconoce y no se inventa.
export function resultadoGuardado(perfil: Perfil, grupo: GrupoEvaluable): number | undefined {
	const guardado = perfil.resultados_prueba?.[grupo];
	if (guardado !== undefined) return guardado;
	return (perfil.grupos_desde_base ?? []).includes(grupo) ? 0 : undefined;
}

function gruposDesdeBase(
	perfil: Perfil,
	grupo: GrupoEvaluable,
	valor: number,
): NonNullable<Perfil['grupos_desde_base']> {
	const desdeBase = new Set(perfil.grupos_desde_base ?? []);
	if (valor === 0) desdeBase.add(grupo);
	else desdeBase.delete(grupo);
	const resultado: NonNullable<Perfil['grupos_desde_base']> = [];
	for (const g of perfil.grupos_desde_base ?? []) {
		if (desdeBase.has(g)) resultado.push(g);
	}
	for (const g of desdeBase) {
		if (!resultado.includes(g)) resultado.push(g);
	}
	return resultado;
}

function direccionDeCambio(
	anterior: number | undefined,
	nuevo: number,
	antes: Nivel,
	despues: Nivel,
): 'mejora' | 'empeora' | null {
	if (anterior !== undefined) return nuevo > anterior ? 'mejora' : 'empeora';
	const comparacion = nivelNumerico(despues) - nivelNumerico(antes);
	return comparacion > 0 ? 'mejora' : comparacion < 0 ? 'empeora' : null;
}

function variantesCorregidas(
	perfil: Perfil,
	grupo: GrupoEvaluable,
	valor: number,
	evaluacionPorPatron: Perfil['evaluacion_por_patron'],
	gruposDesdeBase: NonNullable<Perfil['grupos_desde_base']>,
	direccion: 'mejora' | 'empeora' | null,
	catalogo: readonly Ejercicio[],
): Record<string, string> {
	const patrones = PATRONES_POR_GRUPO[grupo] as readonly string[];
	const bases = catalogo.filter(
		(e) => e.regresion_id === null && patrones.includes(e.patron),
	);
	const propuestas = variantesIniciales(
		{ ...perfil, evaluacion_por_patron: evaluacionPorPatron, grupos_desde_base: gruposDesdeBase },
		catalogo,
		{ [ID_BASE_PRUEBA[grupo]]: valor },
		parametrosDeObjetivo(perfil.objetivo),
	);
	const variantes: Record<string, string> = { ...(perfil.variantes_actuales ?? {}) };
	for (const base of bases) {
		const actual = perfil.variantes_actuales?.[base.id];
		const propuesta = propuestas[base.id];
		if (actual === undefined) {
			if (propuesta !== undefined) variantes[base.id] = propuesta;
			continue;
		}
		if (direccion === null) continue;
		const cadena = cadenaDe(base, catalogo);
		const indiceActual = cadena.findIndex((e) => e.id === actual);
		const indicePropuesta = cadena.findIndex((e) => e.id === propuesta);
		if (indiceActual < 0 || indicePropuesta < 0) continue;
		variantes[base.id] =
			direccion === 'mejora'
				? cadena[Math.max(indiceActual, indicePropuesta)].id
				: cadena[Math.min(indiceActual, indicePropuesta)].id;
	}
	return variantes;
}

export function corregirPrueba(
	perfil: Perfil,
	grupo: GrupoEvaluable,
	valor: number,
	catalogo: readonly Ejercicio[],
	ahora: number,
): Partial<Omit<Perfil, 'id'>> | null {
	const anterior = resultadoGuardado(perfil, grupo);
	if (anterior === valor) return null;

	const resultados_prueba: NonNullable<Perfil['resultados_prueba']> = {
		...perfil.resultados_prueba,
		[grupo]: valor,
	};
	const evaluacion_por_patron: Perfil['evaluacion_por_patron'] = {
		...perfil.evaluacion_por_patron,
		[grupo]: nivelDePrueba(grupo, valor),
	};
	const { nivel_global, ajuste_desbalance_activo } = evaluarNivelPorPatron(
		evaluacion_por_patron,
		ahora,
	);
	const desdeBase = gruposDesdeBase(perfil, grupo, valor);
	const direccion = direccionDeCambio(
		anterior,
		valor,
		perfil.evaluacion_por_patron[grupo],
		evaluacion_por_patron[grupo],
	);
	return {
		resultados_prueba,
		evaluacion_por_patron,
		grupos_desde_base: desdeBase,
		nivel_experiencia: nivel_global,
		ajuste_desbalance_activo,
		split: elegirSplit(perfil.dias_semana, nivel_global).split,
		fecha_evaluacion: ahora,
		variantes_actuales: variantesCorregidas(
			perfil,
			grupo,
			valor,
			evaluacion_por_patron,
			desdeBase,
			direccion,
			catalogo,
		),
	};
}
