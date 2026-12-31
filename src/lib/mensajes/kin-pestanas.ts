// Lo que Kin dice en Ejercicios, Progreso y Perfil.

import type { Objetivo, Zona } from '$lib/motor/schema';
import { conNombre } from '$lib/ui/texto';
import { enlistar, formatearDias } from './formato';
import { diaCorrido } from '$lib/kin/memoria';

const ARTICULO_ZONA: Record<Zona, string> = {
	hombros: 'los hombros',
	codos: 'los codos',
	muñecas: 'las muñecas',
	cuello: 'el cuello',
	lumbar: 'la zona lumbar',
	cadera: 'la cadera',
	rodillas: 'las rodillas',
	tobillos: 'los tobillos',
};

const baldosaNoLlega = (nombre: string): string =>
	`Esta semana ya no se llena${conNombre(nombre)}. El lunes traigo una baldosa nueva.`;

export const KIN_PESTANAS = {
	perfil: {
		saludo: (nombre: string, ahora: number): string => [
			`¡Justo estaba leyendo tu ficha${conNombre(nombre)}! La uso para preparar cada sesión.`,
			`Aquí tengo todo lo que me dijiste${conNombre(nombre)}. Completo y seguro en mis manos.`,
		][diaCorrido(ahora) % 2]!,
		objetivo: (objetivo: Objetivo, nombre: string): string => {
			const c = conNombre(nombre);
			switch (objetivo) {
				case 'fuerza':
					return `Hmmm… Elegiste entrenar fuerza${c}: pocas repeticiones y descansos largos. A mí me gustan los descansos.`;
				case 'hipertrofia':
					return `Hmmm… Elegiste ganar masa muscular${c}. Yo ya estoy practicando la pose para la selfie frente al espejo.`;
				case 'resistencia':
					return `Elegiste entrenar resistencia${c}: muchas repeticiones y poco descanso. ¡Ya empecé a sudar!`;
			}
		},
		dias: (diasSemana: number, nombre: string): string =>
			`Conque ${diasSemana} días por semana${conNombre(nombre)}. ¡Bueno, espero verte por aquí con frecuencia, entonces!`,
		duracion: (minutos: number): string =>
			`Uy, hasta ${minutos} minutos por sesión. A mí se me pasan volando.`,
		anclaje: (tieneAnclaje: boolean): string => tieneAnclaje
			? 'Tienes dónde colgarte, así que también te pongo ejercicios de tirar.'
			: 'Sin barra no te puedo poner ejercicios de tirar. Si consigues una, avísame en Configuración.',
		zonas: (zonas: readonly Zona[]): string =>
			`Hmmm… veo que tienes dolores en ${enlistar(zonas.map((z) => ARTICULO_ZONA[z]))}. No te pongo ejercicios que usen ${zonas.length === 1 ? 'esa zona' : 'esas zonas'}, entonces.`,
		cambiar: (nombre: string): string =>
			`¿Cambió algo${conNombre(nombre)}? Corrígelo en Configuración y lo uso desde la próxima sesión.`,
	},
	ejercicios: {
		saludo: (nombre: string, ahora: number): string => [
			`¿Qué ejercicio quieres ver${conNombre(nombre)}? Yo mientras sigo saltando la cuerda, que si no me atrofio.`,
			`Entra en el que quieras${conNombre(nombre)}, y te muestro cómo se hace.`,
		][diaCorrido(ahora) % 2]!,
		perdido: 'Iba por el salto cien… bueno, me perdí. Empiezo otra vez.',
		masHecho: (ejercicio: string, series: number, nombre: string): string =>
			`Lo que más hicimos hasta ahora es ${ejercicio}${conNombre(nombre)}: ${series === 1 ? 'una serie' : `${series} series`}.`,
		primero: (ejercicio: string, nombre: string): string =>
			`Todavía no hicimos ninguno${conNombre(nombre)}. El primero va a ser ${ejercicio}.`,
		variantes: (
			movimiento: string,
			actual: string,
			nombre: string,
			siguiente?: { nombre: string; esSiguiente: boolean },
		): string => {
			if (siguiente === undefined) {
				return `${movimiento} ya llegamos al último${conNombre(nombre)}: ${actual}.`;
			}
			return siguiente.esSiguiente
				? `${movimiento} vamos por ${actual}. Después sigue ${siguiente.nombre}.`
				: `${movimiento} vamos por ${actual}.`;
		},
	},
	progreso: {
		baldosaNoLlega,
		conRacha: {
			saludo: (racha: number, nombre: string): string => racha === 1
				? `¡Primera semana completa${conNombre(nombre)}! Por cada una pongo una baldosa y me subo.`
				: racha <= 6
					? `¡Ya van ${racha} semanas seguidas${conNombre(nombre)}! Tengo una baldosa por cada una.`
					: `¡${racha} semanas seguidas${conNombre(nombre)}! No entran más baldosas, y ya me da un poco de vértigo. ¡Qué bueno!`,
			semana: (hechas: number, meta: number, nombre: string): string => hechas === 0
				? `La baldosa de esta semana todavía está vacía${conNombre(nombre)}.`
				: `La baldosa de esta semana lleva ${hechas} de ${formatearDias(meta)}${conNombre(nombre)}.`,
			lejos: (tiempo: string, nombre: string): string =>
				`¡Hey${conNombre(nombre)}! ¿Sabías que llevamos ${tiempo} entre todas las sesiones?`,
			tantear: (meta: number): string =>
				`Si una semana no llegamos a ${formatearDias(meta)}, me voy a tener que bajar y empezar otra vez.`,
			festejar: (
				racha: number,
				mejorRacha: number,
				nombre: string,
				semanaCompleta: boolean,
			): string => mejorRacha > racha
				? `¿Sabías que nuestro récord es de ${mejorRacha} semanas${conNombre(nombre)}? Nos faltan ${mejorRacha - racha + 1} para pasarlo.`
				: `Este es nuestro récord${conNombre(nombre)}. ¿Lo pasamos ${semanaCompleta ? 'la semana que viene' : 'esta semana'}?`,
		},
		rachaPerdida: {
			saludo: (nombre: string): string => nombre.trim() === ''
				? '¿Viste mis baldosas? Juraría que las dejé aquí.'
				: `${nombre.trim()}, ¿viste mis baldosas? Juraría que las dejé aquí.`,
			suspirar: (semanas: number): string => `Ah, ya me acordé: ${
				semanas === 1 ? 'la semana pasada' : `hace ${semanas} semanas`
			} no llegamos y se cortó la racha.`,
			buscar: (sesiones: number, nombre: string): string =>
				`Las ${sesiones} sesiones que hicimos siguen aquí${conNombre(nombre)}. Esas no se borran. Eso sí, un poco de polvo sí que tienen…`,
			animarse: (faltan: number, diasRestantes: number, nombre: string): string =>
				faltan > diasRestantes
					? `Esta semana ya no llegamos${conNombre(nombre)}. El lunes empezamos otra.`
					: `Con ${faltan === 1 ? 'un día' : `${faltan} días`} más esta semana pongo la primera baldosa.`,
		},
		retomando: {
			saludo: (hechas: number, meta: number, alcanzan: boolean, nombre: string): string =>
				alcanzan
					? `Empezamos una baldosa nueva${conNombre(nombre)}. Ya lleva ${hechas} de ${formatearDias(meta)}.`
					: baldosaNoLlega(nombre),
			contar: (mejorRacha: number): string => mejorRacha === 1
				? 'Cuando la llenemos, me subo. Una vez ya completamos una semana.'
				: `Cuando la llenemos, me subo. Nuestro récord es de ${mejorRacha} semanas seguidas.`,
			sesiones: (sesiones: number, nombre: string): string =>
				`Las ${sesiones} sesiones que hicimos siguen aquí${conNombre(nombre)}. Esas no se borran.`,
		},
		sinRachaAun: {
			saludo: (alcanzan: boolean, nombre: string): string =>
				alcanzan
					? `Esta baldosa es la de esta semana${conNombre(nombre)}. Cuando la llenemos, me subo.`
					: baldosaNoLlega(nombre),
			contar: (hechas: number, meta: number, nombre: string): string =>
				`Esta semana llevamos ${hechas} de ${formatearDias(meta)}${conNombre(nombre)}.`,
			rascar: (tiempo: string): string =>
				`Vaya, hasta ahora sumamos… hmm… ¡${tiempo} de entrenamiento!`,
		},
		sinSesiones: {
			saludo: (nombre: string): string =>
				`Aquí está nuestra primera baldosa${conNombre(nombre)}. Se llena con los días que entrenemos.`,
			contar: (meta: number): string => meta === 1
				? 'Tiene un solo lugar, porque tu plan es de un día por semana. Por ahora está vacío.'
				: `Tiene ${meta} lugares, uno por cada día de tu plan. Por ahora están vacíos.`,
			animarse: (nombre: string): string =>
				`¿Hacemos la primera sesión${conNombre(nombre)}? El botón está justo después de mí.`,
		},
		trasDolor: {
			saludo: (nombre: string): string =>
				`Las baldosas pueden esperar${conNombre(nombre)}. Primero, que se te pase el dolor.`,
			saludar: 'Seguimos cuando puedas. Si el dolor no se va, consulta a un profesional.',
		},
	},
} as const;
