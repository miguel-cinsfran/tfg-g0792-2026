import type { Objetivo, Patron, TipoSesion, Zona } from '$lib/motor/schema';
import { parametrosDeObjetivo, type ParametrosObjetivo } from '$lib/motor/reglas';
import { formatearTiempo } from '$lib/mensajes/formato';

const ETIQUETAS_PATRON: Record<Patron, string> = {
	PUSH_H: 'empujar hacia delante',
	PUSH_V: 'empujar hacia arriba',
	PULL_H: 'tirar hacia ti',
	PULL_V: 'tirar desde arriba',
	SQUAT: 'sentadillas',
	HINGE: 'cadera',
	UNILATERAL: 'una pierna',
	CORE: 'abdomen',
};

export function etiquetaPatron(patron: Patron): string {
	return ETIQUETAS_PATRON[patron];
}

const ETIQUETAS_TIPO_SESION: Record<TipoSesion, string> = {
	FULL_BODY: 'Cuerpo completo',
	UPPER: 'Tren superior',
	LOWER: 'Tren inferior',
};

export function etiquetaTipoSesion(tipo: TipoSesion): string {
	return ETIQUETAS_TIPO_SESION[tipo];
}
const ETIQUETAS_ZONA: Record<Zona, string> = {
	hombros: 'Hombros',
	codos: 'Codos',
	muñecas: 'Muñecas',
	cuello: 'Cuello',
	lumbar: 'Lumbar',
	cadera: 'Cadera',
	rodillas: 'Rodillas',
	tobillos: 'Tobillos',
};

export function etiquetaZona(zona: Zona): string {
	return ETIQUETAS_ZONA[zona];
}

const ETIQUETAS_OBJETIVO: Record<Objetivo, string> = {
	fuerza: 'Fuerza',
	hipertrofia: 'Hipertrofia',
	resistencia: 'Resistencia',
};

const TEXTOS_FIJOS_OBJETIVO: Record<
	Objetivo,
	{ proposito: string; variante: string; organizacion: string }
> = {
	fuerza: {
		proposito: 'Para ganar fuerza.',
		variante: ' de una variante exigente',
		organizacion: 'Los ejercicios van en parejas.',
	},
	hipertrofia: {
		proposito: 'Para ganar masa muscular.',
		variante: '',
		organizacion: 'Los ejercicios van en parejas.',
	},
	resistencia: {
		proposito: 'Para hacer más repeticiones seguidas.',
		variante: ' de una variante accesible',
		organizacion: 'Los ejercicios van en circuito.',
	},
};

export function etiquetaObjetivo(objetivo: Objetivo): string {
	return ETIQUETAS_OBJETIVO[objetivo];
}

export function descripcionObjetivo(
	objetivo: Objetivo,
	parametros: ParametrosObjetivo = parametrosDeObjetivo(objetivo),
): string {
	const fijos = TEXTOS_FIJOS_OBJETIVO[objetivo];
	return `${fijos.proposito} De ${parametros.reps_min} a ${parametros.reps_max} repeticiones${fijos.variante}, hasta ${parametros.series_por_ejercicio} series por ejercicio y ${formatearTiempo(parametros.descanso_seg)} de descanso. ${fijos.organizacion}`;
}
