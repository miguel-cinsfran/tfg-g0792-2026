// Re-export desde motor/schema.ts (raíz) para que el código importe
// desde $lib/motor/schema sin rutas relativas largas.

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
	Ejercicio,
	DescripcionPropioceptiva,
	EjercicioPlanificado,
	SesionEnCurso,
	EstadoEjercicio,
	SesionCompletada,
	EjercicioEjecutado,
	RegistroDolor,
	SchemaDB,
	IdRegla,
	DecisionSesion,
} from '../../../motor/schema.js';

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
