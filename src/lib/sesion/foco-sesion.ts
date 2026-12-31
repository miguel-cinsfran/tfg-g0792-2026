// Qué control es la acción principal de la pantalla de la sesión, según el
// modo, la fase y lo que hace el piloto. Su única razón para cambiar es qué
// control es el principal en cada momento; el DOM y el foco los mueve la
// página.

import type { SesionEnCurso } from '$lib/motor/schema';
import type { ModoSesion } from './ajustes-sesion';
import type { Subvista } from './fases';

export type AccionFoco = 'pausar' | 'titulo' | 'serie' | 'corregir';

export type EntradaFoco = {
	modo: ModoSesion;
	subvista: Subvista;
	indiceSerie?: number;
	// El descanso corrige la serie sin cambiar de fase: esta acción distinta
	// hace que la regla vuelva a pedir foco al abrir y al cerrar la corrección.
	corrigiendo?: boolean;
};

// Pausar está en pantalla en el descanso y en todo el ejercicio del modo
// automático, también en el hueco entre la fase y la acción del piloto que
// se arma en el mismo ciclo.
export function mostrarPausa(entrada: EntradaFoco): boolean {
	if (entrada.modo === 'manual') return false;
	if (entrada.subvista === 'DESCANSO') return true;
	return entrada.subvista === 'EJERCICIO';
}

// null para las fases que manejan su propio foco (POST_SERIE, sustitución,
// cierre): la regla no las toca.
export function accionPrincipal(entrada: EntradaFoco): AccionFoco | null {
	if (entrada.corrigiendo) return 'corregir';
	if (entrada.subvista === 'DOLOR_ZONAS' || entrada.subvista === 'CAMBIO') return 'titulo';
	if (entrada.modo === 'manual') {
		if (entrada.subvista === 'EJERCICIO' && (entrada.indiceSerie ?? 0) > 0) return 'serie';
		return entrada.subvista === 'EJERCICIO' || entrada.subvista === 'DESCANSO' ? 'titulo' : null;
	}
	if (mostrarPausa(entrada)) return 'pausar';
	return null;
}

// Lo que la página le pasa a la regla: sin sesión (plan vacío o carga), el
// título, como antes de que existiera esta regla.
export function accionDePantalla(
	sesion: SesionEnCurso | null,
	subvista: Subvista,
	modo: ModoSesion,
	corrigiendo = false,
): AccionFoco | null {
	if (sesion === null) return 'titulo';
	return accionPrincipal({ modo, subvista, indiceSerie: sesion.indice_serie, corrigiendo });
}
