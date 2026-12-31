// Textos del registro inicial.
import type { Nivel } from '$lib/motor/schema';
import type { GrupoEvaluable, ResultadoEvaluacion } from '$lib/motor/evaluacion';
import { formatearDias } from './formato';
import { conNombre } from '$lib/ui/texto';

// Si se afloja a Record<string, string>, un patrón nuevo del motor se
// lee como "undefined" en la frase del punto flojo.
const PATRON_TEXTO: Record<keyof ResultadoEvaluacion['evaluacion_por_patron'], string> = {
	PUSH: 'Empujar (flexiones)',
	PULL: 'Tirar (remo)',
	LEGS: 'Piernas (sentadillas)',
	CORE: 'Abdomen (plancha)',
};

// Nombre de cada prueba del alta en la lista del resumen.
const ETIQUETA_GRUPO_PRUEBA: Record<GrupoEvaluable, string> = {
	PUSH: 'Empujar',
	PULL: 'Tirar',
	LEGS: 'Piernas',
	CORE: 'Abdomen',
};

// Sustantivo contable de cada prueba ("12 flexiones", "45 segundos de plancha").
const UNIDAD_PRUEBA: Record<GrupoEvaluable, string> = {
	PUSH: 'flexiones',
	PULL: 'repeticiones de remo',
	LEGS: 'sentadillas',
	CORE: 'segundos de plancha',
};

/** Número en palabras para la bienvenida a las pruebas (2 a 4). */
const NUMERO_PREGUNTAS: Record<number, string> = {
	2: 'dos',
	3: 'tres',
	4: 'cuatro',
};

