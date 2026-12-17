// Mensajes de la interfaz en la carpeta mensajes/: acá se edita lo que el
// lector pronuncia y los textos clave de la sesión, sin bucear en los
// componentes. Las entradas con parámetros son funciones que devuelven
// el texto final.
//
// Reglas: español neutro, sin siglas técnicas de cara al usuario (la
// palabra "RIR" está prohibida), números en cifras. Los mensajes de
// ERROR viven aparte, en lib/errores/mensajes.

import type { CategoriaImc } from '$lib/salud/imc';
import type { Nivel } from '$lib/motor/schema';
import type { Unidad } from './formato';
import { GRUPOS_AYUDA, TEMAS_AYUDA } from './ayuda';
import { configuracion } from './configuracion';
import { motivos } from './motivos';
import {
	enlistar,
	formatearCantidad,
	formatearDias,
	formatearLineaHistorial,
	formatearSemanas,
	formatearTiempo
} from './formato';
import { onboarding } from './onboarding';
import { sesion } from './sesion';

export { formatearCantidad, formatearDias, formatearSemanas, formatearTiempo };
export type { Unidad } from './formato';
export type { BloqueAyuda, GrupoAyuda, TemaAyuda } from './ayuda';

// Record y no cadena de ternarios: si mañana el cálculo del IMC gana una
// categoría, el compilador exige el texto en vez de devolver "normal".
const CATEGORIA_IMC: Record<CategoriaImc, string> = {
	bajo_peso: 'bajo peso',
	normal: 'normal',
	sobrepeso: 'sobrepeso',
	obesidad: 'obesidad',
};

/** Decimal con coma para lo visible (IMC). Intl con locale 'es' usa la
coma como separador (MDN: Intl.NumberFormat). */
const FORMATO_DECIMAL_ES = new Intl.NumberFormat('es', {
	minimumFractionDigits: 1,
	maximumFractionDigits: 1,
});

