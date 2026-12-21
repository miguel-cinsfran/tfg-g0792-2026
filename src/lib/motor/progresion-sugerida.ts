// Progresión SUGERIDA (no automática) en la sesión de chequeo. Módulo
// puro: recibe historial + catálogo + sesión y devuelve la lista de
// ejercicios listos para sugerir. NO aplica el cambio: la UI reusa
// `progresar` / `retroceder` + `guardarEstado` al confirmar una variante,
// o `estadoConRepsObjetivo` + `guardarEstado` al confirmar un número.
//
// Criterio "listo para subir" (ALG-12): en las N (= `regla`) sesiones de
// chequeo más recientes de ese ejercicio, el usuario alcanzó
// `reps_planificadas` con esfuerzo holgado (rir mayor que la reserva del
// objetivo). Criterio "cuesta sostener" (ALG-13): en esas mismas
// sesiones, la última serie quedó por debajo de `reps_planificadas` con
// rir capturado. "Sesión de chequeo" = primera no cancelada de su semana
// (mismo criterio que motor/chequeo.ts).
//
// Dentro del rango del objetivo, la propuesta es un paso (más o menos,
// sin pasar el tope ni el piso); en el extremo del rango, la variante,
// como antes. Solo se sugieren ejercicios con destino en la cadena
// (`progresion_id` para subir, `regresion_id` para bajar) cuando la
// propuesta es variante, y que NO están en reintroducción post-dolor
// (a volumen reducido alcanzan el objetivo rebajado con facilidad y no
// deberían sugerir subir; para bajar, el volumen reducido invalida la
// lectura del esfuerzo real).

import type { Ejercicio, EstadoEjercicio, Objetivo, SesionCompletada } from './schema.js';
import { esSesionDeChequeo } from './chequeo.js';
import { inicioSemana } from './racha.js';
import { parametrosDeObjetivo } from './reglas.js';

export interface SugerenciaVariante {
	ejercicio: Ejercicio;
	// Copia del destino en la cadena (`progresion_id` al subir,
	// `regresion_id` al bajar), para que la UI no confíe en la
	// inmutabilidad del catálogo.
	destino_id: string;
	sentido: 'subir' | 'bajar';
}

export interface SugerenciaReps {
	ejercicio: Ejercicio;
	sentido: 'subir' | 'bajar';
	// Lo planificado en la sesión que se cierra, con su unidad.
	valor_actual: number;
	// Lo propuesto: planificado más o menos el paso, sin pasar el
	// tope ni el piso del rango del objetivo.
	nuevo_valor: number;
	unidad: 'repeticiones' | 'segundos';
}

export type SugerenciaProgresion = SugerenciaVariante | SugerenciaReps;

// Estado que la UI guarda al confirmar un número nuevo: conserva las
// series del estado previo (o las planificadas si no hay previo) y
// escribe el número aceptado. Para variantes se sigue usando ALG-09.
export function estadoConRepsObjetivo(
	previo: EstadoEjercicio | undefined,
	ejercicio_id: string,
	series: number,
	nuevoValor: number,
): EstadoEjercicio {
	return {
		ejercicio_id,
		series_objetivo: previo?.series_objetivo ?? series,
		reps_objetivo: nuevoValor,
		bloqueado: false,
		razon_bloqueo: null,
		fecha_bloqueo: null,
		fecha_revision: null,
		fecha_ultimo_uso: previo?.fecha_ultimo_uso ?? null,
	};
}

export function esChequeoDeLaSesion(
	historial: SesionCompletada[],
	sesionActual: SesionCompletada,
): boolean {
	// El historial llega ANTES de appendear `sesionActual`, así la
	// pregunta se responde sobre el historial previo. Coincide con la
	// lectura que hará la UI al cerrar() y evaluar sugerencias.
	return esSesionDeChequeo(historial, sesionActual.fecha);
}

