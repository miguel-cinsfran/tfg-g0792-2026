// Páginas de los consejos que Kin da la primera vez que se entra en cada
// sección. Cada frase se lee sola: el texto se guarda entero aquí.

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
		inicio: [
			'¡Esta es tu pantalla principal! Aquí te muestro tu próxima sesión: qué parte del cuerpo trabajamos, cuántos ejercicios son y cuánto dura. Cuando quieras empezar, toca «Iniciar entrenamiento».',
			'¡Eh! Ya que estamos, en caso de que tengas curiosidad por cómo me veo, toca dos veces sobre mi nombre, ¡y escucharás una breve descripción de mí!'
		],
		ejercicios: [
			'Aquí están todos los ejercicios, agrupados por movimiento: empujar, tirar, piernas y abdomen. En cada uno te muestro cómo se hace y en qué variante estás.',
			'En caso de que alguno te resulte muy difícil, desde su detalle puedes bajar a una variante más fácil. Siempre es mejor hacerlo bien que hacerlo… bueno, difícil.'
		],
		progreso: [
			'Aquí anoto cada sesión que terminas, con su fecha y su duración. También llevo tu racha: las semanas seguidas en que entrenaste al menos los días que elegiste.',
			'¡Mantengamos nuestra racha!'
		],
		perfil: [
			'Este es tu plan: el objetivo, los días por semana, la duración máxima de cada sesión, tu nivel y tu equipo.',
			'En caso de que quieras cambiar algo, como el tiempo que tienes o tu objetivo, usa el botón Configuración. Así, en la próxima sesión ya tendremos el plan adaptado a tus preferencias.'
		],
		configuracion: [
			'Aquí están todos los ajustes, agrupados por tema: tu plan, la sesión, el dolor, el sonido, la pantalla y tus datos. Lo que cambias se aplica en el momento; no hace falta guardar.'
		],
		primerEntrenamiento: [
			'¡Bueno! ¡Ya estamos aquí! Antes de comenzar, te explico brevemente cómo funciona la sesión.',
			'De manera predeterminada, la sesión avanza sola. Antes de cada serie tienes unos segundos para ponerte en posición, y entre series descansas. En caso de que prefieras avanzar tú, puedes cambiarla a manual en Configuración, Sesión.',
			'Cada repetición sigue el ritmo de la música, con dos golpes: la caja marca la mitad de la repetición, cuando cambias de dirección, y el bombo marca el final, cuando la repetición cuenta.',
			'Además, una voz dice el número de cada repetición, así siempre sabes por cuál vas. En los ejercicios por tiempo, la caja marca los segundos y el bombo, los últimos cinco.',
			'Con «Pausar» la detienes cuando quieras, y «Cómo se hace» explica el ejercicio en curso. Si algo te duele, toca «Reportar dolor»: pongo ese ejercicio en pausa y busco otro para reemplazarlo.'
		]
	},
	entendido: 'Entendido',
	entendidoEmpezar: 'Entendido, empezar'
} as const;