export const M = {
	sesion,

	motivos,

	ayuda: {
		titulo: 'Ayuda',
		autoria: 'Desarrollada por Miguel Ángel Insfrán Caballero',
		noEncontradoTitulo: 'Tema no encontrado',
		noEncontradoTexto:
			'Este tema no existe. Elige otro en la Ayuda.',
		grupos: GRUPOS_AYUDA,
		temas: TEMAS_AYUDA,
	},

	modal: {
		// Dos salidas del diálogo con nombres accesibles DISTINTOS: el
		// cierre del encabezado y el "Volver" del pie por defecto. Con
		// el mismo nombre, TalkBack no los distinguiría.
		cerrar: 'Cerrar',
		volver: 'Volver',
	},

	biblioteca: {
		titulo: 'Ejercicios',
		// Cambio de variante: vive en el detalle del ejercicio porque
		// afecta la PRÓXIMA sesión, no la de hoy.
		tituloVariantes: 'Cambiar de variante',
		botonVarianteDificil: 'Pasar a la variante más difícil desde la próxima sesión',
		botonVarianteFacil: 'Volver a la variante más fácil desde la próxima sesión',
		extremoDificil: 'Es la variante más difícil disponible.',
		extremoFacil: 'Es la variante más fácil disponible.',
		confirmarCambio: (nombre: string) =>
			`Cambiar a ${nombre}. El cambio se aplica desde la próxima sesión.`,
		cambioHecho: (nombre: string) => `${nombre} se incluye en tu próxima sesión.`,
		nivelDeEjercicio: (nivel: string, enPausa: boolean) =>
			`Nivel ${nivel}${enPausa ? ', en pausa por dolor' : ''}`,
		// El nombre accesible repite lo visible en el mismo orden; solo
		// baja la inicial de "nivel" porque va detrás de una coma.
		nombreFila: (nombre: string, visible: string) =>
			`${nombre}, ${visible.replace(/^Nivel /, 'nivel ')}`,
		// Segunda línea cuando el perfil deja el ejercicio fuera: la
		// causa visible y leible por el lector.
		fueraPorAnclaje: 'No incluido en tu plan: requiere barra o anclaje',
		fueraPorDolor: (zonas: string) => `No incluido en tu plan: involucra ${zonas}`,
		// Las frases compuestas viven enteras acá: el lector las recorre
		// de corrido, y partidas nadie puede revisar cómo suenan.
		lineaNivel: (patron: string, nivel: Nivel) => `${patron}, nivel ${nivel}`,
		bloqueadoPorDolor: (razon: string | null) =>
			razon
				? `Este ejercicio está en pausa por dolor (${razon.toLowerCase()}).`
				: 'Este ejercicio está en pausa por dolor.',
		fraseRevision: (fecha: string) => `Fecha de revisión: ${fecha}.`,
		anuncioReactivado: (nombre: string) => `${nombre} reactivado`,
		// Reactivación de un ejercicio bloqueado por dolor.
		botonReactivar: 'Reactivar ahora',
		tituloReactivar: 'Reactivar ejercicio',
		confirmarReactivar: 'El ejercicio vuelve a incluirse en tus sesiones.',
		botonRehabilitar: 'Sí, reactivar',
		cancelar: 'Cancelar',
		botonConfirmarCambio: 'Confirmar cambio',
		// Respaldo del título cuando el id no está en el catálogo.
		tituloRespaldo: 'Ejercicio',
		tituloNoEncontrado: 'Ejercicio no encontrado',
		textoNoEncontrado: 'Este ejercicio no está en el catálogo.',
	},

	progreso: {
		titulo: 'Progreso',
		cargando: 'Cargando…',
		// Racha, sesiones y mejor racha: "Tu mejor racha: N" usa
		// formatearSemanas para que no se lea "1 semanas".
		llevasRacha: (n: number) =>
			`Racha actual: ${formatearSemanas(n)}`,
		mejorRacha: (n: number) => `Tu mejor racha: ${formatearSemanas(n)}`,
		completaste: (n: number) => `Sesiones completadas: ${n}`,
		historialTitulo: 'Historial de sesiones',
		reportesDolorTitulo: 'Reportes de dolor',
		botonIniciarPrimeraSesion: 'Iniciar primera sesión',
		// Un reporte se lee entero en una parada. Sin zonas no hay dos
		// puntos ni texto de respaldo.
		reporteDolor: (fecha: string, nombre: string, zonas: string[], enPausa: boolean) => {
			const detalle = zonas.length > 0 ? `: ${enlistar(zonas)}` : '';
			return `${fecha}, ${nombre}${detalle}. ${enPausa ? 'En pausa.' : 'Reactivado.'}`;
		},
		// La duración pasa por formatearTiempo para que no se lea
		// "1 minutos", y el verbo de la cancelación es el mismo que usan
		// el anuncio y el encabezado del cierre de sesión.
		resumenSesionHistorial: (
			fecha: string,
			tipo: string,
			minutos: number,
			canceladaPorDolor: boolean
		) =>
			`${fecha}, ${tipo}, ${formatearTiempo(minutos * 60)}${canceladaPorDolor ? ', interrumpida por dolor' : ''}`,
		// Reemplazo cuando un ejercicio del historial dejó de estar en el
		// catálogo: el id técnico ('ej-001-...') se deletrea sin sentido
		// en lector de pantalla.
		ejercicioNoDisponible: 'Ejercicio no disponible',
		// La unidad llega de medido_en; null es un ejercicio que ya no
		// está en el catálogo, al que no se le puede atribuir unidad.
		lineaHistorial: (
			nombre: string,
			planificadas: number,
			completadas: number,
			reps: number[],
			unidad: Unidad | null
		) => formatearLineaHistorial(nombre, planificadas, completadas, reps, unidad),
		// Estados vacíos del contrato de voz: impersonal y tuteo.
		sinRacha: 'Todavía no tienes racha.',
		sinSesiones: 'Todavía no tienes sesiones.',
	},

	inicio: {
		// El sufijo con el nombre lo arma la ruta; el módulo solo compone.
		titulo: (sufijo: string) => `Tu entrenamiento${sufijo}`,
		cargando: 'Cargando…',
		botonEmpezarEntrenamiento: 'Iniciar entrenamiento',
		// Con una sesión guardada, el botón dice a dónde lleva: reanudar.
		botonEmpezarEntrenamientoSesion: 'Reanudar sesión',
		botonCompletarRegistro: 'Completar registro',
		// Card del ejercicio en pausa por dolor.
		ejercicioEnPausaTitulo: '¿El dolor continúa?',
		enPausa: (zona: string, ejercicio: string) =>
			`Hace 28 días reportaste dolor en ${zona} con ${ejercicio}.`,
		zonaSinDetalle: 'alguna zona',
		botonSinDolor: 'Sin dolor',
		botonSigueMolestando: 'El dolor continúa',
		botonLoDecidoMasTarde: 'Más tarde',
		atencionTitulo: 'Atención',
		atencionTexto: 'Si el dolor continúa, consulta a un médico antes de volver a entrenar.',
		proximaSesionTitulo: 'Tu próxima sesión',
		proximaSesionResumen: (tipo: string, ejercicios: number, duracionSegundos: number) =>
			`${tipo}, ${ejercicios} ${ejercicios === 1 ? 'ejercicio' : 'ejercicios'}, unos ${formatearTiempo(duracionSegundos)}`,
		patronesSinPool: (patrones: string) =>
			`Hoy no hay ejercicios de ${patrones} compatibles con tus zonas con dolor.`,
		progresoTitulo: 'Progreso',
		progresoResumen: (semana: number, hechas: number, meta: number) =>
			`Semana ${semana}. Entrenaste ${hechas} de ${formatearDias(meta)}.`,
		racha: (n: number) => `Racha: ${formatearSemanas(n)}`,
		anuncioEjercicioHabilitado: 'Ejercicio reactivado',
		anuncioRevisionReprogramada:
			'La pausa se extendió 28 días. Si el dolor continúa, consulta a un médico.',
		consejo: {
			titulo: 'Consejo',
		},
	},

	onboarding,

	configuracion,

	perfil: {
		titulo: 'Perfil',
		cargando: 'Cargando…',
		// Sin perfil la pantalla se reduce al botón de registro.
		sinPerfil: 'Completar registro',

		resumen: {
			tuPlan: 'Tu plan',
			nombre: 'Nombre:',
			objetivo: 'Objetivo:',
			diasSemana: (n: number) => `Días por semana: ${n}`,
			duracion: (minutos: number) => `Duración: ${formatearTiempo(minutos * 60)}`,
			nivel: 'Nivel:',
			equipo: (tieneAnclaje: boolean) =>
				tieneAnclaje ? 'Equipo: con barra o anclaje' : 'Equipo: sin barra ni anclaje',
			zonasDolor: (zonas: string) => `Zonas con dolor: ${zonas}`,
			zonasDolorNinguna: 'Zonas con dolor: ninguna',
			imcTitulo: 'Índice de masa corporal',
			imcValor: (valor: number) => FORMATO_DECIMAL_ES.format(valor),
			categoriaImc: (categoria: CategoriaImc) => CATEGORIA_IMC[categoria],
			imcFaltaPeso: 'No disponible. Ingresa tu peso para ver el IMC.',
			imcFaltaAltura: 'No disponible. Ingresa tu altura para ver el IMC.',
			imcFaltaAmbos: 'No disponible. Ingresa tu peso y tu altura para ver el IMC.',
			imcSalvedad: 'Es un indicador general y no mide la grasa corporal.',
			fueraPorDolor: 'Tu plan no incluye los ejercicios que involucran esas zonas.',
			botonConfiguracion: 'Configuración'
		}
	},

	navegacion: {
		// Pestañas de la barra inferior y su nombre accesible.
		inicio: 'Inicio',
		ejercicios: 'Ejercicios',
		progreso: 'Progreso',
		perfil: 'Perfil',
		// Sufijo del aria-label de la pestaña activa: "Inicio seleccionada".
		seleccionada: ' seleccionada',
		navegacionPrincipal: 'Navegación principal',
		pestania: 'pestaña',
		// Aviso del doble atrás y pantalla de error fatal del layout.
		avisoSalir: 'Toca Atrás otra vez para salir',
		botonReintentar: 'Reintentar',
		tituloError: 'Error',
		tituloNoEncontrada: 'Esta pantalla no existe',
		tituloErrorRuta: 'Se produjo un error',
		textoErrorRuta: 'Vuelve a Inicio e inténtalo de nuevo.',
		botonVolverAlInicio: 'Volver al inicio'
	},

	componentes: {
		cronometro: {
			empezar: 'Iniciar',
			detener: 'Detener',
			// Cuenta atrás previa al conteo: 5 s para ponerse en posición.
			cancelar: 'Cancelar',
			ya: 'Ya',
			cuentaAtras: (n: number) => `Ponte en posición: ${n}`,
			// El tiempo ya viene formateado (formatearTiempo en el
			// componente): acá vive solo el prefijo del anuncio.
			tiempo: (tiempo: string) => `Tiempo: ${tiempo}`
		},
		temporizador: {
			descanso: 'Descanso',
			// Singular con una sola unidad: el tiempo llega formateado y empieza con "1 ".
			faltan: (tiempo: string) => `${tiempo.startsWith('1 ') ? 'Falta' : 'Faltan'} ${tiempo}`,
			// La línea visible del conteo: etiqueta más los segundos
			// que restan, tal como se lee (sin pasar por formatearTiempo,
			// que cambia el texto a partir del minuto).
			contador: (etiqueta: string, restantes: number) =>
				`${etiqueta}: ${restantes} segundos`
		},
		contadorReps: {
			grupoRepeticiones: 'Repeticiones',
			grupoSegundos: 'Segundos',
			grupoPorcentaje: 'Porcentaje',
			restarSegundo: 'Restar un segundo',
			sumarSegundo: 'Sumar un segundo',
			restarCincoPorCiento: 'Restar cinco por ciento',
			sumarCincoPorCiento: 'Sumar cinco por ciento',
			quitarRepeticion: 'Quitar una repetición',
			agregarRepeticion: 'Agregar una repetición',
			anuncioPorCiento: (n: number) => `${n} por ciento`,
			anuncioCantidad: (valor: number, unidad: string) => `${valor} ${unidad}`
		},
		importarRespaldo: {
			etiquetaBoton: 'Importar y reemplazar tus datos',
			eligeArchivo: 'Elige el archivo de la copia de seguridad.',
			datosImportados: 'Datos importados',
			etiquetaArchivo: 'Copia de seguridad (.json)'
		},
		botonVolver: {
			atras: 'Atrás'
		},
		barraAccion: {
			accionesPantalla: 'Acciones de la pantalla'
		},
		descripcionEjercicio: {
			posicionInicial: 'Posición inicial',
			ejecucion: 'Ejecución',
			referenciasPropioceptivas: 'Cómo comprobar la postura',
			erroresComunes: 'Errores comunes',
			clavesForma: 'Postura y errores comunes'
		},
		progresoOnboarding: {
			pasoDe: (paso: number, total: number) => `Paso ${paso} de ${total}`
		}
	}
} as const;
