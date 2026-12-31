// Qué hace Kin en cada pestaña, sin tocar el DOM, el audio ni el reloj.

import {
	GESTOS_BALDOSAS, GESTOS_CUERDA, GESTOS_LECTURA, GESTOS_PERDIDO, idDeGesto,
} from '$lib/figuras/gestos-kin';
import {
	KIN_CUERDA_ID, KIN_DE_PIE_ID, KIN_LECTURA_ID, KIN_PERDIDO_ID,
} from '$lib/figuras/poses-kin';
import { KIN_PESTANAS } from '$lib/mensajes/kin-pestanas';
import { M } from '$lib/mensajes/ui';
import { etiquetaPatron } from '$lib/catalogo/etiquetas';
import { PATRONES } from '$lib/motor/schema';
import type { Ejercicio, EstadoEjercicio, Perfil } from '$lib/motor/schema';
import { relacionConPersona } from '$lib/motor/variante-actual';
import type { EscenaKin, RespuestaEscenaKin } from './escena';
import type { SituacionProgreso } from './situacion-progreso';

const gesto = (id: string): { tipo: 'gesto'; id: string } => ({ tipo: 'gesto', id });

const GESTOS_CON_RACHA: readonly string[] = [
	...GESTOS_BALDOSAS,
	idDeGesto('pie', 'musculos'),
	idDeGesto('pie', 'saltitos'),
	idDeGesto('pie', 'estirar'),
];
const GESTOS_RACHA_PERDIDA: readonly string[] = GESTOS_PERDIDO
	.filter((id) => id !== idDeGesto('perdido', 'animarse'));
const GESTOS_SIN_RACHA: readonly string[] = [
	idDeGesto('perdido', 'girar'),
	idDeGesto('perdido', 'buscar'),
	idDeGesto('perdido', 'rascar'),
];
const GESTOS_TRAS_DOLOR: readonly string[] = [
	idDeGesto('pie', 'respirar'),
	idDeGesto('pie', 'peso'),
	idDeGesto('pie', 'mirar'),
	idDeGesto('pie', 'estirar'),
];

const VOZ_SALTOS: Readonly<Partial<Record<string, 'kin-ejercicios'>>> = {
	[idDeGesto('cuerda', 'saltar')]: 'kin-ejercicios',
	[idDeGesto('cuerda', 'en-un-pie')]: 'kin-ejercicios',
};

const ESCENA_PERFIL: EscenaKin = {
	clave: 'perfil',
	texto: KIN_PESTANAS.perfil.saludo,
	espera: KIN_LECTURA_ID,
	gestos: GESTOS_LECTURA,
	saludo: gesto(idDeGesto('lectura', 'asentir')),
	respuestas: [
		{ texto: KIN_PESTANAS.perfil.recorrer, movimiento: gesto(idDeGesto('lectura', 'recorrer')) },
		{ texto: KIN_PESTANAS.perfil.acercar, movimiento: gesto(idDeGesto('lectura', 'acercar')) },
		{ texto: KIN_PESTANAS.perfil.pensar, movimiento: gesto(idDeGesto('lectura', 'pensar')) },
	],
	voz: 'kin-perfil',
	pila: 0,
	alEntrar: idDeGesto('lectura', 'recorrer'),
};

const LEJOS: RespuestaEscenaKin = {
	texto: KIN_PESTANAS.progreso.conRacha.lejos,
	movimiento: gesto(idDeGesto('baldosas', 'lejos')),
};
const TANTEAR: RespuestaEscenaKin = {
	texto: KIN_PESTANAS.progreso.conRacha.tantear,
	movimiento: gesto(idDeGesto('baldosas', 'tantear')),
};
const FESTEJAR_SIN_MEJOR: RespuestaEscenaKin = {
	texto: KIN_PESTANAS.progreso.conRacha.festejar(0),
	movimiento: gesto(idDeGesto('baldosas', 'festejar')),
};
const FESTEJAR_CON_MEJOR = (mejor: number): RespuestaEscenaKin => ({
	texto: KIN_PESTANAS.progreso.conRacha.festejar(mejor),
	movimiento: gesto(idDeGesto('baldosas', 'festejar')),
});

const RESPUESTAS_RACHA_PERDIDA: readonly RespuestaEscenaKin[] = [
	{ texto: KIN_PESTANAS.progreso.rachaPerdida.suspirar, movimiento: gesto(idDeGesto('perdido', 'suspirar')) },
	{ texto: KIN_PESTANAS.progreso.rachaPerdida.buscar, movimiento: gesto(idDeGesto('perdido', 'buscar')) },
	{ texto: KIN_PESTANAS.progreso.rachaPerdida.animarse, movimiento: gesto(idDeGesto('perdido', 'animarse')) },
];
const RESPUESTAS_SIN_RACHA_AUN: readonly RespuestaEscenaKin[] = [
	{ texto: KIN_PESTANAS.progreso.sinRachaAun.girar, movimiento: gesto(idDeGesto('perdido', 'girar')) },
	{ texto: KIN_PESTANAS.progreso.sinRachaAun.animarse, movimiento: gesto(idDeGesto('perdido', 'animarse')) },
];
const RESPUESTAS_SIN_SESIONES: readonly RespuestaEscenaKin[] = [
	{ texto: KIN_PESTANAS.progreso.sinSesiones.buscar, movimiento: gesto(idDeGesto('perdido', 'buscar')) },
	{ texto: KIN_PESTANAS.progreso.sinSesiones.animarse, movimiento: gesto(idDeGesto('perdido', 'animarse')) },
];
const RESPUESTAS_TRAS_DOLOR: readonly RespuestaEscenaKin[] = [
	{ texto: KIN_PESTANAS.progreso.trasDolor.saludar, movimiento: gesto(idDeGesto('pie', 'saludar')) },
];

