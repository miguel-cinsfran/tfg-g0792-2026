// Modelo de Datos del MVP
//
// Esquema completo de los almacenes IndexedDB.
// Es la fuente de verdad única del schema. Sustituye al motor-biomecanico-00-schema.md.
//
// Solo almacenes del MVP. Panteon, paquetes de sonido, trofeos
// y todo lo relacionado con gamificación avanzada se añade cuando
// se implemente (v1.3).

// ============================================================
// Tipos compartidos
// ============================================================
//
// Las uniones de strings literales se exportan como constantes `as const`
// con el tipo derivado por `(typeof X)[number]`. Esto permite que los
// schemas Zod (ver src/lib/catalogo/schema.ts y src/lib/importar/schema.ts)
// reusen la lista de valores con `z.enum(VALORES)` sin duplicar los
// strings literales. Una sola fuente, imposible desincronizar.
// Justificacion completa: docs/arquitectura.md ADR-0003.

export const NIVELES = ["principiante", "intermedio", "avanzado"] as const;
export type Nivel = (typeof NIVELES)[number];

export const OBJETIVOS = ["fuerza", "hipertrofia", "resistencia"] as const;
export type Objetivo = (typeof OBJETIVOS)[number];

export const SPLITS = ["FULL_BODY", "UPPER_LOWER"] as const;
export type Split = (typeof SPLITS)[number];

export const PATRONES = ["PUSH_H", "PUSH_V", "PULL_H", "PULL_V", "SQUAT", "HINGE", "UNILATERAL", "CORE"] as const;
export type Patron = (typeof PATRONES)[number];

export const SUBPATRONES_CORE = ["ANTI_EXTENSION", "ANTI_ROTATION", "FLEXION", "ROTATION"] as const;
export type SubpatronCore = (typeof SUBPATRONES_CORE)[number];

export const TIPOS_SESION = ["FULL_BODY", "UPPER", "LOWER"] as const;
export type TipoSesion = (typeof TIPOS_SESION)[number];

// Descanso que precede a la serie que viene: corto dentro de una vuelta,
// del objetivo al cerrarla. 'ninguno' solo precede a la primera serie.
export type DescansoAntes = "transicion" | "vuelta" | "ninguno";

// La serie recién registrada, antes de mover los índices a la que viene.
export interface UltimaSerie {
  indice_ejercicio: number;
  indice_serie: number;
}

export const ZONAS = ["hombros", "codos", "muñecas", "lumbar", "rodillas", "tobillos", "cuello", "cadera"] as const;
export type Zona = (typeof ZONAS)[number];

// Identificadores del catálogo de reglas (static/data/reglas.json). Una
// sola fuente: la lista la consume el catálogo y los tipos de motivos.
export const REGLAS = [
	"R-NIV-01", "R-NIV-02", "R-NIV-03", "R-NIV-04",
	"R-DIV-01", "R-DIV-02", "R-DIV-03", "R-DIV-04", "R-DIV-05",
	"R-ELE-01", "R-ELE-02", "R-ELE-03", "R-ELE-04", "R-ELE-05", "R-ELE-06", "R-ELE-07", "R-ELE-08", "R-ELE-09", "R-ELE-10", "R-ELE-11",
	"R-ORD-01",
	"R-SEL-01", "R-SEL-02", "R-SEL-03", "R-SEL-04", "R-SEL-05", "R-SEL-06", "R-SEL-07", "R-SEL-08", "R-SEL-09", "R-SEL-10",
	"R-CAN-01", "R-CAN-02", "R-CAN-03", "R-CAN-04", "R-CAN-05", "R-CAN-06", "R-CAN-07", "R-CAN-08",
	"R-TIE-01", "R-TIE-02", "R-TIE-03",
	"R-DOL-01", "R-DOL-02", "R-DOL-03", "R-DOL-04", "R-DOL-05", "R-DOL-06",
	"R-PRO-01", "R-PRO-02", "R-PRO-03", "R-PRO-04", "R-PRO-05", "R-PRO-06", "R-PRO-07", "R-PRO-08", "R-PRO-09",
	"R-RAC-01", "R-RAC-02", "R-RAC-03",
] as const;
export type IdRegla = (typeof REGLAS)[number];

// Una decisión de la sesión: la regla y, cuando deja fuera un lugar de
// la plantilla, el patrón de ese lugar.
export interface DecisionSesion {
	regla: IdRegla;
	patron?: Patron;
}

// ============================================================
// Almacén: Perfil (singleton, id = 1)
// ============================================================

export interface Perfil {
  id: 1;
  nombre: string;
  anio_nacimiento: number;
  peso_kg?: number;
  altura_cm?: number;

  disclaimer_aceptado: boolean;
  fecha_aceptacion_disclaimer: number;

