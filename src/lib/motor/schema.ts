// Re-export desde motor/schema.ts (raíz) para que el código importe
// desde $lib/motor/schema sin rutas relativas largas.

import type { Ejercicio as EjercicioBase, SesionEnCurso as SesionEnCursoBase } from '../../../motor/schema.js';

export type Lados = 'por-serie' | 'por-repeticion';

export interface Ejercicio extends EjercicioBase {
	lados?: Lados;
}

// La duración de la sesión descuenta los huecos largos sin avanzar. La marca
// y el acumulado viven solo en memoria y en el respaldo, nunca en el historial.
export interface SesionEnCurso extends SesionEnCursoBase {
	ultimo_avance?: number;
	ausencia_ms?: number;
}

export type {
	Nivel,
	Objetivo,
	Split,
	Patron,
	SubpatronCore,
	TipoSesion,
	Zona,
	Perfil,
	AjusteDesbalance,
	DescripcionPropioceptiva,
	EjercicioPlanificado,
	EstadoEjercicio,
	SesionCompletada,
	EjercicioEjecutado,
	RegistroDolor,
	SchemaDB,
	IdRegla,
	DecisionSesion,
	DescansoAntes,
	UltimaSerie,
	VueltaAplicada,
} from '../../../motor/schema.js';

export const DIAS_POR_SEMANA = [2, 3, 4, 5] as const;
export const MINUTOS_POR_SESION = [20, 30, 45] as const;

export {
	NIVELES,
	OBJETIVOS,
	SPLITS,
	PATRONES,
	SUBPATRONES_CORE,
	TIPOS_SESION,
	ZONAS,
	REGLAS,
} from '../../../motor/schema.js';
