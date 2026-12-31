// Tiempos y geometría del festejo al completar una sesión. No mide relojes ni
// toca el DOM: recibe el milisegundo y el tamaño, y dice qué dibujar.

import type { SesionCompletada } from '$lib/motor/schema';
import type { EstadoSerie } from '$lib/sesion/recorrido';
import type { Punto } from './figuras';
import { ESTILO_PERSONAJE } from './estilo-personaje';
import { respuesta } from './ritmo-figura';

export const LLEGADA_MS = 1400;
export const DURACION_MS = 2400;
export const CHISPAS = 12;

const BRAZOS_INICIO = 150;
const BRAZOS_FIN = 450;
const ACERCAMIENTO_INICIO = 300;
const SALTITO_MS = 350;
const DESVANECIMIENTO_INICIO = 2100;
const ESTALLIDOS = [450, LLEGADA_MS, LLEGADA_MS + SALTITO_MS] as const;
const DURACION_ESTALLIDO = 600;

const ESCALA_INICIAL = 0.0078;
const ESCALA_FINAL = 0.0233;
const CABEZA_INICIAL = 0.415;
const CABEZA_FINAL = 0.44;
const SALTITO_ALTURA = 0.025;
const SALTITO_BRAZOS = 0.85;
const RADIO_INICIAL = 10;
const CRECIMIENTO_ARO = 0.45;
const HUECO_CHISPA = 0.03;
const LARGO_CHISPA = 0.1;
const ARO_INTERIOR = 0.72;

export type Trazos = {
	radio: number;
	anchoBorde: number;
	anchoRelleno: number;
};

export type Chispa = {
	inicio: number;
	fin: number;
	giro: number;
	cantidad: number;
	anchoBorde: number;
	anchoRelleno: number;
};

export type Estallido = {
	indice: number;
	centro: Punto;
	aros: Trazos[];
	chispa: Chispa;
	opacidad: number;
};

export type CuadroCelebracion = {
	k: number;
	escala: number;
	cabeza: Punto;
	opacidad: number;
	estallidos: Estallido[];
};

function avance(ms: number, desde: number, hasta: number): number {
	return Math.min(1, Math.max(0, (ms - desde) / (hasta - desde)));
}

function estallidosDe(t: number, cabeza: Punto, radioCabeza: number, base: number): Estallido[] {
	const estallidos: Estallido[] = [];
	for (const [indice, inicio] of ESTALLIDOS.entries()) {
		if (t < inicio || t > inicio + DURACION_ESTALLIDO) continue;
		const paso = avance(t, inicio, inicio + DURACION_ESTALLIDO);
		const inicial = radioCabeza + RADIO_INICIAL;
		const crecimiento = base * CRECIMIENTO_ARO * respuesta(paso);
		const afuera = inicial + crecimiento;
		const aros: Trazos[] = [{ radio: afuera, anchoBorde: 9, anchoRelleno: 6 }];
		if (indice === 1) {
			aros.unshift({
				radio: inicial + crecimiento * ARO_INTERIOR,
				anchoBorde: 6,
				anchoRelleno: 3.5,
			});
		}
		const comienzoChispa = afuera + base * HUECO_CHISPA;
		estallidos.push({
			indice,
			centro: [...cabeza] as Punto,
			aros,
			chispa: {
				inicio: comienzoChispa,
				fin: comienzoChispa + base * LARGO_CHISPA,
				giro: indice === 0 ? 0 : Math.PI / CHISPAS,
				cantidad: CHISPAS,
				anchoBorde: 10,
				anchoRelleno: 7,
			},
			opacidad: 1 - paso,
		});
	}
	return estallidos;
}

export function cuadroCelebracion(ms: number, ancho: number, alto: number): CuadroCelebracion {
	const t = Math.min(DURACION_MS, Math.max(0, ms));
	const base = Math.min(ancho, alto * 0.55);
	const acercamiento = respuesta(avance(t, ACERCAMIENTO_INICIO, LLEGADA_MS));
	const escala = base * (ESCALA_INICIAL + (ESCALA_FINAL - ESCALA_INICIAL) * acercamiento);
	let alturaCabeza = alto * (CABEZA_INICIAL + (CABEZA_FINAL - CABEZA_INICIAL) * acercamiento);
	let k = respuesta(avance(t, BRAZOS_INICIO, BRAZOS_FIN));

	if (t >= LLEGADA_MS && t <= DESVANECIMIENTO_INICIO) {
		const salto = Math.sin((Math.PI * ((t - LLEGADA_MS) % SALTITO_MS)) / SALTITO_MS);
		alturaCabeza -= alto * SALTITO_ALTURA * salto;
		k = 1 - (1 - SALTITO_BRAZOS) * salto;
	}

	const cabeza: Punto = [ancho / 2, alturaCabeza];
	const radioCabeza = ESTILO_PERSONAJE.radioCabeza * escala;
	const estallidos = estallidosDe(t, cabeza, radioCabeza, base);

	return {
		k,
		escala,
		cabeza,
		opacidad: 1 - avance(t, DESVANECIMIENTO_INICIO, DURACION_MS),
		estallidos,
	};
}

export function completoTodo(
	completada: SesionCompletada,
	recorrido: EstadoSerie[][],
): boolean {
	return !completada.cancelada_por_dolor && recorrido.at(-1)?.at(-1) === 'hecha';
}
