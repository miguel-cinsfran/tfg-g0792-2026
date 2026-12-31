// Textos de la sesión de entrenamiento.
import { formatearCantidad, formatearSemanas, formatearTiempo } from './formato';
import type { Unidad } from './formato';
import type { Lado } from '$lib/sesion/cambio-de-lado';

function despuesDe(serie: number, total: number, cantidad: string): string {
	return `Después, serie ${serie} de ${total}, ${cantidad}.`;
}

function ladoTexto(lado?: Lado): string {
	return lado === 'primero' ? ', primer lado' : lado === 'segundo' ? ', segundo lado' : '';
}

function objetivoPartes(cantidad: number, unidad: Unidad, margen: number | null, porLado = false): {
	rotulo: string;
	valor: string;
	resto: string;
} {
	// El margen RIR no aplica a segundos ni a una cantidad reducida: en un
	// sostener no se mide "reserva", se sostiene lo objetivo.
	if (unidad === 'segundos' || margen === null) {
		return {
			rotulo: unidad === 'segundos' ? 'Sostén' : 'Objetivo:',
			valor: `${formatearCantidad(cantidad, unidad, porLado)}.`,
			resto: '',
		};
	}
	return {
		rotulo: 'Objetivo:',
		valor: `${formatearCantidad(cantidad, unidad, porLado)}.`,
		resto: `Finaliza la serie cuando creas que podrías hacer ${margen} más.`,
	};
}