  objetivo: Objetivo;
  nivel_experiencia: Nivel;
  evaluacion_por_patron: Record<"PUSH" | "PULL" | "LEGS" | "CORE", Nivel>;
  // Resultado de cada prueba hecha en el registro: repeticiones, o
  // segundos en CORE. Una prueba omitida no deja clave.
  resultados_prueba?: Partial<Record<"PUSH" | "PULL" | "LEGS" | "CORE", number>>;
  // Grupos cuya prueba dio 0: entrenan desde la base de cada cadena
  // (ejercicios sin regresion_id). Ausente en perfiles viejos = [].
  grupos_desde_base?: ("PUSH" | "PULL" | "LEGS" | "CORE")[];

  // Variante actual de cada cadena, por id del ejercicio base. Ausente en
  // perfiles guardados antes de que existiera: se rellena al abrir la app.
  variantes_actuales?: Record<string, string>;

  // Ids base de los movimientos que la persona dejó fuera del plan. Ausente
  // en perfiles viejos equivale a vacío; un id fuera del catálogo se ignora.
  movimientos_fuera?: string[];

  // Solo se compensa el patrón más débil. Si hay más de uno débil,
  // se toma el de mayor diferencia con el nivel global.
  ajuste_desbalance_activo: AjusteDesbalance | null;

  fecha_evaluacion: number;

  dias_semana: number;        // 2 a 5
  duracion_sesion_min: number; // 20, 30 o 45
  split: Split;

  zonas_dolor_preexistente: Zona[];
  // Barra o anclaje de suspensión para el patrón de tracción.
  tiene_anclaje: boolean;

  fecha_primera_sesion: number | null;
}

export interface AjusteDesbalance {
  patron: "PUSH" | "PULL" | "LEGS" | "CORE";
  porcentaje: number;        // ver RULE-DESB-PORCENTAJE
  fecha_inicio: number;
  fecha_revision: number;     // fecha_inicio + RULE-DESB-DURACION-SEMANAS
}

// ============================================================
// Almacén: Ejercicios (catálogo inmutable)
// ============================================================

export interface Ejercicio {
  id: string;                // slug estable del catálogo, ej. "ej-001-push-h-flexion-pared"
  nombre: string;
  patron: Patron;
  subpatron?: SubpatronCore; // solo para CORE
  nivel_requerido: Nivel;
  zonas_involucradas: Zona[];
  // Solo tracción (PULL_H y PULL_V) pide barra o anclaje.
  requiere_anclaje: boolean;

  reps_iniciales: number;    // cuando el usuario llega a esta variante por primera vez

  // Unidad de medida del ejercicio. Ausente = 'repeticiones'. Para
  // 'segundos' (isométricos: planchas, dead hang, hollow) los campos
  // reps_* de todo el sistema cuentan segundos sostenidos; el motor es
  // agnóstico a la unidad, solo la UI cambia cronómetro y rótulos.
  medido_en?: 'repeticiones' | 'segundos';

  // Cadena de progresión lineal: cada ejercicio apunta al siguiente y al anterior.
  // null si es el extremo de la cadena.
  progresion_id: string | null;
  regresion_id: string | null;

  // Sustituciones seguras: mapa zona -> id de ejercicio alternativo
  // que no involucra esa zona.
  sustituciones: Partial<Record<Zona, string>>;

  // Contenido descriptivo accesible. Cada campo es una lista de pasos
  // o claves cortas; la UI los presenta como listas nativas.
  descripcion: DescripcionPropioceptiva;
}

export interface DescripcionPropioceptiva {
  posicion_inicial: string[];
  ejecucion: string[];
  referencias_propioceptivas: string[];
  errores_comunes: string[];
}

// ============================================================
// Sesión en curso: plan generado por ALG-04
// ============================================================
// EjercicioPlanificado es lo que devuelve `generarSesion` (ALG-04)
// y lo que consume el store `lib/stores/sesion.svelte.ts` (ADR-0007)
// como entrada para crear la sesión en memoria. No se persiste como
// tal; se transforma en `EjercicioEjecutado` al cerrar la sesión.
// Justificacion: docs/arquitectura.md ADR-0007.

export interface EjercicioPlanificado {
  ejercicio_id: string;
  series: number;
  reps_objetivo: number;
  rir_objetivo: number;
  descanso_segundos: number;
  // Reglas que eligieron el ejercicio, fijaron su cantidad y, si hubo
  // recorte, le bajaron las series. Ausente en planes guardados antes.
  motivos?: IdRegla[];
  // Bloque al que pertenece en la sesión, desde 0 y consecutivo en el
  // orden del plan. Ausente en planes guardados antes: se ejecuta como
  // un bloque por ejercicio.
  bloque?: number;
  // Duración del descanso corto entre los ejercicios de un bloque. Ausente
  // en planes guardados antes: se usa el valor por defecto del objetivo.
  transicion_segundos?: number;
}

// ============================================================
// Sesión en curso: estado volátil del flujo F-03 (ADR-0007)
// ============================================================
// Vive solo en memoria, dentro del store lib/stores/sesion.svelte.ts.
// NO se persiste: si el usuario recarga, se pierde (contrato explícito
// del MVP, ADR-0007 regla 3). Al terminar (completa o cancelada por
// dolor) se convierte en SesionCompletada via cerrarSesionEnCurso
// (src/lib/motor/cierre.ts), que también devuelve los EstadoEjercicio
// actualizados para que la capa db los persista juntos.

