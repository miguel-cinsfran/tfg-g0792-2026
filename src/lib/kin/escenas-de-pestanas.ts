// Qué hace Kin en cada pestaña, sin tocar el DOM, el audio ni el reloj.

import {
	GESTOS_BALDOSAS, GESTOS_CUERDA, GESTOS_LECTURA, GESTOS_PERDIDO, idDeGesto,
} from '$lib/figuras/gestos-kin';
import {
	KIN_CUERDA_ID, KIN_DE_PIE_ID, KIN_LECTURA_ID, KIN_TRISTE_ID,
} from '$lib/figuras/poses-kin';
import { KIN_PESTANAS } from '$lib/mensajes/kin-pestanas';
import { formatearTiempoTotal } from '$lib/mensajes/formato';
import { etiquetaPatron } from '$lib/catalogo/etiquetas';
import { PATRONES, type Ejercicio, type EstadoEjercicio, type Patron, type Perfil } from '$lib/motor/schema';
import { cadenaDe, relacionConPersona } from '$lib/motor/variante-actual';
import { enMinuscula } from '$lib/ui/texto';
import type { EscenaKin, RespuestaEscenaKin } from './escena';
import type { MemoriaKin } from './memoria';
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
const GESTOS_DE_SEMANA: readonly string[] = [
	idDeGesto('semana', 'contar'),
	idDeGesto('pie', 'respirar'),
	idDeGesto('pie', 'peso'),
	idDeGesto('pie', 'estirar'),
	idDeGesto('pie', 'musculos'),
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

const PATRONES_VERBO: ReadonlySet<Patron> = new Set(['PUSH_H', 'PUSH_V', 'PULL_H', 'PULL_V']);

export function escenaDePerfil(perfil: Perfil, ahora: number): EscenaKin {
	const nombre = perfil.nombre ?? '';
	return {
		clave: 'perfil',
		texto: KIN_PESTANAS.perfil.saludo(nombre, ahora),
		espera: KIN_LECTURA_ID,
		gestos: GESTOS_LECTURA,
		saludo: gesto(idDeGesto('lectura', 'asentir')),
		respuestas: [
			{ texto: KIN_PESTANAS.perfil.objetivo(perfil.objetivo, nombre), movimiento: gesto(idDeGesto('lectura', 'pensar')) },
			{ texto: KIN_PESTANAS.perfil.dias(perfil.dias_semana, nombre), movimiento: gesto(idDeGesto('lectura', 'asentir')) },
			{ texto: KIN_PESTANAS.perfil.duracion(perfil.duracion_sesion_min), movimiento: gesto(idDeGesto('lectura', 'acomodar')) },
			{ texto: KIN_PESTANAS.perfil.anclaje(perfil.tiene_anclaje), movimiento: gesto(idDeGesto('lectura', 'recorrer')) },
			...(perfil.zonas_dolor_preexistente.length > 0
				? [{ texto: KIN_PESTANAS.perfil.zonas(perfil.zonas_dolor_preexistente), movimiento: gesto(idDeGesto('lectura', 'rascar')) }]
				: []),
			{ texto: KIN_PESTANAS.perfil.cambiar(nombre), movimiento: gesto(idDeGesto('lectura', 'mostrar')) },
		],
		voz: 'kin-perfil',
		pila: 0,
		alEntrar: idDeGesto('lectura', 'recorrer'),
	};
}

function respuestaSobreEjercicio(
	memoria: MemoriaKin | null,
	primerEjercicio: string,
	nombre: string,
): RespuestaEscenaKin | undefined {
	if (memoria?.ejercicioMasHecho) {
		return {
			texto: KIN_PESTANAS.ejercicios.masHecho(
				enMinuscula(memoria.ejercicioMasHecho.nombre),
				memoria.ejercicioMasHecho.series,
				nombre,
			),
			movimiento: gesto(idDeGesto('cuerda', 'en-un-pie')),
		};
	}
	if (primerEjercicio !== '') {
		return {
			texto: KIN_PESTANAS.ejercicios.primero(enMinuscula(primerEjercicio), nombre),
			movimiento: gesto(idDeGesto('cuerda', 'en-un-pie')),
		};
	}
	return undefined;
}

function fraseVarianteActual(
	actual: Ejercicio,
	patron: Patron,
	perfil: Perfil,
	estados: readonly EstadoEjercicio[],
	catalogo: readonly Ejercicio[],
	nombre: string,
): string {
	const cadena = cadenaDe(actual, catalogo);
	const indice = cadena.findIndex((e) => e.id === actual.id);
	const siguiente = cadena[indice + 1];
	const relacion = siguiente === undefined
		? undefined
		: relacionConPersona(siguiente, perfil, estados, catalogo);
	const movimiento = `${PATRONES_VERBO.has(patron) ? 'Para' : 'En'} ${etiquetaPatron(patron)}`;
	return KIN_PESTANAS.ejercicios.variantes(
		movimiento,
		enMinuscula(actual.nombre),
		nombre,
		siguiente === undefined
			? undefined
			: { nombre: enMinuscula(siguiente.nombre), esSiguiente: relacion === 'siguiente' },
	);
}

function respuestasPorMovimiento(
	perfil: Perfil | null | undefined,
	estados: readonly EstadoEjercicio[],
	catalogo: readonly Ejercicio[],
	nombre: string,
	memoria: MemoriaKin | null,
	primerEjercicio: string,
): RespuestaEscenaKin[] {
	const respuestas: RespuestaEscenaKin[] = [
		{ texto: KIN_PESTANAS.ejercicios.perdido, movimiento: gesto(idDeGesto('cuerda', 'saltar')) },
	];
	if (!perfil) {
		return respuestas;
	}
	const sobreEjercicio = respuestaSobreEjercicio(memoria, primerEjercicio, nombre);
	if (sobreEjercicio) {
		respuestas.push(sobreEjercicio);
	}
	let indiceMovimiento = 0;
	for (const patron of PATRONES) {
		const actuales = catalogo.filter((ej) => ej.patron === patron
			&& relacionConPersona(ej, perfil, estados, catalogo) === 'actual');
		for (const actual of actuales) {
			respuestas.push({
				texto: fraseVarianteActual(actual, patron, perfil, estados, catalogo, nombre),
				movimiento: gesto(GESTOS_CUERDA[indiceMovimiento % GESTOS_CUERDA.length]!),
			});
			indiceMovimiento += 1;
		}
	}
	return respuestas;
}

export function escenaDeEjercicios({
	perfil,
	estados,
	catalogo,
	nombre,
	ahora,
	memoria,
	primerEjercicio,
}: {
	perfil: Perfil | null | undefined;
	estados: readonly EstadoEjercicio[];
	catalogo: readonly Ejercicio[];
	nombre: string;
	ahora: number;
	memoria: MemoriaKin | null;
	primerEjercicio: string;
}): EscenaKin {
	return {
		clave: 'ejercicios',
		texto: KIN_PESTANAS.ejercicios.saludo(nombre, ahora),
		espera: KIN_CUERDA_ID,
		gestos: GESTOS_CUERDA,
		saludo: gesto(idDeGesto('cuerda', 'saltar')),
		respuestas: respuestasPorMovimiento(
			perfil, estados, catalogo, nombre, memoria, primerEjercicio,
		),
		voz: 'kin-inicio',
		vocesPropias: VOZ_SALTOS,
		pila: 0,
		alEntrar: idDeGesto('cuerda', 'saltar'),
	};
}

function escenaConRacha(m: MemoriaKin): EscenaKin {
	const c = KIN_PESTANAS.progreso.conRacha;
	return {
		clave: 'conRacha',
		texto: c.saludo(m.racha, m.nombre),
		espera: KIN_DE_PIE_ID,
		gestos: GESTOS_CON_RACHA,
		saludo: gesto(idDeGesto('baldosas', 'festejar')),
		respuestas: [
			m.semanaCompleta
				? { texto: c.lejos(formatearTiempoTotal(m.tiempoMinutos), m.nombre), movimiento: gesto(idDeGesto('baldosas', 'lejos')) }
				: { texto: c.semana(m.hechasSemana, m.meta, m.nombre), movimiento: gesto(idDeGesto('baldosas', 'abajo')) },
			{ texto: c.tantear(m.meta), movimiento: gesto(idDeGesto('baldosas', 'tantear')) },
			{ texto: c.festejar(m.racha, m.mejorRacha, m.nombre, m.semanaCompleta), movimiento: gesto(idDeGesto('baldosas', 'festejar')) },
		],
		voz: 'kin-progreso',
		pila: Math.min(m.racha, 6),
		alEntrar: idDeGesto('baldosas', m.semanaCompleta ? 'festejar' : 'tantear'),
		semana: m.semanaCompleta ? undefined : { hechas: m.hechasSemana, meta: m.meta },
	};
}

function escenaRachaPerdida(m: MemoriaKin): EscenaKin {
	const c = KIN_PESTANAS.progreso.rachaPerdida;
	const alcanzan = m.faltanSemana <= m.diasRestantes;
	return {
		clave: 'rachaPerdida',
		texto: c.saludo(m.nombre),
		espera: KIN_TRISTE_ID,
		gestos: GESTOS_RACHA_PERDIDA,
		saludo: gesto(idDeGesto('perdido', 'girar')),
		respuestas: [
			{ texto: c.suspirar(m.semanasDesdeCorte ?? 1), movimiento: gesto(idDeGesto('perdido', 'rascar')) },
			{ texto: c.buscar(m.sesiones, m.nombre), movimiento: gesto(idDeGesto('perdido', 'buscar')) },
			{
				texto: c.animarse(m.faltanSemana, m.diasRestantes, m.nombre),
				movimiento: gesto(idDeGesto('perdido', alcanzan ? 'animarse' : 'suspirar')),
			},
		],
		voz: 'kin-triste',
		pila: 0,
		alEntrar: idDeGesto('perdido', 'girar'),
	};
}

function escenaRetomando(m: MemoriaKin): EscenaKin {
	const c = KIN_PESTANAS.progreso.retomando;
	const alcanzan = m.faltanSemana <= m.diasRestantes;
	return {
		clave: 'retomando',
		texto: c.saludo(m.hechasSemana, m.meta, alcanzan, m.nombre),
		espera: KIN_DE_PIE_ID,
		gestos: GESTOS_DE_SEMANA,
		saludo: gesto(idDeGesto('semana', 'contar')),
		respuestas: [
			{ texto: c.contar(m.mejorRacha), movimiento: gesto(idDeGesto('semana', 'contar')) },
			{ texto: c.sesiones(m.sesiones, m.nombre), movimiento: gesto(idDeGesto('pie', 'musculos')) },
		],
		voz: 'kin-inicio',
		pila: 0,
		alEntrar: idDeGesto('semana', 'contar'),
		semana: { hechas: m.hechasSemana, meta: m.meta },
	};
}

function escenaSinRachaAun(m: MemoriaKin): EscenaKin {
	const c = KIN_PESTANAS.progreso.sinRachaAun;
	const alcanzan = m.faltanSemana <= m.diasRestantes;
	return {
		clave: 'sinRachaAun',
		texto: c.saludo(alcanzan, m.nombre),
		espera: KIN_DE_PIE_ID,
		gestos: GESTOS_DE_SEMANA,
		saludo: gesto(idDeGesto('semana', 'contar')),
		respuestas: [
			{ texto: c.contar(m.hechasSemana, m.meta, m.nombre), movimiento: gesto(idDeGesto('semana', 'contar')) },
			...(m.sesiones > 0
				? [{ texto: c.rascar(formatearTiempoTotal(m.tiempoMinutos)), movimiento: gesto(idDeGesto('pie', 'musculos')) }]
				: []),
		],
		voz: 'kin-inicio',
		pila: 0,
		alEntrar: idDeGesto('semana', 'contar'),
		semana: { hechas: m.hechasSemana, meta: m.meta },
	};
}

function escenaSinSesiones(m: MemoriaKin): EscenaKin {
	const c = KIN_PESTANAS.progreso.sinSesiones;
	return {
		clave: 'sinSesiones',
		texto: c.saludo(m.nombre),
		espera: KIN_DE_PIE_ID,
		gestos: GESTOS_DE_SEMANA,
		saludo: gesto(idDeGesto('semana', 'contar')),
		respuestas: [
			{ texto: c.contar(m.meta), movimiento: gesto(idDeGesto('semana', 'contar')) },
			{ texto: c.animarse(m.nombre), movimiento: gesto(idDeGesto('pie', 'musculos')) },
		],
		voz: 'kin-inicio',
		pila: 0,
		alEntrar: idDeGesto('semana', 'contar'),
		semana: { hechas: m.hechasSemana, meta: m.meta },
	};
}

function escenaTrasDolor(m: MemoriaKin): EscenaKin {
	const c = KIN_PESTANAS.progreso.trasDolor;
	return {
		clave: 'trasDolor',
		texto: c.saludo(m.nombre),
		espera: KIN_DE_PIE_ID,
		gestos: GESTOS_TRAS_DOLOR,
		saludo: gesto(idDeGesto('pie', 'respirar')),
		respuestas: [
			{ texto: c.saludar, movimiento: gesto(idDeGesto('pie', 'saludar')) },
		],
		voz: 'kin-inicio',
		pila: 0,
		alEntrar: idDeGesto('pie', 'respirar'),
	};
}

export function escenaDeProgreso(situacion: SituacionProgreso, m: MemoriaKin): EscenaKin {
	switch (situacion) {
		case 'conRacha': return escenaConRacha(m);
		case 'retomando': return escenaRetomando(m);
		case 'rachaPerdida': return escenaRachaPerdida(m);
		case 'sinRachaAun': return escenaSinRachaAun(m);
		case 'sinSesiones': return escenaSinSesiones(m);
		case 'trasDolor': return escenaTrasDolor(m);
	}
}
