// Cómo se presenta la serie que empieza: arma la entrada al ejercicio y
// elige el aviso de preparación que cabe antes del primer número.

import { M, formatearCantidad, formatearTiempo, type Unidad } from '$lib/mensajes/ui';
import type { Compas } from '$lib/sonido/canciones';
import { obtenerEjercicio } from '$lib/catalogo/consultas';
import { obtenerSesion } from '$lib/stores/sesion.svelte';
import { datosSiguientesDe, textoEnSerie } from './anuncios-de-serie';
import type { ModoSesion } from './ajustes-sesion';
import type { EntradaPiloto, OrigenPiloto } from './piloto';

export type AjustesCableado = {
	modo: ModoSesion;
	segPorRep: number;
	prep: number;
};

type Slot = { ejercicio_id: string; series: number; reps_objetivo: number };

export function segPorRepDe(id: string, segPorRep: number): number {
	return obtenerEjercicio(id)?.lados === 'por-repeticion' ? segPorRep * 2 : segPorRep;
}

// El compás de la serie que viene decide qué canción se prepara.
export function compasDe(
	slot: { ejercicio_id: string },
	ajustesLeidos: AjustesCableado,
): Compas {
	if ((obtenerEjercicio(slot.ejercicio_id)?.medido_en ?? 'repeticiones') === 'segundos') {
		return { tipo: 'tiempo' };
	}
	if (ajustesLeidos.modo === 'manual') return { tipo: 'libre' };
	return { tipo: 'ritmo', segPorRep: segPorRepDe(slot.ejercicio_id, ajustesLeidos.segPorRep) };
}

export function armarEntrada(
	slot: Slot,
	ajustesLeidos: AjustesCableado,
	vieneDeDescanso: boolean,
	origen?: OrigenPiloto,
): EntradaPiloto {
	const ejercicio = obtenerEjercicio(slot.ejercicio_id);
	const esTiempo = (ejercicio?.medido_en ?? 'repeticiones') === 'segundos';
	const base = {
		modo: ajustesLeidos.modo,
		subvista: 'EJERCICIO' as const,
		vieneDeDescanso,
		trasPreparar: false,
		origen,
		lados: ejercicio?.lados,
		ajustes: {
			segundosPorRepeticion: segPorRepDe(slot.ejercicio_id, ajustesLeidos.segPorRep),
			segundosDePreparacion: ajustesLeidos.prep,
		},
	};
	if (esTiempo) {
		return { ...base, esPorTiempo: true as const, segundos: slot.reps_objetivo };
	}
	return { ...base, esPorTiempo: false as const, repeticiones: slot.reps_objetivo };
}

function fraseDePreparacion(
	slot: Slot,
	ajustesLeidos: AjustesCableado,
	avisoSustitutoOmitido: boolean,
	textoPreparacionInicial: string | null,
	nombre: string,
	unidad: Unidad,
	porLado: boolean,
	objetivo: string,
): string {
	if (avisoSustitutoOmitido) {
		const s = obtenerSesion();
		const datos = s === null ? null : datosSiguientesDe(s);
		const texto = datos === null
			? `${nombre}, ${slot.series} ${slot.series === 1 ? 'serie' : 'series'} de ${formatearCantidad(slot.reps_objetivo, unidad, porLado)}`
			: textoEnSerie(datos);
		return M.sesion.anuncioPreparacionSerie(`Sigue con ${texto}`, ajustesLeidos.prep);
	}
	if (textoPreparacionInicial !== null) return textoPreparacionInicial;
	return M.sesion.anuncioPreparacion(
		nombre, slot.series,
		porLado ? formatearCantidad(slot.reps_objetivo, unidad, true) : objetivo,
		ajustesLeidos.prep,
	);
}

function opcionesBase(
	frase: string,
	slot: Slot,
	nombre: string,
	cantidad: string,
	porLado: boolean,
): string[] {
	const sinInicio = frase.replace(/ Se inicia en [^.]*\.$/, '');
	const sinSigue = sinInicio.startsWith('Sigue con ') ? sinInicio.slice('Sigue con '.length) : null;
	return [
		frase,
		sinInicio,
		...(sinSigue === null ? [] : [sinSigue]),
		...(porLado ? [`${nombre}, ${slot.series} ${slot.series === 1 ? 'serie' : 'series'} de ${slot.reps_objetivo} por lado.`] : []),
		`${nombre}, ${cantidad}.`,
		`${nombre}.`,
	];
}

function conAvisoCorto(
	opciones: string[], cantidad: string, largo: string, corto: string,
): string[] {
	const conLargo = opciones.slice(0, -2).map((opcion) => `${opcion} ${largo}`);
	const nombre = opciones[opciones.length - 1] ?? '';
	return [
		...conLargo,
		`${cantidad}. ${largo}`,
		`${cantidad}. ${corto}`,
		`${nombre} ${corto}`,
		corto,
	];
}

// La presentación se manda como opciones, de larga a corta: el conductor
// elige la que termina antes del primer número de la cuenta.
export function opcionesDePreparacion(
	slot: Slot,
	ajustesLeidos: AjustesCableado,
	avisoSustitutoOmitido: boolean,
	textoPreparacionInicial: string | null,
	primeraVez = false,
): string[] {
	const ejercicio = obtenerEjercicio(slot.ejercicio_id);
	const esTiempo = (ejercicio?.medido_en ?? 'repeticiones') === 'segundos';
	const unidad: Unidad = esTiempo ? 'segundos' : 'repeticiones';
	const porLado = ejercicio?.lados === 'por-serie';
	const nombre = ejercicio?.nombre ?? slot.ejercicio_id;
	const cantidad = formatearCantidad(slot.reps_objetivo, unidad, porLado);
	const objetivo = esTiempo ? formatearTiempo(slot.reps_objetivo) : String(slot.reps_objetivo);
	const frase = fraseDePreparacion(
		slot, ajustesLeidos, avisoSustitutoOmitido, textoPreparacionInicial, nombre, unidad, porLado, objetivo,
	);
	const opciones = opcionesBase(frase, slot, nombre, cantidad, porLado);
	if (primeraVez && porLado && (ajustesLeidos.modo === 'automatico' || esTiempo)) {
		const aviso = M.sesion.avisoCambioDeLado;
		return [...opciones.slice(0, -1).map((opcion) => `${opcion} ${aviso}`), opciones[opciones.length - 1] ?? ''];
	}
	if (primeraVez && ejercicio?.lados === 'por-repeticion') {
		const largo = M.sesion.avisoExtensionCruzada(segPorRepDe(slot.ejercicio_id, ajustesLeidos.segPorRep));
		return conAvisoCorto(opciones, cantidad, largo, M.sesion.avisoExtensionCruzadaCorto);
	}
	return opciones;
}
