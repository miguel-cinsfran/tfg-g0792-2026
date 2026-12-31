// Lógica pura de la máquina de fases de la sesión ("qué hago dado fase y
// evento"). Se testea aislada; el wiring (Dexie, anuncios, sonido,
// háptica) vive en +page.svelte, mismo patrón que atras-telefono.ts.

import type { DescansoAntes, SesionEnCurso } from '$lib/motor/schema';

// Lista única de fases, de la que se deriva el tipo. El invariante de
// foco de la ruta la recorre, así que una fase que se agregue aquí queda
// cubierta sin mantener una segunda lista que se desincronice callada.
export const SUBVISTAS = [
	'EJERCICIO',
	'POST_SERIE',
	'DESCANSO',
	'DOLOR_ZONAS',
	'DOLOR_SUSTITUTO',
	'DOLOR_POOL',
	'CAMBIO',
	'CIERRE',
] as const;

export type Subvista = (typeof SUBVISTAS)[number];

export type OrigenDolor = 'EJERCICIO' | 'DESCANSO';

export type Evento =
	// El descanso que sigue lo decide el motor al registrar la serie; la
	// máquina solo lee si hay descanso y si la sesión terminó.
	| {
			tipo: 'cerrarSerie';
			mostrarPreguntaEsfuerzo: boolean;
			esFinDeSesion: boolean;
			descanso: DescansoAntes;
	  }
	| { tipo: 'continuarPostSerie'; esFinDeSesion: boolean; descanso: DescansoAntes }
	| { tipo: 'finDescanso' }
	| { tipo: 'abrirDolor'; desde: OrigenDolor }
	| { tipo: 'confirmarZonas'; haySustituto: boolean; volverAlDescanso?: boolean }
	| { tipo: 'cancelarDolorZonas' }
	| { tipo: 'continuarSustituto' }
	| { tipo: 'interrumpirPorDolor' }
	| { tipo: 'omitirPatron'; esFinDeSesion: boolean }
	| { tipo: 'abrirCambio' }
	| { tipo: 'cancelarCambio' }
	| { tipo: 'cambiarPorHoy' }
	| { tipo: 'omitirHoy'; esFinDeSesion: boolean }
	| { tipo: 'revisarZonas' }
	| { tipo: 'cancelarPostSerie' }
	| { tipo: 'salir' };

export type Contexto = { origenDolor: OrigenDolor | null };

// El evento se arma con la sesión ya registrada: los índices apuntan a la
// serie que viene y el descanso pendiente lo puso el motor. La pregunta de
// esfuerzo sigue saliendo al completar la última serie del ejercicio.
export function armarEventoCerrarSerie(
	sesion: SesionEnCurso,
	serieCompletada: number,
	totalSeries: number,
	esChequeo: boolean,
): Extract<Evento, { tipo: 'cerrarSerie' }> {
	return {
		tipo: 'cerrarSerie',
		mostrarPreguntaEsfuerzo: esChequeo && serieCompletada >= totalSeries,
		esFinDeSesion: sesion.indice_ejercicio >= sesion.plan.length,
		descanso: sesion.descanso_pendiente ?? 'ninguno',
	};
}

export type Resultado =
	| { tipo: 'ir-a'; subvista: Subvista }
	| { tipo: 'error'; evento: Evento['tipo']; subvista: Subvista };

// omitirPatron sale del flujo solo si no hay sustituto; si lo
// hay, ya lo absorbió confirmarZonas.
export function saleDelFlujoDolor(evento: Evento, haySustituto: boolean): boolean {
	return (
		evento.tipo === 'cancelarDolorZonas' ||
		(evento.tipo === 'confirmarZonas' && evento.volverAlDescanso === true) ||
		evento.tipo === 'continuarSustituto' ||
		evento.tipo === 'interrumpirPorDolor' ||
		(evento.tipo === 'omitirPatron' && !haySustituto)
	);
}

export function siguienteSubvista(
	subvista: Subvista,
	evento: Evento,
	contexto?: Contexto,
): Resultado {
	switch (subvista) {
		case 'EJERCICIO':
			return resolverEjercicio(evento);
		case 'POST_SERIE':
			return resolverPostSerie(evento);
		case 'DESCANSO':
			return resolverDescanso(evento);
		case 'DOLOR_ZONAS':
			return resolverDolorZonas(evento, contexto);
		case 'DOLOR_SUSTITUTO':
			return resolverDolorSustituto(evento);
		case 'DOLOR_POOL':
			return resolverDolorPool(evento);
		case 'CAMBIO':
			return resolverCambio(evento);
		case 'CIERRE': {
			return eventoInvalido(evento, subvista);
		}
	}
}

