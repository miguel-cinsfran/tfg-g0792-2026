// Textos de la sesión de entrenamiento.
import { formatearCantidad, formatearDias, formatearSemanas, formatearTiempo } from './formato';
import type { Unidad } from './formato';

export const sesion = {
	botonSerieTerminada: 'Finalizar serie',
	botonOmitirPreparacion: 'Omitir preparación',
	botonContinuar: 'Continuar',
	botonComoHacer: 'Cómo se hace',
	botonReportarDolor: 'Reportar dolor',
	botonSaltarDescanso: 'Omitir descanso',
	// Solo "Iniciar": el final es automatico, no hay "Parar".
	sostenerEmpezar: 'Iniciar',
	sostenerEtiqueta: 'Sosteniendo',
	// Piloto automático: pausa y reanudación de la cuenta, y los anuncios
	// de preparación y repetición. La cuenta no se dice por la voz.
	botonPausar: 'Pausar',
	botonReanudarPiloto: 'Reanudar',
	anuncioEnPausa: 'En pausa',
	anuncioReanudado: 'Reanudado',
	preparacionEtiqueta: 'Preparación',
	anuncioPreparacion: (nombre: string, total: number, objetivo: string, segundos: number) =>
		`${nombre}, ${total} ${total === 1 ? 'serie' : 'series'} de ${objetivo}. Se inicia en ${formatearTiempo(segundos)}.`,
	anuncioPreparacionSerie: (frase: string, segundos: number) =>
		`${frase}. Se inicia en ${formatearTiempo(segundos)}.`,
	repeticionActual: (n: number, total: number) => `Repetición ${n} de ${total}`,

	confirmacionPostSerie: (valor: number, unidad: Unidad) =>
		`Registrado: ${formatearCantidad(valor, unidad)}.`,
	botonAjustarReps: 'Corregir cantidad',
	avisoSiguienteSerie: (nombre: string, s: number, total: number, cantidad: number, unidad: Unidad) =>
		`Sigue con ${nombre}, serie ${s} de ${total}, ${formatearCantidad(cantidad, unidad)}.`,
	avisoReanudada: 'Sesión reanudada.',

	// Finalizar sesión antes de su final: con series hechas se
	// cierra por el camino normal; sin ellas se descarta sin
	// guardar nada, a propósito.
	botonTerminarSesion: 'Finalizar sesión',
	tituloTerminarSesion: '¿Finalizar sesión ahora?',
	textoTerminarConSeries:
		'Las series completadas se guardan y la sesión se cierra.',
	textoTerminarSinSeries:
		'No completaste ninguna serie. La sesión no se guarda.',
	botonConfirmarTerminar: 'Sí, finalizar',
	botonSeguirEntrenando: 'Seguir entrenando',
	anuncioSesionDescartada: 'Sesión descartada',

	avisoChequeo:
		'Hoy corresponde la revisión semanal. Al final de cada ejercicio hay una pregunta sobre el esfuerzo para ajustar tu plan.',
	anuncioPatronesSinPool: 'Hoy no hay ejercicios disponibles para algunos grupos',

	progresoEjercicio: (n: number, total: number) => `Ejercicio ${n} de ${total}`,
	progresoSerie: (s: number, total: number) => `Serie ${s} de ${total}`,
	objetivo: (cantidad: number, unidad: Unidad, margen: number) => {
		// El margen RIR no aplica a segundos: en un sostener no se
		// mide "reserva", se sostiene lo objetivo.
		if (unidad === 'segundos') {
			return `Sostén ${formatearCantidad(cantidad, unidad)}.`;
		}
		return `Objetivo: ${formatearCantidad(cantidad, unidad)}. Finaliza la serie cuando creas que podrías hacer ${margen} más.`;
	},

	tituloPostSerie: (s: number, total: number) => `Serie ${s} de ${total} completada`,
	preguntaEsfuerzo: (unidad: Unidad) =>
		unidad === 'segundos'
			? '¿Cuánto más habrías podido sostener?'
			: '¿Cuántas repeticiones más habrías podido hacer?',
	esfuerzoMuchas: (unidad: Unidad) => (unidad === 'segundos' ? 'Mucho más' : 'Muchas más'),
	esfuerzoAlgunas: (unidad: Unidad) => (unidad === 'segundos' ? 'Bastante más' : 'Algunas más'),
	esfuerzoPocas: (unidad: Unidad) => (unidad === 'segundos' ? 'Ligeramente más' : 'Pocas más'),
	esfuerzoNinguna: (unidad: Unidad) => (unidad === 'segundos' ? 'Nada más' : 'Ninguna más'),
	errorPostSerieSinEsfuerzo: 'Elige una opción de esfuerzo para continuar.',

	// Un anuncio por transición: encadenados se pisan en la región live.
	anuncioSerieConDescanso: (s: number, total: number, descanso: number, cantidad?: string | null) =>
		`Serie ${s} de ${total} completada${cantidad == null ? '' : `, con ${cantidad}`}. Descansa ${formatearCantidad(descanso, 'segundos')}.`,
	anuncioCambioEjercicioManual: (frase: string, hechas: number, total: number) =>
		`${frase}. Llevas ${hechas} de ${total} series en la sesión.`,
	anuncioSesionCompletada: 'Sesión completada',
	anuncioSesionCancelada: 'Sesión interrumpida por dolor',
	// Duración del cierre cuando no llega al minuto: formatearTiempo
	// diría "0 segundos", que no dice lo que la persona percibió.
	duracionCierreMenosDeUnMinuto: 'Menos de 1 minuto',

	sugerenciaProgresionTitulo: 'Sugerencia: subir la dificultad',
	sugerenciaProgresionPregunta: (nombre: string) =>
		`${nombre} resultó fácil. ¿Cambiar a una variante más difícil en la próxima sesión?`,
	sugerenciaProgresionBotonSi: 'Sí, subir',
	sugerenciaProgresionBotonNo: 'Seguir en este nivel',
	sugerenciaProgresionError: 'No se pudo aplicar el cambio. Se mantiene el nivel actual.',
	anuncioSugerencia: (nombre: string) =>
		`Sugerencia: subir la dificultad de ${nombre}.`,
	anuncioProgresionAplicada: (nombre: string) =>
		`${nombre} se incluye en tu próxima sesión.`,
	sugerenciaRegresionTitulo: 'Sugerencia: bajar la dificultad',
	sugerenciaRegresionPregunta: (nombre: string) =>
		`${nombre} resultó difícil. ¿Cambiar a una variante más fácil en la próxima sesión?`,
	sugerenciaRegresionBotonSi: 'Sí, bajar',
	sugerenciaRepsSubirTitulo: 'Sugerencia: subir la cantidad',
	sugerenciaRepsSubirPregunta: (nombre: string, actual: number, nuevo: number, unidad: Unidad) =>
		`${nombre} resultó fácil con ${formatearCantidad(actual, unidad)}. ¿Subir a ${formatearCantidad(nuevo, unidad)} en la próxima sesión?`,
	sugerenciaRepsBajarTitulo: 'Sugerencia: bajar la cantidad',
	sugerenciaRepsBajarPregunta: (nombre: string, actual: number, nuevo: number, unidad: Unidad) =>
		`${nombre} resultó difícil con ${formatearCantidad(actual, unidad)}. ¿Bajar a ${formatearCantidad(nuevo, unidad)} en la próxima sesión?`,
	sugerenciaRepsBotonNo: 'Seguir con la misma cantidad',
	anuncioRegresion: (nombre: string) =>
		`Sugerencia: bajar la dificultad de ${nombre}.`,

	titulo: 'Sesión de entrenamiento',
	cargando: 'Cargando…',
	botonVolverInicio: 'Volver al inicio',
	botonVolverIntentar: 'Reintentar',
	cerrando: 'Cerrando sesión…',
	botonConfirmar: 'Confirmar',
	botonCancelar: 'Cancelar',
	botonInterrumpirSesion: 'Interrumpir sesión',
	botonVolverDescanso: 'Volver al descanso',
	botonVolverAlEjercicio: 'Volver al ejercicio',
	botonOmitirPatron: 'Omitir este ejercicio hoy',
	// Polite, no assertive: el foco ya aterriza en el ejercicio
	// siguiente y el lector lo lee; este anuncio llega después.
	botonRevisarZonas: 'Revisar tus zonas con dolor',
	errorPlanVacio:
		'No hay ejercicios compatibles con tus zonas con dolor. Revisa las zonas marcadas.',
	errorSinPerfil: 'Completa el registro para iniciar una sesión.',
	botonContinuarCambio: 'Continuar con el cambio',
	descansoTitulo: 'Descanso',
	// Lo que viene tras el descanso: la serie siguiente o el final.
	lineaDespues: (nombre: string | null, serie: number, total: number) =>
		nombre === null
			? 'Después: final de la sesión'
			: `Después: ${nombre}, serie ${serie} de ${total}`,
	botonSumarDescanso: '+30 segundos',
	anuncioDescansoExtendido: (segundos: number) => `Descanso: ${formatearTiempo(segundos)}`,
	corregirTitulo: 'Corregir cantidad',
	ejerciciosHechosTitulo: 'Ejercicios realizados',
	proximaSesionTitulo: 'Tu próxima sesión',
	tituloComoHacer: (nombre: string) => `Cómo hacer ${nombre}`,
	dolorZonasLeyenda: 'Marca todas las zonas con dolor',
	errorSinZonasDolor: 'Marca al menos una zona con dolor para continuar.',
	dolorSustitutoTitulo: (actual: string, sustituto: string) =>
		`Cambio: ${actual} por ${sustituto}`,
	dolorSustitutoCuerpo: (zonas: string) =>
		`Es del mismo grupo y no involucra ${zonas}.`,
	anuncioEnPausaPorDolor: 'Ejercicio en pausa por dolor',
	dolorSinReemplazoTitulo: 'No hay otro ejercicio que no involucre esa zona',
	rachaCierreSemanaCompleta: (n: number) =>
		`¡Semana completa! Racha: ${formatearSemanas(n)}`,
	rachaCierre: (n: number) => `Racha: ${formatearSemanas(n)}`,
	progresoCierre: (hechas: number, meta: number) =>
		`Entrenaste ${hechas} de ${formatearDias(meta)} esta semana`,
} as const;
