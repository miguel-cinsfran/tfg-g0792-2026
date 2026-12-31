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

const escalonNoLlega = (nombre: string): string =>
	`El escalón de esta semana ya no se completa${conNombre(nombre)}. El lunes empezamos otro.`;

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
			: 'Sin barra no te puedo poner ejercicios de tirar. Si consigues una, avísame en Equipo.',
		zonas: (zonas: readonly Zona[]): string =>
			`Hmmm… veo que tienes dolores en ${enlistar(zonas.map((z) => ARTICULO_ZONA[z]))}. No te pongo ejercicios que usen ${zonas.length === 1 ? 'esa zona' : 'esas zonas'}, entonces.`,
		cambiar: (nombre: string): string =>
			`¿Cambió algo${conNombre(nombre)}? Corrígelo aquí mismo y lo uso desde la próxima sesión.`,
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
		escalonNoLlega,
		conRacha: {
			saludo: (racha: number, nombre: string): string => racha === 1
				? `¡Primera semana completa${conNombre(nombre)}! Por cada una pongo un escalón y me subo.`
				: racha <= 6
					? `¡Ya van ${racha} semanas seguidas${conNombre(nombre)}! Tengo un escalón por cada una.`
					: `¡${racha} semanas seguidas${conNombre(nombre)}! No entran más escalones, y ya me da un poco de vértigo. ¡Qué bueno!`,
			semana: (hechas: number, meta: number, nombre: string): string => hechas === 0
				? `El escalón de esta semana está sin empezar${conNombre(nombre)}.`
				: `El escalón de esta semana lleva ${hechas} de ${formatearDias(meta)}${conNombre(nombre)}.`,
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
				? '¿Viste mis escalones? Juraría que los dejé aquí.'
				: `${nombre.trim()}, ¿viste mis escalones? Juraría que los dejé aquí.`,
			suspirar: (semanas: number): string => `Ah, ya me acordé: ${
				semanas === 1 ? 'la semana pasada' : `hace ${semanas} semanas`
			} no llegamos y se cortó la racha.`,
			buscar: (sesiones: number, nombre: string): string =>
				`Las ${sesiones} sesiones que hicimos siguen aquí${conNombre(nombre)}. Esas no se borran. Eso sí, un poco de polvo sí que tienen…`,
			animarse: (faltan: number, diasRestantes: number, nombre: string): string =>
				faltan > diasRestantes
					? `Esta semana ya no llegamos${conNombre(nombre)}. El lunes empezamos otra.`
					: `Con ${faltan === 1 ? 'un día' : `${faltan} días`} más esta semana pongo el primer escalón.`,
		},
		retomando: {
			saludo: (hechas: number, meta: number, alcanzan: boolean, nombre: string): string =>
				alcanzan
					? `Empezamos un escalón nuevo${conNombre(nombre)}. Ya lleva ${hechas} de ${formatearDias(meta)}.`
					: escalonNoLlega(nombre),
			contar: (mejorRacha: number): string => mejorRacha === 1
				? 'Cuando lo terminemos, me subo. Una vez ya completamos una semana.'
				: `Cuando lo terminemos, me subo. Nuestro récord es de ${mejorRacha} semanas seguidas.`,
			sesiones: (sesiones: number, nombre: string): string =>
				`Las ${sesiones} sesiones que hicimos siguen aquí${conNombre(nombre)}. Esas no se borran.`,
		},
		sinRachaAun: {
			saludo: (alcanzan: boolean, nombre: string): string =>
				alcanzan
					? `Este escalón es el de esta semana${conNombre(nombre)}. Cuando lo terminemos, me subo.`
					: escalonNoLlega(nombre),
			contar: (hechas: number, meta: number, nombre: string): string =>
				`Esta semana llevamos ${hechas} de ${formatearDias(meta)}${conNombre(nombre)}.`,
			rascar: (tiempo: string): string =>
				`Vaya, hasta ahora sumamos… hmm… ¡${tiempo} de entrenamiento!`,
		},
		sinSesiones: {
			saludo: (nombre: string): string =>
				`Este es nuestro primer escalón${conNombre(nombre)}. Se construye con los días que entrenemos.`,
			contar: (meta: number): string => meta === 1
				? 'Lleva un solo bloque, porque tu plan es de un día por semana. Todavía no lo pusimos.'
				: `Lleva ${meta} bloques, uno por cada día de tu plan. Todavía no pusimos ninguno.`,
			animarse: (nombre: string): string =>
				`¿Hacemos la primera sesión${conNombre(nombre)}? El botón está justo después de mí.`,
		},
		trasDolor: {
			saludo: (nombre: string): string =>
				`Los escalones pueden esperar${conNombre(nombre)}. Primero, que se te pase el dolor.`,
			saludar: 'Seguimos cuando puedas. Si el dolor no se va, consulta a un profesional.',
		},
	},
} as const;
