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

export interface VistaPrevia {
	tipo: TipoSesion;
	plan: EjercicioPlanificado[];
	// La UI avisa si algún patrón quedó sin ejercicios disponibles.
	patrones_sin_pool: Patron[];
	patrones_fuera_del_plan: Patron[];
	decisiones: DecisionSesion[];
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
	return {
		tipo,
		plan: generacion.plan,
		patrones_sin_pool: generacion.patrones_sin_pool,
		patrones_fuera_del_plan: generacion.patrones_fuera_del_plan,
		decisiones: generacion.decisiones,
	};
}
