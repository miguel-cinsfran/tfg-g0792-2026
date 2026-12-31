// Lo que Kin dice en el globo de Inicio y cuando se lo toca.

import type { SituacionKin } from '$lib/kin/situacion';
import { conNombre } from '$lib/ui/texto';
import { formatearDias } from './formato';

export type DatosSaludoKin = {
	nombre: string;
	ahora: number;
	diasSemana: number;
	meta: number;
	hechasSemana: number;
	faltanSemana: number;
	racha: number;
	ejercicio: string;
	aMediasFaltan: number;
	diaUltima: string;
	saludoTemporal: string;
};

export type FraseSaludo = (datos: DatosSaludoKin) => string;

const conEjercicio = (
	frase: (datos: DatosSaludoKin, ejercicio: string) => string,
): FraseSaludo => (datos) => datos.ejercicio.trim() === '' ? '' : frase(datos, datos.ejercicio);

export const SALUDOS_KIN: Record<SituacionKin, readonly FraseSaludo[]> = {
	primera: [
		(d) => `¡Hola${conNombre(d.nombre)}! ¡Ahora sí que ya te conozco mejor, por lo que ya tengo nuestra primera sesión preparada con lo que me contaste!`,
		(d) => d.nombre.trim() === ''
			? 'Todavía no entrenamos nunca. ¡Tengo muchas ganas de entrenar contigo!'
			: `${d.nombre.trim()}, todavía no entrenamos nunca. ¡Tengo muchas ganas de entrenar contigo!`,
	],
	aMedias: [
		(d) => d.aMediasFaltan < 1
			? ''
			: `Bueno, bueno. ¡Aquí te tengo de nuevo! Te estaba esperando${conNombre(d.nombre)}. ¡Nos ${d.aMediasFaltan === 1 ? 'falta un ejercicio' : `faltan ${d.aMediasFaltan} ejercicios`}!`,
		conEjercicio((d, ejercicio) =>
			`¡Dale, que se te enfrían los músculos! Íbamos por ${ejercicio}, cuando quieras continuar.`),
	],
	entrenoHoy: [
		(d) => `¡Listo por hoy${conNombre(d.nombre)}! Yo me siento a descansar. Pero tampoco diría que no si queremos hacer una sesión más…`,
		(d) => `Hoy ya entrenamos. Para completar la semana nos ${d.faltanSemana === 1 ? 'falta un día' : `faltan ${d.faltanSemana} días`}${conNombre(d.nombre)}.`,
	],
	completoHoy: [
		(d) => `¡Y con hoy van ${formatearDias(d.hechasSemana)}! Semana completa${conNombre(d.nombre)}. ¡Felicidades!`,
		(d) => `¡Lo hicimos${conNombre(d.nombre)}! Ya no queda ninguna sesión esta semana.`,
	],
	semanaCompleta: [
		(d) => `No me debes ninguna sesión${conNombre(d.nombre)}. Hoy puedes descansar.`,
		() => 'Esta semana ya cumplimos. Si igual tienes ganas, aquí hay otra sesión.',
	],
	faltaUna: [
		(d) => `¡Una más, y no podemos más! ¡Vamos${conNombre(d.nombre)}! ¿La hacemos hoy?`,
		(d) => d.racha < 1 ? '' : `Si hacemos una hoy, llegamos a ${d.racha + 1} semanas seguidas${conNombre(d.nombre)}.`,
	],
	volvio: [
		(d) => `¡Volviste${conNombre(d.nombre)}! Yo ya me estaba oxidando.`,
		(d) => d.nombre.trim() === ''
			? '¡Cuánto tiempo! Te guardé la sesión que seguía.'
			: `¡${d.nombre.trim()}! ¡Cuánto tiempo! Te guardé la sesión que seguía.`,
	],
	semanaNueva: [
		(d) => `¡Semana nueva${conNombre(d.nombre)}! Nos tocan ${d.diasSemana} sesiones.`,
	],
	semanaSinEmpezar: [
		(d) => `Esta semana todavía no entrenamos${conNombre(d.nombre)}. ¿Hacemos la primera hoy?`,
		conEjercicio((d, ejercicio) => `¿Arrancamos la semana con ${ejercicio}${conNombre(d.nombre)}?`),
	],
	normal: [
		conEjercicio((d, ejercicio) => `¡${d.saludoTemporal}${conNombre(d.nombre)}! Hoy empezamos con ${ejercicio}.`),
		(d) => d.diaUltima === ''
			? ''
			: `La última vez fue ${d.diaUltima === 'ayer' ? 'ayer' : `el ${d.diaUltima}`}${conNombre(d.nombre)}. ¿Hacemos otra?`,
		() => 'Justo estaba calentando. ¿Te sumas?',
		(d) => `Esta semana llevamos ${d.hechasSemana} de ${formatearDias(d.meta)}. ¿Hacemos otro hoy${conNombre(d.nombre)}?`,
	],
	trasDolor: [
		(d) => `¿Cómo te sientes${conNombre(d.nombre)}? Si todavía te duele, la sesión puede esperar.`,
	],
};

export type EstadoRespuestaKin = 'lista' | 'en_curso' | 'descansando';
export type TemaRespuestaKin =
	| 'ejercicio' | 'vincha' | 'lentes' | 'ropa' | 'sesiones' | 'cosquillas' | 'otraVez';
export type RespuestaKin = {
	tema: TemaRespuestaKin;
	texto: string;
	sonido?: 'kin-feliz';
};

export type DatosRespuestasKin = {
	nombre: string;
	estado: EstadoRespuestaKin;
	ejercicio: string;
	sesiones: number;
	fechaPrimera: string;
	entrenoHoy: boolean;
};

const VINCHA: RespuestaKin = {
	tema: 'vincha',
	texto: '¿Que cómo soy? Cabeza grande y redonda, y una cinta naranja con un nudo atrás.',
};

const LENTES: RespuestaKin = {
	tema: 'lentes',
	texto: 'No veo, como muchas personas que usan esta app. Los lentes son porque me quedan muy bien.',
};

const ROPA: RespuestaKin = {
	tema: 'ropa',
	texto: 'Hoy me puse camiseta naranja, short azul y zapatillas azules. Ayer también. Y mañana…',
};

export function respuestasDeKin(datos: DatosRespuestasKin): readonly RespuestaKin[] {
	const c = conNombre(datos.nombre);
	const respuestas: RespuestaKin[] = [];
	if (datos.estado === 'descansando') {
		respuestas.push({
			tema: 'ejercicio',
			texto: `Dame un minuto${c}, que estoy recuperando el aire.`,
		});
	} else if (datos.ejercicio.trim() !== '') {
		respuestas.push({
			tema: 'ejercicio',
			texto: datos.estado === 'lista'
				? `¡Hola${c}! Esto es ${datos.ejercicio}, lo primero que nos toca.`
				: `En esto estábamos${c}: ${datos.ejercicio}.`,
		});
	}
	respuestas.push(VINCHA, LENTES, ROPA);
	if (datos.sesiones >= 2) {
		respuestas.push({
			tema: 'sesiones',
			texto: `Llevamos ${datos.sesiones} sesiones${c}. La primera fue el ${datos.fechaPrimera}.`,
		});
	}
	respuestas.push({
		tema: 'cosquillas',
		texto: `¡Ja! ¡Me haces cosquillas${c}!`,
		sonido: 'kin-feliz',
	});
	if (!datos.entrenoHoy) {
		respuestas.push({
			tema: 'otraVez',
			texto: `¡Otra vez! ¿No íbamos a entrenar${c}?`,
			sonido: 'kin-feliz',
		});
	}
	return respuestas;
}
