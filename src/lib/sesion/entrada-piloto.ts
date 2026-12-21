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

// El compás de la serie que viene decide qué canción se prepara.
export function compasDe(
	slot: { ejercicio_id: string },
	ajustesLeidos: AjustesCableado,
): Compas {
	if ((obtenerEjercicio(slot.ejercicio_id)?.medido_en ?? 'repeticiones') === 'segundos') {
		return { tipo: 'tiempo' };
	}
	if (ajustesLeidos.modo === 'manual') return { tipo: 'libre' };
	return { tipo: 'ritmo', segPorRep: ajustesLeidos.segPorRep };
}

export function armarEntrada(
	slot: { ejercicio_id: string; series: number; reps_objetivo: number },
	ajustesLeidos: AjustesCableado,
	vieneDeDescanso: boolean,
	origen?: OrigenPiloto,
): EntradaPiloto {
	const esTiempo = (obtenerEjercicio(slot.ejercicio_id)?.medido_en ?? 'repeticiones') === 'segundos';
	const base = {
		modo: ajustesLeidos.modo,
		subvista: 'EJERCICIO' as const,
		vieneDeDescanso,
		trasPreparar: false,
		origen,
		ajustes: {
			segundosPorRepeticion: ajustesLeidos.segPorRep,
			segundosDePreparacion: ajustesLeidos.prep,
		},
	};
	if (esTiempo) {
		return { ...base, esPorTiempo: true as const, segundos: slot.reps_objetivo };
	}
	return { ...base, esPorTiempo: false as const, repeticiones: slot.reps_objetivo };
}

// La presentación se manda como opciones, de larga a corta: el conductor
// elige la que termina antes del primer número de la cuenta.
export function opcionesDePreparacion(
	slot: { ejercicio_id: string; series: number; reps_objetivo: number },
	ajustesLeidos: AjustesCableado,
	avisoSustitutoOmitido: boolean,
	textoPreparacionInicial: string | null,
): string[] {
	const esTiempo = (obtenerEjercicio(slot.ejercicio_id)?.medido_en ?? 'repeticiones') === 'segundos';
	const unidad: Unidad = esTiempo ? 'segundos' : 'repeticiones';
	const objetivo = esTiempo ? formatearTiempo(slot.reps_objetivo) : String(slot.reps_objetivo);
	const nombre = obtenerEjercicio(slot.ejercicio_id)?.nombre ?? slot.ejercicio_id;
	let frase: string;
	if (avisoSustitutoOmitido) {
		const s = obtenerSesion();
		const datos = s === null ? null : datosSiguientesDe(s);
		const texto = datos === null
			? `${nombre}, ${slot.series} ${slot.series === 1 ? 'serie' : 'series'} de ${formatearCantidad(slot.reps_objetivo, unidad)}`
			: textoEnSerie(datos);
		frase = M.sesion.anuncioPreparacionSerie(`Sigue con ${texto}`, ajustesLeidos.prep);
	} else if (textoPreparacionInicial !== null) {
		frase = textoPreparacionInicial;
	} else {
		frase = M.sesion.anuncioPreparacion(nombre, slot.series, objetivo, ajustesLeidos.prep);
	}
	const sinInicio = frase.replace(/ Se inicia en [^.]*\.$/, '');
	const sinSigue = sinInicio.startsWith('Sigue con ') ? sinInicio.slice('Sigue con '.length) : null;
	return [
		frase,
		sinInicio,
		...(sinSigue === null ? [] : [sinSigue]),
		`${nombre}, ${formatearCantidad(slot.reps_objetivo, unidad)}.`,
		`${nombre}.`,
	];
}
