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
import { GRUPOS_AYUDA, TEMAS_AYUDA } from './ayuda';
import { configuracion } from './configuracion';
import {
	formatearCantidad,
	formatearDias,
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

	ayuda: {
		titulo: 'Ayuda',
		noEncontradoTitulo: 'Tema no encontrado',
		noEncontradoTexto:
			'Ese tema no existe. Vuelve a la Ayuda y elige un tema de la lista.',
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
		extremoDificil: 'Ya estás en la variante más difícil de esta cadena.',
		extremoFacil: 'Ya estás en la variante más fácil de esta cadena.',
		confirmarCambio: (nombre: string) =>
			`Pasar a ${nombre}. El cambio se aplica desde la próxima sesión; la de hoy sigue igual.`,
		cambioHecho: (nombre: string) => `${nombre} entra en tu próxima sesión.`,
		nivelDeEjercicio: (nivel: string, bloqueado: boolean) =>
			`Nivel ${nivel}${bloqueado ? ', bloqueado por dolor' : ''}`,
		// Segunda línea cuando el perfil deja el ejercicio fuera: la
		// causa visible y leible por el lector.
		fueraPorAnclaje: 'No entra en tu plan: necesita barra o anclaje',
		fueraPorDolor: (zonas: string) => `No entra en tu plan: carga ${zonas}`,
		// Las frases compuestas viven enteras acá: el lector las recorre
		// de corrido, y partidas nadie puede revisar cómo suenan.
		lineaNivel: (patron: string, nivel: Nivel) => `${patron}, nivel ${nivel}`,
		bloqueadoPorDolor: (razon: string | null) =>
			razon
				? `Este ejercicio está bloqueado por dolor (${razon.toLowerCase()}).`
				: 'Este ejercicio está bloqueado por dolor.',
		fraseRevision: (fecha: string) => `La aplicación te pregunta si mejoró el ${fecha}.`,
		anuncioReactivado: (nombre: string) => `${nombre} habilitado de nuevo`,
		// Reactivación de un ejercicio bloqueado por dolor.
		botonReactivar: 'Reactivar ahora',
		tituloReactivar: 'Reactivar ejercicio',
		confirmarReactivar: 'Vuelve a aparecer en tus sesiones. ¿Confirmas?',
		botonRehabilitar: 'Sí, rehabilitar',
		cancelar: 'Cancelar',
		botonConfirmarCambio: 'Confirmar el cambio',
		// Respaldo del título cuando el id no está en el catálogo.
		tituloRespaldo: 'Ejercicio',
		tituloNoEncontrado: 'Ejercicio no encontrado',
		textoNoEncontrado: 'El ejercicio que pediste no está en el catálogo.',
	},

	progreso: {
		titulo: 'Progreso',
		cargando: 'Cargando...',
		// Racha, sesiones y mejor racha: "Tu mejor racha: N" usa
		// formatearSemanas para que no se lea "1 semanas".
		llevasRacha: (n: number) =>
			`Llevas ${formatearSemanas(n)} seguidas entrenando`,
		mejorRacha: (n: number) => `Tu mejor racha: ${formatearSemanas(n)}`,
		completaste: (n: number) => `Completaste ${n} ${n === 1 ? 'sesión' : 'sesiones'}`,
		mejorRachaTitulo: 'Mejor racha',
		sesionesTitulo: 'Sesiones',
		historialTitulo: 'Historial de sesiones',
		eventosDolorTitulo: 'Eventos de dolor',
		botonIniciarPrimeraSesion: 'Empezar primera sesión',
		eventoZonas: (detalle: string) => `Zonas: ${detalle}`,
		eventoEstado: (detalle: string) => `Estado: ${detalle}`,
		// Fallback cuando el evento de dolor no registró zonas.
		sinDetalle: 'sin detalle',
		// Estados visibles de un evento de dolor en el historial.
		estadoBloqueado: 'Bloqueado',
		estadoResuelto: 'Resuelto',
		sinEventosDolor: 'No hay eventos de dolor registrados.',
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
		// Línea de un ejercicio del historial. Los valores llegan ya
		// unidos con ", " desde la ruta; sin unidad (no siempre son
		// repeticiones, hay segundos).
		lineaHistorial: (nombre: string, hechas: number, planificadas: number, valores: string) =>
			`${nombre}: ${hechas} de ${planificadas} series. Cada serie: ${valores}`,
		// Estados vacíos del contrato de voz: impersonal y tuteo.
		sinRacha: 'Todavía no tienes racha. Empieza esta semana.',
		sinSesiones: 'Todavía no tienes sesiones. Empieza la primera. Así empieza tu racha.',
	},

	inicio: {
		// El sufijo con el nombre lo arma la ruta; el módulo solo compone.
		titulo: (sufijo: string) => `Tu entrenamiento${sufijo}`,
		cargando: 'Cargando...',
		botonEmpezarEntrenamiento: 'Empezar entrenamiento',
		// Con una sesión guardada, el botón dice a dónde lleva: seguir.
		botonEmpezarEntrenamientoSesion: 'Continuar sesión',
		botonCompletarRegistro: 'Completar el registro',
		// Card del bloqueo por dolor.
		ejercicioBloqueadoTitulo: 'Ejercicio bloqueado',
		bloqueado: (ejercicio: string, zona: string) =>
			`Hace 28 días se bloqueó ${ejercicio} por molestia en ${zona}. ¿Cómo está esa zona ahora?`,
		zonaSinDetalle: 'alguna zona',
		botonSinDolor: 'Sin dolor',
		botonSigueMolestando: 'Sigue molestando',
		botonLoDecidoMasTarde: 'Más tarde',
		atencionTitulo: 'Atención',
		atencionTexto: 'Si el dolor sigue, consulta al médico antes de volver a entrenar.',
		proximaSesionTitulo: 'Tu próxima sesión',
		proximaSesionResumen: (tipo: string, ejercicios: number, duracionSegundos: number) =>
			`${tipo}, ${ejercicios} ${ejercicios === 1 ? 'ejercicio' : 'ejercicios'}, ~${formatearTiempo(duracionSegundos)}`,
		patronesSinPool: (patrones: string) =>
			`Hoy no hay ejercicios de ${patrones} que no carguen una zona con dolor.`,
		progresoTitulo: 'Progreso',
		semanaSinEmpezar: 'Sin empezar',
		semana: (n: number) => `Semana ${n}`,
		sinRacha: (dias: string) => `Todavía no tienes racha. Entrena tus ${dias} esta semana.`,
		anuncioInicioListo: 'Inicio listo',
		anuncioEjercicioHabilitado: 'Ejercicio habilitado de nuevo',
		anuncioRevisionReprogramada:
			'Se reprogramó la revisión en 28 días. Si el dolor sigue, consulta al médico.',
		consejo: {
			titulo: 'Consejo',
		},
	},

	onboarding,

	configuracion,

	perfil: {
		titulo: 'Perfil',
		cargando: 'Cargando...',
		// Sin perfil la pantalla se reduce al botón de registro.
		sinPerfil: 'Completar el registro',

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
			imcCategoria: 'Categoría:',
			categoriaImc: (categoria: CategoriaImc) => CATEGORIA_IMC[categoria],
			imcFaltaPeso: 'No disponible. Carga tu peso para ver el IMC.',
			imcFaltaAltura: 'No disponible. Carga tu altura para ver el IMC.',
			imcFaltaAmbos: 'No disponible. Carga tu peso y tu altura para ver el IMC.',
			imcSalvedad:
				'El IMC es una razón entre tu peso y tu altura, un indicador general. No mide grasa corporal: su relación con la composición real cambia con la edad, la contextura y el origen.',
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
		avisoSalir: 'Toca atrás otra vez para salir',
		botonReintentar: 'Volver a intentar',
		tituloError: 'Error'
	},

	componentes: {
		cronometro: {
			empezar: 'Empezar a contar',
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
			eligeArchivo: 'Elige primero el archivo de exportación.',
			datosImportados: 'Datos importados',
			etiquetaArchivo: 'Archivo de exportación (.json)'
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
			referenciasPropioceptivas: 'Cómo notar que lo haces bien',
			erroresComunes: 'Errores comunes',
			clavesForma: 'Claves de forma y errores comunes'
		},
		progresoOnboarding: {
			pasoDe: (paso: number, total: number) => `Paso ${paso} de ${total}`
		}
	}
} as const;
