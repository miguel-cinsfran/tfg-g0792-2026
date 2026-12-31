// Lo que Kin dice en Ejercicios, Progreso y Perfil.

import { enlistar, formatearSemanas } from './formato';
import { capitalizar } from '$lib/ui/texto';

export const KIN_PESTANAS = {
	perfil: {
		saludo: '¡A ver, a ver! Estoy repasando tus datos, que no se me escape nada.',
		recorrer: 'Con esta ficha armo tus sesiones, así que la leo enterita.',
		acercar: '¿Cambió algo? Toca Configuración y lo corregimos, que yo tomo nota.',
		pensar: '¡Bueno! Ya casi me la sé de memoria.',
	},
	ejercicios: {
		saludo: 'Yo voy calentando con la cuerda. ¡Elige un ejercicio y te muestro cómo se hace!',
		variantes: (movimiento: string, nombres: readonly string[]): string =>
			`${capitalizar(movimiento)}: vamos por ${enlistar([...nombres])}.`,
	},
	progreso: {
		conRacha: {
			saludo: (racha: number): string => racha === 1
				? '¡Ya tenemos la primera baldosa! Pongo una por cada semana que completamos.'
				: racha <= 6
					? `¡Mira hasta dónde subimos! Son ${racha} semanas seguidas, con una baldosa por cada una.`
					: `¡Son ${racha} semanas seguidas! Ya no me entran más baldosas en la pila.`,
			lejos: '¡Desde esta altura se ve todo lo que entrenamos!',
			tantear: 'Si una semana no llegamos, la pila empieza de nuevo. ¡Por ahora aguanta bien!',
			festejar: (mejor: number): string => mejor > 0
				? `Nuestra pila más alta fue de ${formatearSemanas(mejor)}. ¡A ver si la pasamos!`
				: '¡Y esta es la pila más alta que hicimos!',
		},
		rachaPerdida: {
			saludo: '¡Uy! ¿Y mis baldosas? Yo las había dejado por aquí…',
			suspirar: 'Se nos cortó la racha, así que la pila empieza de nuevo. ¡A cualquiera le pasa!',
			buscar: 'Las sesiones que ya hicimos siguen todas guardadas en el historial.',
			animarse: '¡Bueno, ya está! Completamos esta semana y ponemos la primera.',
		},
		sinRachaAun: {
			saludo: 'Aquí no hay ninguna baldosa todavía. ¡Completamos la semana y pongo la primera!',
			girar: 'Pongo una baldosa por cada semana que completamos, y me subo a la pila.',
			animarse: '¡Ya empezamos! Ahora seguimos con la próxima.',
		},
		sinSesiones: {
			buscar: 'Por cada semana que completemos pongo una baldosa y me subo. ¡Todavía no tengo ninguna!',
			animarse: '¡Vamos por la primera! El botón viene justo después.',
		},
		trasDolor: {
			saludo: 'Las baldosas esperan, sin apuro. Primero, que te sientas bien.',
			saludar: 'Cuando vuelvas, seguimos desde aquí.',
		},
	},
} as const;
