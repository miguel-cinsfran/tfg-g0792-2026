import type { Objetivo, Patron, TipoSesion, Zona } from '$lib/motor/schema';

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

const DESCRIPCIONES_OBJETIVO: Record<Objetivo, string> = {
	fuerza: 'Pocas repeticiones de la variante más difícil que puedas hacer, con descansos largos',
	hipertrofia: 'Aumento de masa muscular con 8 a 12 repeticiones, cerca de tu límite',
	resistencia:
		'Muchas repeticiones con descansos cortos. Recomendado si quieres bajar de peso, aunque el peso depende sobre todo de la alimentación',
};

export function etiquetaObjetivo(objetivo: Objetivo): string {
	return ETIQUETAS_OBJETIVO[objetivo];
}

export function descripcionObjetivo(objetivo: Objetivo): string {
	return DESCRIPCIONES_OBJETIVO[objetivo];
}