// Lo visto en la última serie de un chequeo: la unidad que evalúan los
// criterios de ALG-12 y ALG-13.
interface UltimaSerie {
	reps_reales: number;
	rir_declarado: number | null;
	reps_planificadas: number;
}

type CriterioChequeo = (entrada: UltimaSerie) => boolean;

function ultimaSerieDe(ejecutado: SesionCompletada['ejercicios'][number]): UltimaSerie {
	const reps_reales = ejecutado.reps_reales[ejecutado.reps_reales.length - 1] ?? 0;
	const rir_declarado = ejecutado.rir_declarado[ejecutado.rir_declarado.length - 1] ?? null;
	return { reps_reales, rir_declarado, reps_planificadas: ejecutado.reps_planificadas };
}

// "Llegó holgado" = última serie con reps reales >= objetivo y rir mayor
// que la reserva del objetivo. "Cuesta sostener" = última serie por
// debajo del objetivo con rir capturado (el valor no importa, solo que
// se preguntó). rir null = esa serie no participó del chequeo (la
// pregunta solo sale en la última serie de la sesión de chequeo), por lo
// que NO cuenta.
function cumpleSubir(entrada: UltimaSerie, reservaObjetivo: number): boolean {
	if (entrada.rir_declarado === null) return false;
	if (entrada.rir_declarado <= reservaObjetivo) return false;
	return entrada.reps_reales >= entrada.reps_planificadas;
}

function cumpleBajar(entrada: UltimaSerie): boolean {
	if (entrada.rir_declarado === null) return false;
	return entrada.reps_reales < entrada.reps_planificadas;
}

// Sesión de chequeo histórica: primera no cancelada de su semana,
// evaluada contra el historial previo (no se incluye a si misma).
function fueSesionDeChequeo(sesion: SesionCompletada, historialPrevio: SesionCompletada[]): boolean {
	if (sesion.cancelada_por_dolor) return false;
	const semana = inicioSemana(sesion.fecha);
	return !historialPrevio.some(
		(s) => !s.cancelada_por_dolor && inicioSemana(s.fecha) === semana,
	);
}

// Anota el chequeo de un ejercicio si su última serie trae rir
// capturado; sin rir no hay dato y la sesión no cuenta para ese
// ejercicio (la pregunta solo sale en la última serie del chequeo).
function registrarChequeo(
	actuales: Array<{ fecha: number; cumple: boolean }>,
	fecha: number,
	ejercicios: SesionCompletada['ejercicios'],
	ejercicio_id: string,
	criterio: CriterioChequeo,
): void {
	const ej = ejercicios.find((e) => e.ejercicio_id === ejercicio_id);
	if (!ej) return;
	const entrada = ultimaSerieDe(ej);
	if (entrada.rir_declarado !== null) {
		actuales.push({ fecha, cumple: criterio(entrada) });
	}
}

function cuentaChequeosCumplidos(
	historial: SesionCompletada[],
	sesionActual: SesionCompletada,
	ejercicio_id: string,
	esChequeoActual: boolean,
	n: number,
	criterio: CriterioChequeo,
): { cumple: boolean; chequeosConsiderados: number } {
	const actuales: Array<{ fecha: number; cumple: boolean }> = [];
	if (esChequeoActual) {
		registrarChequeo(actuales, sesionActual.fecha, sesionActual.ejercicios, ejercicio_id, criterio);
	}

	// Recorremos en orden ascendente para calcular el "historial previo"
	// de cada sesión. `obtenerHistorial` lo entrega descendente, invertimos.
	const ascendente = [...historial].sort((a, b) => a.fecha - b.fecha);
	const previas: SesionCompletada[] = [];
	for (const sesion of ascendente) {
		if (sesion.id === sesionActual.id) continue;
		if (!fueSesionDeChequeo(sesion, previas)) {
			previas.push(sesion);
			continue;
		}
		registrarChequeo(actuales, sesion.fecha, sesion.ejercicios, ejercicio_id, criterio);
		previas.push(sesion);
	}

	actuales.sort((a, b) => b.fecha - a.fecha);
	const ultimas = actuales.slice(0, n);
	if (ultimas.length < n) return { cumple: false, chequeosConsiderados: ultimas.length };

	const todasCumplen = ultimas.every((s) => s.cumple);
	return { cumple: todasCumplen, chequeosConsiderados: ultimas.length };
}

