// Traducción pura del tiempo a postura y a impactos de la figura. Recibe el
// reloj ya medido: ni consulta compases ni toca el DOM.

import type { Golpe } from '$lib/sonido/partitura';
import type { Figura } from './figuras';
import {
	cuadroRitmo, cuadroSinImpacto, sinImpacto,
	type CuadroRitmo, type TipoRitmoFigura,
} from './ritmo-figura';
import { avance, suave } from './curvas';

export type CompasFigura = { ceroMs: number; golpes: readonly Golpe[] };

export const MS_VUELTA = 1400;

/** Duración de una vuelta de un gesto, compartida con los tiempos de KinVivo. */
export function msVueltaDe(figura: Pick<Figura, 'msVuelta'> | undefined): number {
	return figura?.msVuelta ?? MS_VUELTA;
}

export type MemoriaReloj = {
	ceroMs: number | null;
	transicion: { inicio: number; desde: number; hasta: number } | null;
};

export function nuevaMemoriaReloj(): MemoriaReloj {
	return { ceroMs: null, transicion: null };
}

export function posturaDemostracion(
	transcurrido: number,
	figura: Pick<Figura, 'gesto' | 'quieta' | 'vuelve' | 'msVuelta' | 'ida'> | undefined,
): number | null {
	if (figura?.ida) {
		const t = transcurrido / msVueltaDe(figura);
		return t >= 1 ? 1 : suave(t);
	}
	const gesto = figura?.gesto;
	if (gesto !== undefined) {
		const t = transcurrido / (msVueltaDe(figura) * gesto);
		if (t >= 1) return null;
		const vuelve = figura?.vuelve ?? 0;
		if (vuelve === 0) return suave(2 * gesto * t);
		const tramo = Math.min(Math.floor(t * 4), 3);
		const curva = suave(t * 4 - tramo);
		if (tramo === 0) return curva;
		if (tramo === 1) return 1 - (1 - vuelve) * curva;
		if (tramo === 2) return vuelve + (1 - vuelve) * curva;
		return 1 - curva;
	}
	const quieta = figura?.quieta;
	const t = transcurrido / (quieta ? 1000 : 4400);
	if (t >= 1) return null;
	if (quieta) return suave(t);
	const tramo = Math.min(Math.floor(t * 4), 3);
	const u = t * 4 - tramo;
	const curva = suave(u);
	return tramo % 2 === 0 ? curva : 1 - curva;
}

export function ladoDemostracion(
	transcurrido: number,
	figura: Pick<Figura, 'gesto' | 'alterna' | 'msVuelta'> | undefined,
): boolean {
	return figura?.alterna === true
		&& figura.gesto !== undefined
		&& transcurrido >= (msVueltaDe(figura) * figura.gesto) / 2;
}

export type EntradaCuadroSerie = {
	ahora: number;
	tipo: TipoRitmoFigura;
	compas: CompasFigura | null;
	inicioLibre: number;
	segPorRep: number;
	identifica: number;
	alterna?: boolean;
	anterior: CuadroRitmo | null;
	memoria: MemoriaReloj;
};

export function cuadroDeSerie(entrada: EntradaCuadroSerie): {
	cuadro: CuadroRitmo | null;
	memoria: MemoriaReloj;
} {
	const {
		ahora, tipo, compas, inicioLibre, segPorRep, identifica, alterna, anterior, memoria,
	} = entrada;
	if (tipo === 'libre') {
		const ciclo = segPorRep * 1000;
		const fase = (((ahora - inicioLibre) % ciclo) + ciclo) % ciclo / ciclo;
		const otra = 1 - identifica;
		return {
			cuadro: alterna
				? cuadroSinImpacto(suave(4 * fase), fase >= 0.5)
				: cuadroSinImpacto(identifica + (otra - identifica) * suave(2 * fase)),
			memoria,
		};
	}
	if (compas === null) return { cuadro: sinImpacto(anterior), memoria };

	const cuadro = cuadroRitmo(
		ahora - compas.ceroMs, compas.golpes, tipo, identifica, alterna,
	);
	let memoriaNueva = memoria;
	if (compas.ceroMs !== memoria.ceroMs) {
		memoriaNueva = {
			ceroMs: compas.ceroMs,
			transicion: anterior !== null && Math.abs(cuadro.k - anterior.k) > 0.05
				? { inicio: ahora, desde: anterior.k, hasta: cuadro.k }
				: null,
		};
	}
	if (memoriaNueva.transicion === null) return { cuadro, memoria: memoriaNueva };
	const { inicio, desde, hasta } = memoriaNueva.transicion;
	const u = avance(ahora, inicio, inicio + 200);
	return {
		cuadro: {
			...sinImpacto(cuadro)!,
			k: desde + (hasta - desde) * suave(u),
		},
		memoria: u >= 1 ? { ceroMs: memoriaNueva.ceroMs, transicion: null } : memoriaNueva,
	};
}