// Vuelta tras una pausa larga: porcentaje aplicado y cantidades completas
// por id, para no guardar la cantidad reducida como estado del ejercicio.
export interface VueltaAplicada {
  porcentaje: number;
  cantidades: Record<string, number>;
}

export interface SesionEnCurso {
  tipo: TipoSesion;
  fecha_inicio: number;

  // Plan generado por ALG-04. Una sustitución por dolor (ALG-06)
  // reemplaza la entrada del ejercicio actual por la del sustituto.
  plan: EjercicioPlanificado[];

  indice_ejercicio: number;  // posición del ejercicio actual en plan, desde 0
  indice_serie: number;      // serie en curso del ejercicio actual, desde 0

  // Resultados acumulados: una entrada por ejercicio iniciado, en el
  // orden del plan. Se completa serie a serie (ALG-05).
  ejecutados: EjercicioEjecutado[];

  cancelada_por_dolor: boolean;

  // Reglas que fijaron el tipo y explican los lugares sin plan.
  decisiones?: DecisionSesion[];

  // Índices del plan que la persona omitió. El orden de la sesión los
  // salta al buscar la serie siguiente.
  omitidos?: number[];

  // Serie recién registrada y descanso que precede a la siguiente. Los dos
  // nacen al completar una serie; ausentes en sesiones guardadas antes.
  ultima_serie?: UltimaSerie;
  descanso_pendiente?: DescansoAntes;

  vuelta?: VueltaAplicada;
}

// ============================================================
// Almacén: Estado de Ejercicios (estado actual por ejercicio)
// ============================================================

export interface EstadoEjercicio {
  ejercicio_id: string;
  series_objetivo: number;
  reps_objetivo: number;
  bloqueado: boolean;
  razon_bloqueo: string | null;
  fecha_bloqueo: number | null;
  fecha_revision: number | null;
  fecha_ultimo_uso: number | null;

  // Reintroducción gradual post-dolor (ALG-08). null = no está en
  // reintroducción (volumen normal). N > 0 = quedan N sesiones a volumen
  // reducido (RULE-DOLOR-REINTRO-PORCENTAJE) antes de volver al completo;
  // se decrementa cada sesión en que el ejercicio se usa, hasta llegar a 0
  // (que se normaliza a null). Los EstadoEjercicio previos a esta versión no
  // tienen el campo: tratar `undefined` igual que `null`.
  reintroduccion_sesiones_restantes?: number | null;
}

// ============================================================
// Almacén: Sesiones Completadas (historial inmutable)
// ============================================================

export interface SesionCompletada {
  id: string;                // UUID
  fecha: number;
  tipo: TipoSesion;
  ejercicios: EjercicioEjecutado[];
  duracion_minutos: number;
  cancelada_por_dolor: boolean;
  decisiones?: DecisionSesion[];
}

export interface EjercicioEjecutado {
  ejercicio_id: string;
  series_planificadas: number;
  series_completadas: number;
  reps_planificadas: number;
  reps_reales: number[];     // una entrada por serie completada
  // Una entrada por serie completada. null = en esa serie no se preguntó
  // el esfuerzo (la pregunta sale solo en la sesión de chequeo semanal,
  // última serie de cada ejercicio; ver src/lib/motor/chequeo.ts).
  rir_declarado: (number | null)[];
  // Si hubo reporte de dolor durante este ejercicio, las zonas reportadas.
  // Lista vacía si no hubo. El registro completo del evento (con fecha,
  // estado bloqueado/resuelto, etc.) vive en historial_dolor.
  zonas_dolor_reportadas: Zona[];
  // Las mismas reglas del ejercicio planificado. Ausente en registros
  // guardados antes de que existiera la trazabilidad.
  motivos?: IdRegla[];
}

// ============================================================
// Almacén: Historial de Dolor (registro inmutable)
// ============================================================

export interface RegistroDolor {
  id: string;
  ejercicio_id: string;
  zonas: Zona[];
  fecha: number;
  estado: "bloqueado" | "resuelto";
}

// ============================================================
// Resumen de almacenes Dexie
// ============================================================
// CUATRO almacenes. El catálogo de ejercicios NO es un almacén Dexie:
// vive en static/data/catalogo.json y se carga en memoria al iniciar
// la app. Decisión tomada para mantener una sola fuente de verdad del
// contenido (el JSON) y evitar desincronización al actualizar la app.
// Los IDs de ejercicios que aparecen en EstadoEjercicio, EjercicioEjecutado
// y RegistroDolor son referencias al catálogo en memoria, resueltas en
// código (no son foreign keys de Dexie).

export interface SchemaDB {
  perfil: Perfil;             // un solo registro con id=1
  estado_ejercicios: EstadoEjercicio;
  sesiones: SesionCompletada;
  historial_dolor: RegistroDolor;
}

// Los índices que Dexie necesita:
// perfil:           id (siempre 1)
// estado_ejercicios: ejercicio_id, bloqueado
// sesiones:         id, fecha
// historial_dolor:  id, ejercicio_id, fecha