export const sesion = {
	botonSerieTerminada: 'Finalizar serie',
	botonOmitirPreparacion: 'Omitir preparación',
	botonContinuar: 'Continuar',
	botonComoHacer: 'Cómo se hace',
	verMovimiento: 'Ver el movimiento',
	botonReportarDolor: 'Reportar dolor',
	botonSaltarDescanso: 'Omitir descanso',
	// Solo "Iniciar": el final es automatico, no hay "Parar".
	sostenerEmpezar: 'Iniciar',
	sostenerEtiqueta: 'Sosteniendo',
	lado: ladoTexto,
	cambiaDeLado: '¡Cambia de lado!',
	cambioEtiqueta: 'Cambia de lado',
	avisoCambioDeLado: '¡Te aviso cuándo cambiar de lado!',
	avisoExtensionCruzada: (segundos: number) =>
		`¡Cada repetición son los dos lados, por eso dura ${formatearTiempo(segundos)}!`,
	avisoExtensionCruzadaCorto: '¡Dos lados por repetición!',
	// Piloto automático: pausa y reanudación de la cuenta, y los anuncios
	// de preparación y repetición. La cuenta no se dice por la voz.
	botonPausar: 'Pausar',
	botonReanudarPiloto: 'Reanudar',
	anuncioEnPausa: 'En pausa',
	anuncioReanudado: 'Reanudado',
	preparacionEtiqueta: 'Preparación',
	anuncioPreparacion: (nombre: string, total: number, objetivo: string, segundos: number, porLado = false) =>
		`${nombre}, ${total} ${total === 1 ? 'serie' : 'series'} de ${objetivo}${porLado ? ' por lado' : ''}. Se inicia en ${formatearTiempo(segundos)}.`,
	anuncioPreparacionSerie: (frase: string, segundos: number) =>
		`${frase}. Se inicia en ${formatearTiempo(segundos)}.`,
	repeticionActual: (n: number, total: number, lado?: Lado) =>
		`Repetición ${n} de ${total}${ladoTexto(lado)}`,
	rotuloRepeticion: 'Repetición',
	deTotal: (total: number) => `de ${total}`,
	empieza: '¡Empieza!',
	repeticion: (n: number) => `Repetición ${n}`,
	repeticionFaltaUna: (n: number) => `${n}, ¡una más!`,
	despuesDe,
	faltan20: (serie: number, total: number, cantidad: string) =>
		`Faltan 20 segundos. ${despuesDe(serie, total, cantidad)}`,
	// En el descanso entre ejercicios lo que sigue se nombra aunque dure
	// poco; a falta de veinte segundos se repite sin la explicación solo
	// si ya pasaron treinta segundos desde el inicio del descanso.
	despuesDeEjercicio: (frase: string) => `Después, ${frase}.`,
	mismosMusculos: 'Trabaja los mismos músculos.',
	faltan20ConDespues: (despues: string) => `Faltan 20 segundos. ${despues}`,
	faltan20SoloNombre: (nombre: string) => `Faltan 20 segundos. Después, ${nombre}.`,
	faltan10: 'Faltan 10 segundos. Ponte en posición.',
	sesionCompletada: (hechas: number, total: number, duracion: string) =>
		`${hechas} de ${total} series en ${duracion}.`,

	confirmacionPostSerie: (valor: number, unidad: Unidad) =>
		`Registrado: ${formatearCantidad(valor, unidad)}.`,
	botonAjustarReps: 'Corregir cantidad',
	avisoReanudada: 'Sesión reanudada.',

	// La atenuación vale solo mientras la pantalla de la sesión está abierta.
	atenuarMusica: 'Atenuar música',
	avisoMusicaAtenuada: 'Música atenuada',
	avisoMusicaSinAtenuar: 'Música sin atenuar',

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
	// Dentro de la línea de progreso la palabra va en minúscula; al abrir
	// una frase se mantiene la mayúscula.
	progresoSerie: (s: number, total: number, enLinea = false) =>
		`${enLinea ? 'serie' : 'Serie'} ${s} de ${total}`,
	objetivoPartes,
	objetivo: (cantidad: number, unidad: Unidad, margen: number | null, porLado = false) => {
		const p = objetivoPartes(cantidad, unidad, margen, porLado);
		return [p.rotulo, p.valor, p.resto].filter((parte) => parte !== '').join(' ');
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
		`${frase}. Series completadas en la sesión: ${hechas} de ${total}.`,
	anuncioSesionCompletada: 'Sesión completada',
	anuncioSesionTerminada: 'Sesión terminada',
	anuncioSesionCancelada: 'Sesión interrumpida por dolor',
	duracionCierre: (duracion: string, hechas: number, total: number) =>
		`${duracion}, ${hechas} de ${total} ${total === 1 ? 'serie' : 'series'}`,

	sugerenciaProgresionTitulo: 'Sugerencia: subir la dificultad',
	sugerenciaProgresionPregunta: (nombre: string, destino: string) =>
		`${nombre} resultó fácil. ¿Pasar a ${destino} desde la próxima sesión?`,
	sugerenciaProgresionBotonSi: 'Sí, subir',
	sugerenciaProgresionBotonNo: 'Seguir con esta variante',
	sugerenciaProgresionError: 'No se pudo aplicar el cambio. Se mantiene el nivel actual.',
	anuncioSugerencia: (nombre: string) =>
		`Sugerencia: subir la dificultad de ${nombre}.`,
	anuncioProgresionAplicada: (nombre: string) =>
		`${nombre} se incluye en tu próxima sesión.`,
	sugerenciaRegresionTitulo: 'Sugerencia: bajar la dificultad',
	sugerenciaRegresionPregunta: (nombre: string, destino: string) =>
		`${nombre} resultó difícil. ¿Pasar a ${destino} desde la próxima sesión?`,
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
	botonCambiarUOmitir: 'Cambiar u omitir',
	botonCambiarPor: (nombre: string) => `Cambiar por ${nombre}`,
	textoCambio: 'El cambio es solo por hoy: tu plan sigue igual.',
	sinVarianteHoy: 'Hoy no hay una variante más fácil disponible.',
	fraseDolorAlFinal: 'Si algo te duele, vuelve y toca «Reportar dolor».',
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
	dolorRegistradoSigueDescanso: 'Dolor registrado. Sigue el descanso.',
	dolorSinReemplazoTitulo: 'No hay otro ejercicio que no involucre esa zona',
	rachaCierreSemanaCompleta: (n: number) =>
		`Semana completa. Racha: ${formatearSemanas(n)}`,
	rachaCierre: (n: number) => `Racha: ${formatearSemanas(n)}`,
	progresoCierre: (hechas: number, meta: number) =>
		`Días entrenados esta semana: ${hechas} de ${meta}`,
} as const;
