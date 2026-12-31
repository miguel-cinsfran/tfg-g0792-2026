// Lo que Kin dice en el globo de Inicio y cuando se lo toca. Acá vive todo
// texto que la persona lee u oye de él fuera del diálogo de los consejos.

import type { SituacionKin } from '$lib/kin/situacion';

export const SALUDOS_KIN: Record<SituacionKin, readonly string[]> = {
	primera: [
		'¡Bueno! Ya está todo listo para nuestra primera sesión. ¿Empezamos?',
	],
	aMedias: [
		'¡Eh! Nos quedó una sesión a medias. Cuando quieras, la seguimos.',
		'Todavía tenemos una sesión sin terminar. ¿La seguimos?',
	],
	entrenoHoy: [
		'¡Por hoy ya está! Ya entrenamos, así que ahora me siento a descansar.',
		'¡Qué buena sesión! Ahora descansa un poco, que yo voy a hacer lo mismo.',
	],
	completoHoy: [
		'¡Completamos la semana! Ahora sí, a descansar.',
		'¡Eso! Ya hicimos todas las sesiones de esta semana.',
	],
	semanaCompleta: [
		'Esta semana ya cumplimos, pero en caso de que tengas ganas, aquí hay otra.',
	],
	faltaUna: [
		'Nos falta una sola sesión para completar la semana. ¡Vamos!',
		'Una más y completamos la semana. ¡Mantengamos nuestra racha!',
	],
	volvio: [
		'¡Qué bueno que volviste! Seguimos desde donde lo dejamos.',
		'¡Hola de nuevo! Ya te preparé la próxima sesión.',
	],
	semanaNueva: [
		'¡Semana nueva! ¿Hacemos la primera sesión?',
		'¡Bueno! Empezamos otra semana. Cuando quieras, vamos con la primera.',
	],
	normal: [
		'¡Hola! Ya tengo lista tu próxima sesión. ¿Vamos?',
		'Yo ya estoy calentando. Cuando quieras, empezamos.',
		'¿Entrenamos hoy? La sesión ya está lista.',
		'Ya que estamos aquí, ¿hacemos la sesión de hoy?',
	],
	trasDolor: [
		'Tu próxima sesión ya está lista. Empezamos cuando te sientas bien.',
	],
};

const DESCRIPCION_BASE =
	'Soy Kin. Tengo la cabeza grande y redonda, una vincha terracota con dos cintas que me quedan atrás, y lentes oscuros, como los que usan muchas personas ciegas. Visto camiseta terracota, y short y zapatillas azul marino.';

export function descripcionAlTocar(
	estado: 'lista' | 'en_curso' | 'descansando',
	ejercicio: string,
): string {
	switch (estado) {
		case 'lista':
			return `${DESCRIPCION_BASE} Estoy haciendo un par de movimientos de ${ejercicio}, el primero de tu próxima sesión.`;
		case 'en_curso':
			return `${DESCRIPCION_BASE} Estoy haciendo un par de movimientos de ${ejercicio}, el de tu sesión en curso.`;
		case 'descansando':
			return `${DESCRIPCION_BASE} Hoy ya entrenaste, así que estoy descansando.`;
	}
}