interface RangoPropuesta {
	piso: number;
	tope: number;
	paso: number;
	unidad: 'repeticiones' | 'segundos';
}

function rangoDeEjercicio(ejercicio: Ejercicio, objetivo: Objetivo): RangoPropuesta {
	const params = parametrosDeObjetivo(objetivo);
	const porTiempo = ejercicio.medido_en === 'segundos';
	return {
		piso: porTiempo ? params.seg_min : params.reps_min,
		tope: porTiempo ? params.seg_max : params.reps_max,
		paso: porTiempo ? params.paso_seg : params.paso_reps,
		unidad: porTiempo ? 'segundos' : 'repeticiones',
	};
}

// Propuesta al subir: en el tope, la variante; debajo, el número nuevo.
function propuestaSubida(
	ejercicio: Ejercicio,
	planificado: number,
	rango: RangoPropuesta,
): SugerenciaProgresion[] {
	if (planificado >= rango.tope) {
		if (ejercicio.progresion_id === null) return [];
		return [{ ejercicio, destino_id: ejercicio.progresion_id, sentido: 'subir' }];
	}
	return [
		{
			ejercicio,
			sentido: 'subir',
			valor_actual: planificado,
			nuevo_valor: Math.min(planificado + rango.paso, rango.tope),
			unidad: rango.unidad,
		},
	];
}

// Propuesta al bajar: en el piso, la variante; encima, el número nuevo.
function propuestaBajada(
	ejercicio: Ejercicio,
	planificado: number,
	rango: RangoPropuesta,
): SugerenciaProgresion[] {
	if (planificado <= rango.piso) {
		if (ejercicio.regresion_id === null) return [];
		return [{ ejercicio, destino_id: ejercicio.regresion_id, sentido: 'bajar' }];
	}
	return [
		{
			ejercicio,
			sentido: 'bajar',
			valor_actual: planificado,
			nuevo_valor: Math.max(planificado - rango.paso, rango.piso),
			unidad: rango.unidad,
		},
	];
}

// `regla` viene por argumento para que el módulo sea puro y testeable
// sin importar el JSON (mismo patrón que progresion.ts con el objetivo).
// Sugiere para un ejercicio: subir si llega holgado, bajar si no llega
// de forma sostenida. Subir exige alcanzar el objetivo y bajar exige no
// alcanzarlo: un ejercicio no cumple los dos criterios a la vez.
function sugerenciasDeEjercicio(
	ejercicio: Ejercicio,
	historial: SesionCompletada[],
	sesionActual: SesionCompletada,
	regla: number,
	objetivo: Objetivo,
): SugerenciaProgresion[] {
	const sugerencias: SugerenciaProgresion[] = [];
	const params = parametrosDeObjetivo(objetivo);
	const rango = rangoDeEjercicio(ejercicio, objetivo);
	const planificado =
		sesionActual.ejercicios.find((e) => e.ejercicio_id === ejercicio.id)?.reps_planificadas ?? null;

	const holgado: CriterioChequeo = (entrada) => cumpleSubir(entrada, params.rir);
	const { cumple: listoParaSubir } = cuentaChequeosCumplidos(
		historial,
		sesionActual,
		ejercicio.id,
		true,
		regla,
		holgado,
	);
	if (listoParaSubir && planificado !== null) {
		sugerencias.push(...propuestaSubida(ejercicio, planificado, rango));
	}
	const { cumple: cuestaSostener } = cuentaChequeosCumplidos(
		historial,
		sesionActual,
		ejercicio.id,
		true,
		regla,
		cumpleBajar,
	);
	if (cuestaSostener && planificado !== null) {
		sugerencias.push(...propuestaBajada(ejercicio, planificado, rango));
	}
	return sugerencias;
}