export const onboarding = {
	bienvenida: {
		titulo: '¡Hola! Soy Kin',
		botonEmpezar: 'Empezar'
	},
	indice: {
		titulo: 'Registro',
		cargando: 'Cargando'
	},
	comun: {
		continuar: 'Continuar'
	},
	datos: {
		titulo: 'Tus datos',
		ayudaNombre: 'Kin te llamará así.',
		avisoEdad: 'Si tienes 40 años o más, considera una consulta médica previa.',
		errorAlturaCm: 'Ingresa tu altura en centímetros, entre 100 y 230, o déjala vacía.'
	},
	objetivo: {
		titulo: 'Tu objetivo',
		errorSeleccion: 'Elige un objetivo para continuar.'
	},
	dolor: {
		titulo: 'Zonas con dolor previo',
		sinDolor: 'Si no tienes dolor, continúa sin marcar ninguna zona.'
	},
	equipamiento: {
		titulo: 'Equipo disponible',
		leyenda: '¿Tienes una barra o un anclaje para suspensión?',
		errorSeleccion: 'Elige una opción para continuar.',
		explicacion:
			'Puede ser una barra de dominadas de marco de puerta, unas anillas o una correa de suspensión colgada de un anclaje firme.',
		sinAnclaje:
			'Sin barra ni anclaje no se evalúa el grupo de tirar, que empieza en el nivel principiante.',
	},
	disponibilidad: {
		titulo: 'Tu disponibilidad',
		leyendaDias: 'Días por semana',
		leyendaDuracion: 'Duración de la sesión',
		errorDias: 'Elige cuántos días por semana.',
		errorDuracion: 'Elige cuánto dura la sesión.'
	},
	disclaimer: {
		titulo: 'Antes de empezar',
		introduccion: 'Unas pautas de seguridad, como en cualquier entrenamiento.',
		avisoTitulo: 'Aviso médico',
		avisoCuerpo:
			'Esta app es una guía de entrenamiento con peso corporal y no sustituye la consulta médica. Si tienes una condición de salud, o dudas sobre si puedes hacer ejercicio, consulta a un profesional antes de empezar.',
		tecnicaCuerpo:
			'La app no comprueba la técnica: no usa la cámara ni sensores de movimiento. La técnica, el cambio de variante y la reactivación de un ejercicio en pausa dependen de ti.',
		noEntrenesTitulo: 'No entrenes hoy si tienes:',
		noEntrenesItems: [
			'Dolor intenso de causa desconocida.',
			'Una lesión sin autorización médica para entrenar.',
			'Una afección cardíaca sin control médico.',
			'Mareos o desmayos frecuentes.'
		] as const,
		duranteCuerpo:
			'Durante el entrenamiento, detente si aparece dolor en el pecho, dificultad para respirar, mareo intenso o dolor agudo en una articulación. Si el síntoma continúa, busca atención médica.',
		cerrarCuerpo:
			'El entrenamiento con peso corporal es seguro para la mayoría de las personas. Si sientes una molestia inusual, detén la sesión.',
		casillaLabel: 'He leído y entiendo el aviso médico.',
		casillaError: 'Marca la casilla para continuar.',
		respaldoTitulo: 'Recuperar tu copia de seguridad',
		respaldoCuerpo: 'Si ya usabas la app, elige el archivo de tu copia de seguridad. Al recuperarla, se reemplazan los datos de esta instalación.',
		respaldoBoton: 'Recuperar mis datos',
		botonContinuar: 'Aceptar y continuar'
	},
	evaluacion: {
		// Lo que comparten los cuatro subpasos: el botón y el rango
		// valen para todos; el bloque de repeticiones, para push,
		// legs y pull. core mide segundos y vive aparte.
		comun: {
			preguntaRepeticiones: '¿Cuántas repeticiones puedes hacer?',
			noPuedoNinguna: 'No puedo hacer ninguna',
			// "No puedo" no navega: anota 0 y manda al Continuar.
			anotadoNinguna: 'Registrado: ninguna. Toca «Continuar».',
			mensajeInvalidoRepeticiones:
				'Ingresa un número entre 0 y 300, o toca «No puedo hacer ninguna».',
		},
		push: {
			titulo: 'Evaluación: flexiones',
			// El número sale de las pruebas que quedan en el orden
			// efectivo: tres sin anclaje, menos las salteadas por
			// dolor. Con una sola, en singular.
			introduccion: (restantes: number) =>
				restantes <= 1
				? 'Falta una prueba física breve. El resultado determina los ejercicios de tus primeras sesiones. Si no puedes hacer el ejercicio, toca «No puedo hacer ninguna».'
				: `Faltan ${NUMERO_PREGUNTAS[restantes] ?? restantes} pruebas físicas breves. Los resultados determinan los ejercicios de tus primeras sesiones. Si no puedes hacer un ejercicio, toca «No puedo hacer ninguna». Descansa lo necesario entre las pruebas.`,
			instruccion:
				'Haz todas las flexiones que puedas con buena técnica. Cuenta cada repetición completa y detente cuando no puedas mantener la postura.'
		},
		legs: {
			titulo: 'Evaluación: sentadillas',
			instruccion:
				'Haz todas las sentadillas que puedas con buena técnica. Cuenta cada repetición completa y detente cuando no puedas mantener la postura.'
		},
		pull: {
			titulo: 'Evaluación: remo en suspensión',
			instruccion:
				'Haz todos los remos que puedas con buena técnica. Cuenta cada repetición completa y detente cuando no puedas mantener la postura.'
		},
		core: {
			titulo: 'Evaluación: plancha',
			instruccion:
				'Sostén la plancha todo lo que puedas con buena técnica. Detén la medición cuando la cadera caiga o suba y no puedas corregirla.',
			medicion: 'Medición',
			introduccion:
				'Toca «Iniciar»: tienes 5 segundos para ponerte en posición. Cuando no puedas sostener más la plancha, toca «Detener» y el tiempo se registra automáticamente. También puedes ingresar los segundos manualmente.',
			preguntaSegundos: '¿Cuántos segundos sostuviste la plancha?',
			noPuedoSostenerla: 'No puedo sostenerla',
		mensajeInvalidoSegundos:
			'Ingresa un número entre 0 y 300, o toca «No puedo sostenerla».',
	}
},
	resumen: {
		titulo: 'Tu resumen',
		botonEmpezar: 'Iniciar mi primer entrenamiento',
		botonIrInicio: 'Ir a Inicio',
		botonAyuda: 'Ayuda',
		tituloConsejos: 'Consejos de Kin',
		descripcionConsejos: (nombre: string): string =>
			`Si quieres${conNombre(nombre)}, te doy un consejo corto la primera vez que entres a cada sección. Después puedes apagarlos o repetirlos desde Ayuda.`,
		siConsejos: 'Sí',
		noConsejos: 'No',
		tituloNivel: 'Tu nivel',
		tituloPruebas: 'Tus pruebas',
		tituloPlan: 'Tu plan',
		tituloPatronReforzar: 'Por debajo de tu nivel',
		nivel: {
			principiante: 'Principiante',
			intermedio: 'Intermedio',
			avanzado: 'Avanzado'
		},
	patronDebil: (patron: keyof ResultadoEvaluacion['evaluacion_por_patron']) =>
		`${PATRON_TEXTO[patron]}. Sus ejercicios se eligen según su propia prueba, no según tu nivel general.`,
		// El nivel se muestra aparte, en grande; la frase solo dice de dónde sale.
		fraseNivel: (pruebas: number) =>
			pruebas <= 0
				? 'Es el nivel inicial, porque no se hicieron pruebas.'
				: pruebas === 1
					? 'Corresponde a tu única prueba.'
					: `Es el resultado más frecuente de tus ${NUMERO_PREGUNTAS[pruebas] ?? pruebas} pruebas.`,
		lineaPrueba: (grupo: GrupoEvaluable, valor: number, nivel: Nivel) =>
			`${ETIQUETA_GRUPO_PRUEBA[grupo]}: ${valor} ${UNIDAD_PRUEBA[grupo]}, ${nivel}.`,
		pruebaSalteadaDolor: (grupo: GrupoEvaluable, zonas: string) =>
			`${ETIQUETA_GRUPO_PRUEBA[grupo]}: prueba omitida por dolor en ${zonas}.`,
		pruebaSinAnclaje: 'Tirar: prueba omitida, sin barra ni anclaje.',
		fraseFueraPorAnclaje:
			'Tu plan no incluye ejercicios de tirar porque requieren una barra o un anclaje.',
		fraseFueraPorDolor: (zonas: string) =>
			`Tu plan no incluye los ejercicios que involucran tus zonas con dolor: ${zonas}.`,
		planResumen: (dias: number, duracion: string) =>
			`${formatearDias(dias)} por semana, sesiones de hasta ${duracion}.`,
		primeraSesion: (tipo: string, ejercicios: string) =>
			`Primera sesión, ${tipo}: ${ejercicios}.`
	}
} as const;
