// Qué hace Kin en Inicio en cada estado, sin tocar el DOM, el audio ni el reloj.

import {
	GESTOS_BASTON, GESTOS_SENTADO, idDeGesto,
} from '$lib/figuras/gestos-kin';
import { KIN_BASTON_ID, KIN_REPOSO_ID } from '$lib/figuras/poses-kin';
import { respuestasDeKin, type DatosRespuestasKin, type TemaRespuestaKin } from '$lib/mensajes/saludos-kin';
import type { EventoVozKin } from '$lib/sonido/voces-kin';

export type MovimientoDeKin =
	| { tipo: 'gesto'; id: string }
	| { tipo: 'demostrar'; id: string };

export type RespuestaEscenaKin = {
	texto: string;
	movimiento: MovimientoDeKin;
	sonido?: 'kin-feliz';
};

export type EscenaKin = {
	clave: string;
	texto: string;
	espera: string;
	gestos: readonly string[];
	saludo: MovimientoDeKin;
	respuestas: readonly RespuestaEscenaKin[];
	voz: EventoVozKin;
	vocesPropias?: Readonly<Partial<Record<string, EventoVozKin>>>;
	pila: number;
	alEntrar?: string;
	semana?: { hechas: number; meta: number };
};

type EstadoInicio = DatosRespuestasKin['estado'];

const GESTO_DE_BASTON: Record<TemaRespuestaKin, string> = {
	ejercicio: '',
	vincha: idDeGesto('baston', 'vincha'),
	lentes: idDeGesto('baston', 'anteojos'),
	ropa: idDeGesto('baston', 'cintura'),
	sesiones: idDeGesto('baston', 'musculo'),
	cosquillas: idDeGesto('baston', 'saltitos'),
	otraVez: idDeGesto('baston', 'toques'),
};

const GESTO_SENTADO: Record<TemaRespuestaKin, string> = {
	ejercicio: idDeGesto('sentado', 'respirar'),
	vincha: idDeGesto('sentado', 'vincha'),
	lentes: idDeGesto('sentado', 'anteojos'),
	ropa: idDeGesto('sentado', 'mover-pies'),
	sesiones: idDeGesto('sentado', 'musculo'),
	cosquillas: idDeGesto('sentado', 'atras'),
	otraVez: idDeGesto('sentado', 'atras'),
};

export function escenaDeInicio(
	estado: EstadoInicio,
	idEjercicio: string,
	datos: DatosRespuestasKin,
): EscenaKin {
	const sentado = estado === 'descansando';
	const gestosDelTema = sentado ? GESTO_SENTADO : GESTO_DE_BASTON;
	return {
		clave: estado,
		texto: '',
		espera: sentado ? KIN_REPOSO_ID : KIN_BASTON_ID,
		// Las listas son constantes compartidas: una lista distinta en cada
		// cálculo reiniciaría la espera de Kin.
		gestos: sentado ? GESTOS_SENTADO : GESTOS_BASTON,
		saludo: { tipo: 'gesto', id: idDeGesto(sentado ? 'sentado' : 'baston', 'saludar') },
		respuestas: respuestasDeKin(datos).map((r) => ({
			texto: r.texto,
			sonido: r.sonido,
			movimiento: r.tema === 'ejercicio' && !sentado
				? { tipo: 'demostrar', id: idEjercicio }
				: { tipo: 'gesto', id: gestosDelTema[r.tema] },
		})),
		voz: 'kin-inicio',
		pila: 0,
		alEntrar: sentado ? undefined : idDeGesto('baston', 'paso'),
	};
}
