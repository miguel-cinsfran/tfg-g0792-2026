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

export type TemaRespuestaKin = 'ejercicio' | 'vincha' | 'lentes' | 'ropa';
export type RespuestaKin = { tema: TemaRespuestaKin; texto: string };

type Estado = 'lista' | 'en_curso' | 'descansando';

const VINCHA: RespuestaKin = {
	tema: 'vincha',
	texto: '¡Ah! Yo soy Kin. Tengo la cabeza grande y redonda, y una vincha naranja con dos cintas.',
};

const LENTES: RespuestaKin = {
	tema: 'lentes',
	texto: 'Por cierto, uso lentes oscuros, como los que usan muchas personas ciegas.',
};

const ROPA: RespuestaKin = {
	tema: 'ropa',
	texto: 'Y para entrenar me pongo camiseta naranja, y short y zapatillas azules.',
};

export function respuestasDeKin(
	estado: Estado,
	ejercicio: string,
): readonly RespuestaKin[] {
	const textoEjercicio =
		estado === 'lista'
			? `¡Bueno! Este es el primer ejercicio que nos toca: ${ejercicio}.`
			: estado === 'en_curso'
				? `¡Vamos! Nos quedamos en este ejercicio: ${ejercicio}.`
				: 'Hoy ya entrenamos, así que ahora me quedo aquí descansando.';
	return [{ tema: 'ejercicio', texto: textoEjercicio }, VINCHA, LENTES, ROPA];
}
