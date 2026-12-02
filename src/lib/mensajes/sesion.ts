// Textos de la sesión de entrenamiento.
import { formatearCantidad, formatearDias, formatearSemanas, formatearTiempo } from './formato';
import type { Unidad } from './formato';

export const sesion = {
	botonSerieTerminada: 'Terminar serie',
	botonContinuar: 'Continuar',
	botonComoHacer: 'Cómo se hace',
	botonReportarDolor: 'Reportar dolor',
	botonSaltarDescanso: 'Saltar descanso',
	// Solo "Empezar": el final es automatico, no hay "Parar".
	sostenerEmpezar: 'Empezar',
	sostenerEtiqueta: 'Sosteniendo',

	confirmacionPostSerie: (valor: number, unidad: Unidad) =>
		`Registrado: ${formatearCantidad(valor, unidad)}.`,
	botonAjustarReps: 'Corregir cantidad',
	anuncioSiguienteSerie: (s: number, total: number, nombre: string) =>
		`Serie ${s} de ${total} de ${nombre}.`,
	// Se anuncia al reanudar una sesión que quedó en el descanso: la
	// app se cerró mientras corría y el descanso ya concluyó.
	tiempoDescansoConcluido: 'Tiempo de descanso concluido',

	tituloReanudar: 'Tienes una sesión sin terminar',
	textoReanudar:
		'La sesión se guardó. Puedes seguir donde estabas o empezar una nueva.',
	botonReanudar: 'Seguir donde estabas',
	botonEmpezarDeNuevo: 'Empezar una sesión nueva',
	anuncioReanudada: 'Sesión retomada',

	// Terminar la sesión antes de su final: con series hechas se
	// cierra por el camino normal; sin ellas se descarta sin
	// guardar nada, a propósito.
	botonTerminarSesion: 'Terminar la sesión',
	tituloTerminarSesion: '¿Terminar la sesión ahora?',
	textoTerminarConSeries:
		'Se guarda lo que hiciste hasta aquí y la sesión queda cerrada.',
	textoTerminarSinSeries:
		'Todavía no completaste ninguna serie, así que no se guarda nada.',
	botonConfirmarTerminar: 'Sí, terminar',
	botonSeguirEntrenando: 'Seguir entrenando',
	anuncioSesionDescartada: 'Sesión descartada. No se guardó nada.',

	avisoChequeo:
		'Hoy corresponde la revisión semanal. Al terminar cada ejercicio hay una pregunta corta sobre el esfuerzo. Con esa respuesta se ajusta tu plan.',
	anuncioPatronesSinPool: 'Hoy no hay ejercicios para algunos patrones',

	progresoEjercicio: (n: number, total: number) => `Ejercicio ${n} de ${total}`,
	progresoSerie: (s: number, total: number) => `Serie ${s} de ${total}`,
	objetivo: (cantidad: number, unidad: Unidad, margen: number) => {
		// El margen RIR no aplica a segundos: en un sostener no se
		// mide "reserva", se sostiene lo objetivo.
		if (unidad === 'segundos') {
			return `Sostén ${formatearCantidad(cantidad, unidad)}.`;
		}
		return `Objetivo: ${formatearCantidad(cantidad, unidad)}. No vayas al límite: termina como si pudieras hacer ${margen} más.`;
	},

	tituloPostSerie: (s: number, total: number) => `Serie ${s} de ${total} terminada`,
	preguntaEsfuerzo: (unidad: Unidad) =>
		unidad === 'segundos'
			? 'Para ajustar tu plan: ¿cuánto más habrías podido sostener?'
			: 'Para ajustar tu plan: ¿cuántas más habrías podido hacer?',
	esfuerzoMuchas: (unidad: Unidad) => (unidad === 'segundos' ? 'Mucho más' : 'Muchas más'),
	esfuerzoAlgunas: (unidad: Unidad) => (unidad === 'segundos' ? 'Bastante más' : 'Algunas más'),
	esfuerzoPocas: (unidad: Unidad) => (unidad === 'segundos' ? 'Ligeramente más' : 'Pocas más'),
	esfuerzoNinguna: 'Ninguna más',
	errorPostSerieSinEsfuerzo: 'Elige una opción de esfuerzo para continuar.',

	// Un anuncio por transición: encadenados se pisan en la región live.
	anuncioSerieConDescanso: (s: number, total: number, g: number, G: number, descanso: number) =>
		`Serie ${s} de ${total} lista. Llevas ${g} de ${G} series en la sesión. Descansa ${formatearCantidad(descanso, 'segundos')}.`,
	anuncioEjercicioCompletado: (nombre: string, g: number, G: number, siguiente: string) =>
		`${nombre} terminado. Llevas ${g} de ${G} series. Sigue con ${siguiente}.`,
	anuncioSesionCompletada: 'Sesión completada',
	anuncioSesionCancelada: 'Sesión interrumpida por dolor',

	sugerenciaProgresionTitulo: 'Conviene subir la dificultad',
	sugerenciaProgresionPregunta: (nombre: string) =>
		`${nombre} te resulta fácil. ¿Pasas a una variante más exigente en la próxima sesión?`,
	sugerenciaProgresionBotonSi: 'Sí, subir',
	sugerenciaProgresionBotonNo: 'Seguir en este nivel',
	sugerenciaProgresionError: 'No se pudo aplicar el cambio. Sigue en el nivel actual por ahora.',
	anuncioSugerencia: (nombre: string) =>
		`Conviene subir la dificultad de ${nombre}.`,
	anuncioProgresionAplicada: (nombre: string) =>
		`${nombre} estará en tu próxima sesión.`,
	sugerenciaRegresionTitulo: 'Conviene bajar la dificultad',
	sugerenciaRegresionPregunta: (nombre: string) =>
		`${nombre} te está costando más de lo previsto. ¿Pasas a una variante más sencilla en la próxima sesión?`,
	sugerenciaRegresionBotonSi: 'Sí, bajar',
	sugerenciaRepsSubirTitulo: 'Conviene subir las repeticiones',
	sugerenciaRepsSubirPregunta: (nombre: string, actual: number, nuevo: number, unidad: Unidad) =>
		`${nombre} te resulta fácil con ${formatearCantidad(actual, unidad)}. ¿Subes a ${formatearCantidad(nuevo, unidad)} en la próxima sesión?`,
	sugerenciaRepsBajarTitulo: 'Conviene bajar las repeticiones',
	sugerenciaRepsBajarPregunta: (nombre: string, actual: number, nuevo: number, unidad: Unidad) =>
		`${nombre} te está costando más de lo previsto con ${formatearCantidad(actual, unidad)}. ¿Bajas a ${formatearCantidad(nuevo, unidad)} en la próxima sesión?`,
	sugerenciaRepsBotonNo: 'Seguir igual',
	anuncioRegresion: (nombre: string) =>
		`Conviene bajar la dificultad de ${nombre}.`,

	titulo: 'Sesión de entrenamiento',
	cargando: 'Cargando...',
	botonVolverInicio: 'Volver al inicio',
	botonVolverIntentar: 'Volver a intentar',
	cerrando: 'Cerrando sesión...',
	botonConfirmar: 'Confirmar',
	botonCancelar: 'Cancelar',
	botonInterrumpirSesion: 'Interrumpir la sesión',
	botonVolverDescanso: 'Volver al descanso',
	botonVolverAlEjercicio: 'Volver al ejercicio',
	botonOmitirPatron: 'Saltar este ejercicio hoy',
	// Polite, no assertive: el foco ya aterriza en el ejercicio
	// siguiente y el lector lo lee; este anuncio llega después.
	patronOmitido: 'Ejercicio saltado',
	botonRevisarZonas: 'Revisar tus zonas con dolor',
	errorPlanVacio:
		'No hay ejercicios seguros para tus zonas con dolor actuales. Revisa tus zonas para desbloquear ejercicios.',
	errorSinPerfil: 'No hay perfil. Completa el registro para empezar.',
	botonContinuarCambio: 'Continuar con el cambio',
	descansoTitulo: 'Descanso',
	// Lo que viene tras el descanso: la serie siguiente o el final.
	lineaDespues: (nombre: string | null, serie: number, total: number) =>
		nombre === null
			? 'Después: terminas la sesión'
			: `Después: ${nombre}, serie ${serie} de ${total}`,
	botonSumarDescanso: '+30 segundos',
	anuncioDescansoExtendido: (segundos: number) => `Descanso: ${formatearTiempo(segundos)}`,
	corregirTitulo: 'Corregir cantidad',
	ejerciciosHechosTitulo: 'Ejercicios que hiciste',
	proximaSesionTitulo: 'Tu próxima sesión',
	tituloComoHacer: (nombre: string) => `Cómo hacer ${nombre}`,
	dolorZonasLeyenda: 'Marca todas las zonas donde sientes dolor',
	errorSinZonasDolor: 'Marca al menos una zona donde sientes dolor para continuar.',
	dolorSustitutoTitulo: (actual: string, sustituto: string) =>
		`Cambio: ${actual} por ${sustituto}`,
	dolorSustitutoCuerpo: (zonas: string) =>
		`Trabaja el mismo patrón sin pasar por ${zonas}.`,
	anuncioBloqueadoPorDolor: 'Ejercicio bloqueado por dolor',
	anuncioContinuarSustituto: (nombre: string) => `Sigues con ${nombre}`,
	dolorSinReemplazoTitulo: 'No hay otro ejercicio que no cargue esa zona',
	rachaCierreSemanaCompleta: (n: number) =>
		`¡Semana completa! Racha: ${formatearSemanas(n)}`,
	rachaCierre: (n: number) => `Racha: ${formatearSemanas(n)}`,
	progresoCierre: (hechas: number, meta: number) =>
		`Vas ${hechas} de ${formatearDias(meta)} esta semana`,
} as const;
