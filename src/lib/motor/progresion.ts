// Progresión y regresión manual en la cadena de variantes. Al aceptar un
// cambio se escribe la variante actual del perfil y, solo si no existía,
// el estado inicial del destino. Quien tiene estado guardado conserva sus
// repeticiones, series y fechas.

import type { Ejercicio, EstadoEjercicio, Objetivo, Perfil } from './schema.js';
import { parametrosDeObjetivo } from './reglas.js';
import { idBaseDe } from './variante-actual.js';

export type ResultadoProgresion =
	// Extremo de la cadena: la UI no cambia nada.
	| { tipo: 'extremo' }
	// Hay variante destino: la UI persiste el estado y la variante actual.
	| {
			tipo: 'cambio';
			destino: Ejercicio;
			estado_nuevo: EstadoEjercicio;
			variantes_actuales: Record<string, string>;
	  };

export function estadoNuevo(
	ejercicio_id: string,
	series: number,
	reps: number,
	fecha_ultimo_uso: number | null,
): EstadoEjercicio {
	return {
		ejercicio_id,
		series_objetivo: series,
		reps_objetivo: reps,
		bloqueado: false,
		razon_bloqueo: null,
		fecha_bloqueo: null,
		fecha_revision: null,
		fecha_ultimo_uso,
	};
}

function estadoInicial(destino: Ejercicio, objetivo: Objetivo): EstadoEjercicio {
	const params = parametrosDeObjetivo(objetivo);
	const porTiempo = destino.medido_en === 'segundos';
	return estadoNuevo(
		destino.id,
		params.series_por_ejercicio,
		porTiempo ? params.seg_min : params.reps_min,
		null,
	);
}

export function cambiarHacia(
	destinoId: string | null,
	catalogo: Ejercicio[],
	objetivo: Objetivo,
	estados: readonly EstadoEjercicio[],
): ResultadoProgresion {
	if (destinoId === null) return { tipo: 'extremo' };
	const destino = catalogo.find((e) => e.id === destinoId);
	if (!destino) {
		// Referencia colgada del catálogo semilla: de facto es el extremo.
		return { tipo: 'extremo' };
	}
	const guardado = estados.find((e) => e.ejercicio_id === destino.id);
	return {
		tipo: 'cambio',
		destino,
		estado_nuevo: guardado ?? estadoInicial(destino, objetivo),
		variantes_actuales: { [idBaseDe(destino, catalogo)]: destino.id },
	};
}

export function progresar(
	ejercicio: Ejercicio,
	catalogo: Ejercicio[],
	objetivo: Objetivo,
	estados: readonly EstadoEjercicio[] = [],
): ResultadoProgresion {
	return cambiarHacia(ejercicio.progresion_id, catalogo, objetivo, estados);
}

// Espejo de progresar, siguiendo regresion_id.
export function retroceder(
	ejercicio: Ejercicio,
	catalogo: Ejercicio[],
	objetivo: Objetivo,
	estados: readonly EstadoEjercicio[] = [],
): ResultadoProgresion {
	return cambiarHacia(ejercicio.regresion_id, catalogo, objetivo, estados);
}

// Bajar a mano desde el detalle del ejercicio: mismo efecto que aceptar
// la sugerencia de bajar al cerrar la sesión.
export function bajarVariante(
	ejercicio: Ejercicio,
	catalogo: Ejercicio[],
	perfil: Perfil,
	estados: readonly EstadoEjercicio[] = [],
): ResultadoProgresion {
	return cambiarHacia(ejercicio.regresion_id, catalogo, perfil.objetivo, estados);
}
