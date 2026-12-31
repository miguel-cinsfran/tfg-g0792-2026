// Páginas de los consejos que Kin da la primera vez que se entra en cada
// sección. Cada frase se lee sola: el texto se guarda entero aquí.

import { conNombre } from '$lib/ui/texto';

export const consejos = {
	titulo: {
		inicio: 'Inicio',
		ejercicios: 'Ejercicios',
		progreso: 'Progreso',
		perfil: 'Perfil',
		configuracion: 'Configuración',
		primerEntrenamiento: 'Tu primer entrenamiento'
	},
	paginas: {
		inicio: (nombre: string): string[] => [
			`Esta es tu pantalla principal${conNombre(nombre)}. Aquí te muestro qué nos toca en la próxima sesión y cuánto dura. Para empezar, toca «Iniciar entrenamiento».`,
			'¡Eh! Ya que estamos, si tienes curiosidad por saber cómo soy, tócame. Cada vez te digo algo distinto.'
		],
		ejercicios: (nombre: string): string[] => [
			'Aquí están los ejercicios, agrupados por movimiento. Elige un movimiento, entra en un ejercicio y te muestro cómo se hace.',
			`Si alguno te resulta muy difícil${conNombre(nombre)}, ábrelo y baja a una variante más fácil. Siempre es mejor hacerlo bien que hacerlo… bueno, difícil.`
		],
		progreso: (nombre: string): string[] => [
			'Aquí anoto cada sesión que terminas, con su fecha y su duración. También llevo tu racha: cuántas semanas seguidas entrenaste todos los días que elegiste.',
			`¡Vamos por la primera semana${conNombre(nombre)}!`
		],
		perfil: (nombre: string): string[] => [
			`Con estos datos preparo tus sesiones${conNombre(nombre)}: tu objetivo, tus días, tu tiempo, tu nivel y tu equipo.`,
			'Si algo cambia, toca ese dato y corrígelo. En la próxima sesión ya lo aplico.'
		],
		configuracion: (nombre: string): string[] => [
			`Aquí puedes cambiar los recordatorios, el entrenamiento, el sonido y la pantalla, y guardar una copia de tus datos. Todo se guarda en el momento${conNombre(nombre)}.`,
			'Si prefieres entrenar sin mí, en Configuración puedes quitarme de la pantalla. Yo no me enojo.'
		],
		primerEntrenamiento: (nombre: string): string[] => [
			`¡Bueno${conNombre(nombre)}, llegó la hora! Antes de comenzar, te explico cómo funciona la sesión.`,
			'La sesión avanza automáticamente: tienes unos segundos para ponerte en posición, haces la serie y descansas. Si prefieres avanzar tú a tu ritmo, cámbiala a manual en Configuración, Entrenamiento.',
			'Cada repetición lleva dos golpes de la música. Con la caja cambias de dirección, y con el bombo termina la repetición.',
			`Una voz va diciendo los números${conNombre(nombre)}, para que no tengas que llevarlos tú. En los ejercicios por tiempo, la caja marca los segundos y el bombo, los últimos cinco.`,
			'Puedes tocar «Pausar» en cualquier momento. Si tienes dudas, «Cómo se hace» explica el ejercicio. Y si algo te duele, toca «Reportar dolor»: lo pongo en pausa y busco otro para reemplazarlo.'
		]
	},
	entendido: 'Entendido',
	entendidoEmpezar: 'Entendido, empezar'
} as const;