export function escenaDePerfil(): EscenaKin {
	return ESCENA_PERFIL;
}

export function escenaDeEjercicios(
	perfil: Perfil | null | undefined,
	estados: readonly EstadoEjercicio[],
	catalogo: readonly Ejercicio[],
): EscenaKin {
	const respuestas: RespuestaEscenaKin[] = [];
	if (perfil) {
		for (const [i, patron] of PATRONES.entries()) {
			const nombres = catalogo
				.filter((ej) => ej.patron === patron
					&& relacionConPersona(ej, perfil, estados, catalogo) === 'actual')
				.map((ej) => ej.nombre);
			if (nombres.length > 0) {
				respuestas.push({
					texto: KIN_PESTANAS.ejercicios.variantes(etiquetaPatron(patron), nombres),
					movimiento: gesto(GESTOS_CUERDA[i % GESTOS_CUERDA.length]!),
				});
			}
		}
	}
	return {
		clave: 'ejercicios',
		texto: KIN_PESTANAS.ejercicios.saludo,
		espera: KIN_CUERDA_ID,
		gestos: GESTOS_CUERDA,
		saludo: gesto(idDeGesto('cuerda', 'saltar')),
		respuestas,
		voz: 'kin-inicio',
		vocesPropias: VOZ_SALTOS,
		pila: 0,
		alEntrar: idDeGesto('cuerda', 'saltar'),
	};
}

const ESCENA_RACHA_PERDIDA: EscenaKin = {
	clave: 'rachaPerdida',
	texto: KIN_PESTANAS.progreso.rachaPerdida.saludo,
	espera: KIN_PERDIDO_ID,
	gestos: GESTOS_RACHA_PERDIDA,
	saludo: gesto(idDeGesto('perdido', 'girar')),
	respuestas: RESPUESTAS_RACHA_PERDIDA,
	voz: 'kin-triste',
	pila: 0,
	alEntrar: idDeGesto('perdido', 'girar'),
};

const ESCENA_SIN_RACHA_AUN: EscenaKin = {
	clave: 'sinRachaAun',
	texto: KIN_PESTANAS.progreso.sinRachaAun.saludo,
	espera: KIN_PERDIDO_ID,
	gestos: GESTOS_SIN_RACHA,
	saludo: gesto(idDeGesto('perdido', 'buscar')),
	respuestas: RESPUESTAS_SIN_RACHA_AUN,
	voz: 'kin-inicio',
	pila: 0,
	alEntrar: idDeGesto('perdido', 'buscar'),
};

const ESCENA_SIN_SESIONES: EscenaKin = {
	clave: 'sinSesiones',
	texto: M.progreso.sinSesiones,
	espera: KIN_PERDIDO_ID,
	gestos: GESTOS_SIN_RACHA,
	saludo: gesto(idDeGesto('perdido', 'buscar')),
	respuestas: RESPUESTAS_SIN_SESIONES,
	voz: 'kin-inicio',
	pila: 0,
	alEntrar: idDeGesto('perdido', 'buscar'),
};

const ESCENA_TRAS_DOLOR: EscenaKin = {
	clave: 'trasDolor',
	texto: KIN_PESTANAS.progreso.trasDolor.saludo,
	espera: KIN_DE_PIE_ID,
	gestos: GESTOS_TRAS_DOLOR,
	saludo: gesto(idDeGesto('pie', 'respirar')),
	respuestas: RESPUESTAS_TRAS_DOLOR,
	voz: 'kin-inicio',
	pila: 0,
	alEntrar: idDeGesto('pie', 'respirar'),
};

const ESCENAS_SIN_DATOS: Record<Exclude<SituacionProgreso, 'conRacha'>, EscenaKin> = {
	rachaPerdida: ESCENA_RACHA_PERDIDA,
	sinRachaAun: ESCENA_SIN_RACHA_AUN,
	sinSesiones: ESCENA_SIN_SESIONES,
	trasDolor: ESCENA_TRAS_DOLOR,
};

function escenaConRacha(racha: number, mejorRacha: number): EscenaKin {
	return {
		clave: 'conRacha',
		texto: KIN_PESTANAS.progreso.conRacha.saludo(racha),
		espera: KIN_DE_PIE_ID,
		gestos: GESTOS_CON_RACHA,
		saludo: gesto(idDeGesto('baldosas', 'festejar')),
		respuestas: [LEJOS, TANTEAR, mejorRacha > racha ? FESTEJAR_CON_MEJOR(mejorRacha) : FESTEJAR_SIN_MEJOR],
		voz: 'kin-progreso',
		pila: Math.min(racha, 6),
		alEntrar: idDeGesto('baldosas', 'lejos'),
	};
}

export function escenaDeProgreso(
	situacion: SituacionProgreso,
	{ racha, mejorRacha }: { racha: number; mejorRacha: number },
): EscenaKin {
	return situacion === 'conRacha'
		? escenaConRacha(racha, mejorRacha)
		: ESCENAS_SIN_DATOS[situacion];
}
