// Textos del registro inicial.
import type { Nivel } from '$lib/motor/schema';
import type { GrupoEvaluable, ResultadoEvaluacion } from '$lib/motor/evaluacion';
import { formatearDias } from './formato';

// Si se afloja a Record<string, string>, un patrón nuevo del motor se
// lee como "undefined" en la frase del punto flojo.
const PATRON_TEXTO: Record<keyof ResultadoEvaluacion['evaluacion_por_patron'], string> = {
	PUSH: 'empujar (flexiones)',
	PULL: 'tirar (remo)',
	LEGS: 'piernas (sentadillas)',
	CORE: 'abdomen (plancha)',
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
	indice: {
		titulo: 'Registro',
		cargando: 'Cargando'
	},
	comun: {
		continuar: 'Continuar'
	},
	datos: {
		titulo: 'Tus datos',
		sobreTi: 'Sobre ti',
		medidas: 'Medidas',
		avisoEdad: 'Si tienes 40 años o más, considera una consulta médica previa.',
		errorAlturaCm: 'Escribe tu altura en centímetros, entre 100 y 230, o déjala vacía.'
	},
	objetivo: {
		titulo: 'Tu objetivo',
		leyenda: 'Elige tu objetivo',
		errorSeleccion: 'Elige un objetivo para continuar.'
	},
	dolor: {
		titulo: 'Zonas con dolor previo',
		leyenda: 'Elige las zonas con dolor previo',
		sinDolor: 'Si no te duele nada, sigue adelante sin marcar nada.'
	},
	equipamiento: {
		titulo: 'Equipamiento disponible',
		leyenda: '¿Tienes una barra o un anclaje para suspensión?',
		errorSeleccion: 'Elige una opción para continuar.',
		explicacion:
			'Sirve una barra de dominadas de marco de puerta, unas anillas o una correa de suspensión colgada de un anclaje firme.',
		sinAnclaje:
			'Sin un anclaje no se evalúa la tracción: ese patrón parte del nivel principiante.'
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
		introduccion:
			'Tu plan usa solo tu peso corporal y no necesita equipo. Antes de empezar, lee este aviso de seguridad.',
		avisoTitulo: 'Aviso médico',
		avisoCuerpo:
			'Esta aplicación es una guía de entrenamiento con peso corporal y no sustituye la consulta médica. Si tienes una condición de salud, o dudas de si puedes hacer ejercicio, consulta a un profesional antes de empezar.',
		tecnicaCuerpo:
			'La aplicación no ve cómo haces cada ejercicio: no usa la cámara ni sensores de movimiento. Cuidar la técnica, y decidir si cambias de variante o vuelves a activar un ejercicio en pausa, depende de ti.',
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
			'El entrenamiento con peso corporal es seguro para la mayoría de las personas. Aun así, tú conoces tu cuerpo mejor que nadie: si algo no se siente bien, detén la sesión.',
		casillaLabel: 'He leído y entiendo el aviso médico.',
		casillaError: 'Marca la casilla para continuar.',
		respaldoTitulo: 'Si ya usabas la aplicación, recupera tu copia de seguridad.',
		respaldoCuerpo: 'Al recuperarla, se reemplazan los datos de esta instalación.',
		respaldoBoton: 'Recuperar mis datos',
		botonContinuar: 'Aceptar y continuar'
	},
	evaluacion: {
		// Lo que comparten los cuatro subpasos: el botón y el rango
		// valen para todos; el bloque de repeticiones, para push,
		// legs y pull. core mide segundos y vive aparte.
		comun: {
			continuar: 'Continuar',
			rangoValido: 'Entero entre 0 y 300.',
			preguntaRepeticiones: '¿Cuántas repeticiones puedes hacer?',
			noPuedoNinguna: 'No puedo hacer ninguna',
			// "No puedo" no navega: anota 0 y manda al Continuar.
			anotadoNinguna: 'Anotado: ninguna. Toca «Continuar» para seguir.',
			tituloConteo: 'Tu conteo',
			mensajeInvalidoRepeticiones:
				'Escribe cuántas repeticiones hiciste, o usa «No puedo hacer ninguna».'
		},
		push: {
			titulo: 'Evaluación: flexiones',
			comoHacer: 'Cómo hacer flexiones',
			// El número sale de las pruebas que quedan en el orden
			// efectivo: tres sin anclaje, menos las salteadas por
			// dolor. Con una sola, en singular.
			introduccion: (restantes: number) =>
				restantes <= 1
					? 'Última pregunta, y es física: una prueba corta de empujar, tirar, piernas y abdomen. Con tus resultados, las primeras sesiones salen a tu medida. Si un ejercicio no te sale, «No puedo hacer ninguna» también es una respuesta válida, y puedes descansar lo que necesites entre una prueba y otra.'
					: `Últimas ${NUMERO_PREGUNTAS[restantes] ?? restantes} preguntas, y son físicas: una prueba corta de empujar, tirar, piernas y abdomen. Con tus resultados, las primeras sesiones salen a tu medida. Si un ejercicio no te sale, «No puedo hacer ninguna» también es una respuesta válida, y puedes descansar lo que necesites entre una prueba y otra.`
		},
		legs: {
			titulo: 'Evaluación: sentadillas',
			comoHacer: 'Cómo hacer sentadillas'
		},
		pull: {
			titulo: 'Evaluación: remo en suspensión',
			comoHacer: 'Cómo hacer remo en suspensión'
		},
		core: {
			titulo: 'Evaluación: plancha',
			comoHacer: 'Cómo hacer la plancha',
			medicion: 'Medición',
			introduccion:
				'Toca «Empezar a contar»: tienes 5 segundos para ponerte en posición. Cuando ya no puedas sostener la plancha, toca «Detener»: los segundos se registran solos. Si prefieres, puedes escribirlos a mano desplegando «Escribir a mano».',
			anotarAMano: 'Escribir a mano',
			preguntaSegundos: '¿Cuántos segundos sostuviste la plancha?',
			noPuedoSostenerla: 'No puedo sostenerla',
		mensajeInvalidoSegundos:
			'Escribe cuántos segundos sostuviste, o usa «No puedo sostenerla».'
		}
	},
	resumen: {
		titulo: 'Tu resumen',
		botonEmpezar: 'Empezar mi primer entrenamiento',
		botonAyuda: 'Ayuda',
		tituloNivel: 'Tu nivel',
		tituloPruebas: 'Tus pruebas',
		tituloPlan: 'Tu plan',
		tituloPatronReforzar: 'Patrón a reforzar',
		nivel: {
			principiante: 'Principiante',
			intermedio: 'Intermedio',
			avanzado: 'Avanzado'
		},
	patronDebil: (patron: keyof ResultadoEvaluacion['evaluacion_por_patron']) =>
		`Tu punto más débil es ${PATRON_TEXTO[patron]}. Sus ejercicios se eligen según esa prueba, no según tu nivel general.`,
		// El nivel es el que más se repitió entre las pruebas hechas.
		fraseNivel: (nivel: Nivel, pruebas: number) =>
			pruebas <= 0
				? `Tu nivel es ${nivel}: no hubo pruebas y se parte del nivel inicial.`
				: pruebas === 1
					? `Tu nivel es ${nivel}: es el de tu única prueba.`
					: `Tu nivel es ${nivel}: es el que más se repitió en tus ${NUMERO_PREGUNTAS[pruebas] ?? pruebas} pruebas.`,
		lineaPrueba: (grupo: GrupoEvaluable, valor: number, nivel: Nivel) =>
			`${ETIQUETA_GRUPO_PRUEBA[grupo]}: ${valor} ${UNIDAD_PRUEBA[grupo]}, ${nivel}.`,
		pruebaSalteadaDolor: (grupo: GrupoEvaluable, zonas: string) =>
			`${ETIQUETA_GRUPO_PRUEBA[grupo]}: no se probó por el dolor en ${zonas}.`,
		pruebaSinAnclaje: 'Tirar: no se probó, no tienes barra ni anclaje.',
		fraseFueraPorAnclaje:
			'Tu plan no incluye ejercicios de tirar porque necesitan una barra o un anclaje.',
		fraseFueraPorDolor: (zonas: string) =>
			`Tu plan deja fuera los ejercicios que cargan las zonas con dolor que marcaste: ${zonas}.`,
		planResumen: (dias: number, duracion: string) =>
			`Entrenas ${formatearDias(dias)} por semana en sesiones de ${duracion}.`,
		primeraSesion: (tipo: string, ejercicios: string) =>
			`Tu primera sesión es de ${tipo}: ${ejercicios}.`
	}
} as const;