function recolectarSugerencias(
	historial: SesionCompletada[],
	sesionActual: SesionCompletada,
	catalogo: Ejercicio[],
	regla: number,
	estados: EstadoEjercicio[] = [],
	objetivo: Objetivo,
): SugerenciaProgresion[] {
	if (sesionActual.cancelada_por_dolor) return [];
	const esChequeo = esChequeoDeLaSesion(historial, sesionActual);
	if (!esChequeo) return [];

	const enReintroduccion = new Set(
		estados
			.filter((e) => (e.reintroduccion_sesiones_restantes ?? 0) > 0)
			.map((e) => e.ejercicio_id),
	);

	const candidatos: SugerenciaProgresion[] = [];
	for (const ejecutado of sesionActual.ejercicios) {
		const ejercicio = catalogo.find((e) => e.id === ejecutado.ejercicio_id);
		if (!ejercicio) continue;
		if (enReintroduccion.has(ejercicio.id)) continue; // volumen reducido
		candidatos.push(
			...sugerenciasDeEjercicio(ejercicio, historial, sesionActual, regla, objetivo),
		);
	}

	// Por id: el foco recorre los items siempre igual y los tests no
	// dependen del orden de inserción del Set/Map.
	candidatos.sort((a, b) => (a.ejercicio.id < b.ejercicio.id ? -1 : 1));
	return candidatos;
}

// R-PRO-09: al cerrar CUALQUIER sesión, la última serie por debajo del
// piso del rango sugiere bajar de variante. No pide el esfuerzo: fuera
// del chequeo no se pregunta, alcanza con la cantidad registrada.
function sugerenciasPorPiso(
	sesionActual: SesionCompletada,
	catalogo: Ejercicio[],
	estados: readonly EstadoEjercicio[],
	objetivo: Objetivo,
	yaSugeridos: ReadonlySet<string>,
): SugerenciaProgresion[] {
	const params = parametrosDeObjetivo(objetivo);
	const enReintroduccion = new Set(
		estados
			.filter((e) => (e.reintroduccion_sesiones_restantes ?? 0) > 0)
			.map((e) => e.ejercicio_id),
	);
	const sugerencias: SugerenciaProgresion[] = [];
	for (const ejecutado of sesionActual.ejercicios) {
		if (yaSugeridos.has(ejecutado.ejercicio_id) || enReintroduccion.has(ejecutado.ejercicio_id)) continue;
		const ejercicio = catalogo.find((e) => e.id === ejecutado.ejercicio_id);
		if (!ejercicio || ejercicio.regresion_id === null) continue;
		const piso = ejercicio.medido_en === 'segundos' ? params.seg_min : params.reps_min;
		if (ultimaSerieDe(ejecutado).reps_reales >= piso) continue;
		sugerencias.push({
			ejercicio,
			destino_id: ejercicio.regresion_id,
			sentido: 'bajar',
		});
	}
	return sugerencias;
}

export function evaluarSugerenciasDeCierre(
	historial: SesionCompletada[],
	sesionActual: SesionCompletada,
	catalogo: Ejercicio[],
	regla: number,
	estados: EstadoEjercicio[] = [],
	objetivo: Objetivo,
): SugerenciaProgresion[] {
	if (sesionActual.cancelada_por_dolor) return [];
	const candidatos = recolectarSugerencias(historial, sesionActual, catalogo, regla, estados, objetivo);
	const yaSugeridos = new Set(candidatos.map((s) => s.ejercicio.id));
	candidatos.push(...sugerenciasPorPiso(sesionActual, catalogo, estados, objetivo, yaSugeridos));
	candidatos.sort((a, b) => (a.ejercicio.id < b.ejercicio.id ? -1 : 1));
	return candidatos;
}
