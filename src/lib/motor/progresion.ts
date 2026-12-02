// Progresión y regresión manual via progresion_id / regresion_id del
// catálogo. La UI lo invoca desde el detalle del ejercicio en Biblioteca.

import type { Ejercicio, EstadoEjercicio, Objetivo } from './schema.js';
import { parametrosDeObjetivo } from './reglas.js';

export type ResultadoProgresion =
	// Extremo de la cadena: la UI no cambia nada.
	| { tipo: 'extremo' }
	// Hay variante destino: la UI muestra su descripción y, al confirmar,
	// la db persiste estado_nuevo. El origen queda como está (ambos en el pool).
	| { tipo: 'cambio'; destino: Ejercicio; estado_nuevo: EstadoEjercicio };

function cambiarHacia(
	destinoId: string | null,
	catalogo: Ejercicio[],
	objetivo: Objetivo,
): ResultadoProgresion {
	if (destinoId === null) return { tipo: 'extremo' };
	const destino = catalogo.find((e) => e.id === destinoId);
	if (!destino) {
		// Referencia colgada del catálogo semilla: de facto es el extremo.
		return { tipo: 'extremo' };
	}
	const params = parametrosDeObjetivo(objetivo);
	// La variante nueva arranca en el piso del rango del objetivo, no en
	// sus reps_iniciales: el número viejo era de otro nivel de exigencia.
	const porTiempo = destino.medido_en === 'segundos';
	return {
		tipo: 'cambio',
		destino,
		estado_nuevo: {
			ejercicio_id: destino.id,
			series_objetivo: params.series_por_ejercicio,
			reps_objetivo: porTiempo ? params.seg_min : params.reps_min,
			bloqueado: false,
			razon_bloqueo: null,
			fecha_bloqueo: null,
			fecha_revision: null,
			fecha_ultimo_uso: null,
		},
	};
}

export function progresar(
	ejercicio: Ejercicio,
	catalogo: Ejercicio[],
	objetivo: Objetivo,
): ResultadoProgresion {
	return cambiarHacia(ejercicio.progresion_id, catalogo, objetivo);
}

// Espejo de progresar, siguiendo regresion_id.
export function retroceder(
	ejercicio: Ejercicio,
	catalogo: Ejercicio[],
	objetivo: Objetivo,
): ResultadoProgresion {
	return cambiarHacia(ejercicio.regresion_id, catalogo, objetivo);
}