function resolverEjercicio(evento: Evento): Resultado {
	if (evento.tipo === 'cerrarSerie') {
		// Prioridad máxima de la rama: la pregunta solo sale en la
		// última serie del ejercicio, así que manda sobre el resto.
		if (evento.mostrarPreguntaEsfuerzo) {
			return { tipo: 'ir-a', subvista: 'POST_SERIE' };
		}
		if (evento.esFinDeSesion) {
			return { tipo: 'ir-a', subvista: 'CIERRE' };
		}
		if (evento.descanso !== 'ninguno') return { tipo: 'ir-a', subvista: 'DESCANSO' };
		return { tipo: 'ir-a', subvista: 'EJERCICIO' };
	}
	// `desde` es dato del cableado (setea origenDolor al abrir el
	// reporte); no se valida contra la fase: el reporte solo se
	// abre desde EJERCICIO o DESCANSO y siempre computa `desde` de
	// la propia subvista.
	if (evento.tipo === 'abrirDolor') {
		return { tipo: 'ir-a', subvista: 'DOLOR_ZONAS' };
	}
	if (evento.tipo === 'abrirCambio') {
		return { tipo: 'ir-a', subvista: 'CAMBIO' };
	}
	if (evento.tipo === 'salir') {
		return { tipo: 'ir-a', subvista: 'CIERRE' };
	}
	return eventoInvalido(evento, 'EJERCICIO');
}

function resolverPostSerie(evento: Evento): Resultado {
	if (evento.tipo === 'continuarPostSerie') {
		if (evento.esFinDeSesion) return { tipo: 'ir-a', subvista: 'CIERRE' };
		if (evento.descanso !== 'ninguno') return { tipo: 'ir-a', subvista: 'DESCANSO' };
		return { tipo: 'ir-a', subvista: 'EJERCICIO' };
	}
	if (evento.tipo === 'cancelarPostSerie') {
		return { tipo: 'ir-a', subvista: 'EJERCICIO' };
	}
	if (evento.tipo === 'salir') {
		return { tipo: 'ir-a', subvista: 'CIERRE' };
	}
	return eventoInvalido(evento, 'POST_SERIE');
}

function resolverDescanso(evento: Evento): Resultado {
	if (evento.tipo === 'finDescanso') {
		return { tipo: 'ir-a', subvista: 'EJERCICIO' };
	}
	if (evento.tipo === 'abrirDolor') {
		return { tipo: 'ir-a', subvista: 'DOLOR_ZONAS' };
	}
	if (evento.tipo === 'salir') {
		return { tipo: 'ir-a', subvista: 'CIERRE' };
	}
	return eventoInvalido(evento, 'DESCANSO');
}

function resolverDolorZonas(evento: Evento, contexto?: Contexto): Resultado {
	if (evento.tipo === 'confirmarZonas') {
		if (evento.volverAlDescanso) return { tipo: 'ir-a', subvista: 'DESCANSO' };
		return evento.haySustituto
			? { tipo: 'ir-a', subvista: 'DOLOR_SUSTITUTO' }
			: { tipo: 'ir-a', subvista: 'DOLOR_POOL' };
	}
	if (evento.tipo === 'cancelarDolorZonas') {
		// Vuelve a la fase de origen del reporte; sin contexto
		// válido, error en vez de saltar a EJERCICIO por defecto.
		const origen = contexto?.origenDolor;
		if (origen === null || origen === undefined) {
			return eventoInvalido(evento, 'DOLOR_ZONAS');
		}
		return { tipo: 'ir-a', subvista: origen };
	}
	if (evento.tipo === 'salir') {
		return { tipo: 'ir-a', subvista: 'CIERRE' };
	}
	return eventoInvalido(evento, 'DOLOR_ZONAS');
}

function resolverDolorSustituto(evento: Evento): Resultado {
	if (evento.tipo === 'continuarSustituto') {
		return { tipo: 'ir-a', subvista: 'EJERCICIO' };
	}
	if (evento.tipo === 'revisarZonas') {
		return { tipo: 'ir-a', subvista: 'DOLOR_ZONAS' };
	}
	if (evento.tipo === 'interrumpirPorDolor' || evento.tipo === 'salir') {
		return { tipo: 'ir-a', subvista: 'CIERRE' };
	}
	return eventoInvalido(evento, 'DOLOR_SUSTITUTO');
}

function resolverDolorPool(evento: Evento): Resultado {
	if (evento.tipo === 'omitirPatron') {
		return evento.esFinDeSesion
			? { tipo: 'ir-a', subvista: 'CIERRE' }
			: { tipo: 'ir-a', subvista: 'EJERCICIO' };
	}
	if (evento.tipo === 'revisarZonas') {
		return { tipo: 'ir-a', subvista: 'DOLOR_ZONAS' };
	}
	if (evento.tipo === 'interrumpirPorDolor' || evento.tipo === 'salir') {
		return { tipo: 'ir-a', subvista: 'CIERRE' };
	}
	return eventoInvalido(evento, 'DOLOR_POOL');
}

function resolverCambio(evento: Evento): Resultado {
	if (evento.tipo === 'cancelarCambio' || evento.tipo === 'cambiarPorHoy') {
		return { tipo: 'ir-a', subvista: 'EJERCICIO' };
	}
	if (evento.tipo === 'omitirHoy') {
		return evento.esFinDeSesion
			? { tipo: 'ir-a', subvista: 'CIERRE' }
			: { tipo: 'ir-a', subvista: 'EJERCICIO' };
	}
	if (evento.tipo === 'salir') {
		return { tipo: 'ir-a', subvista: 'CIERRE' };
	}
	return eventoInvalido(evento, 'CAMBIO');
}

function eventoInvalido(evento: Evento, subvista: Subvista): Resultado {
	return { tipo: 'error', evento: evento.tipo, subvista };
}
