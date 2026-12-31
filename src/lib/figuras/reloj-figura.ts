// Traducción pura del tiempo a postura y a impactos de la figura. Recibe el
// reloj ya medido: ni consulta compases ni toca el DOM.

import type { Golpe } from '$lib/sonido/partitura';
import type { Figura } from './figuras';
import {
	cuadroRitmo, cuadroSinImpacto, sinImpacto,
	type CuadroRitmo, type TipoRitmoFigura,
} from './ritmo-figura';

export type CompasFigura = { ceroMs: number; golpes: readonly Golpe[] };

export type MemoriaReloj = {
	ceroMs: number | null;
	transicion: { inicio: number; desde: number; hasta: number } | null;
};

export function nuevaMemoriaReloj(): MemoriaReloj {
	return { ceroMs: null, transicion: null };
}

export function posturaDemostracion(
	transcurrido: number,
	figura: Pick<Figura, 'gesto' | 'quieta'> | undefined,
): number | null {
	const gesto = figura?.gesto;
	if (gesto !== undefined) {
		const t = transcurrido / (1400 * gesto);
		if (t >= 1) return null;
		return 0.5 - 0.5 * Math.cos(2 * Math.PI * gesto * t);
	}
	const quieta = figura?.quieta;
	const t = transcurrido / (quieta ? 1000 : 4400);
	if (t >= 1) return null;
	if (quieta) return 0.5 - 0.5 * Math.cos(Math.PI * t);
	const tramo = Math.min(Math.floor(t * 4), 3);
	const u = t * 4 - tramo;
	const suave = 0.5 - 0.5 * Math.cos(Math.PI * u);
	return tramo % 2 === 0 ? suave : 1 - suave;
}

export type EntradaCuadroSerie = {
	ahora: number;
	tipo: TipoRitmoFigura;
	compas: CompasFigura | null;
	inicioLibre: number;
	segPorRep: number;
	identifica: number;
	anterior: CuadroRitmo | null;
	memoria: MemoriaReloj;
};

function suave(u: number): number {
	return 0.5 - 0.5 * Math.cos(Math.PI * u);
}

export function cuadroDeSerie(entrada: EntradaCuadroSerie): {
	cuadro: CuadroRitmo | null;
	memoria: MemoriaReloj;
} {
	const { ahora, tipo, compas, inicioLibre, segPorRep, identifica, anterior, memoria } = entrada;
	if (tipo === 'libre') {
		const ciclo = segPorRep * 1000;
		const fase = (((ahora - inicioLibre) % ciclo) + ciclo) % ciclo / ciclo;
		const otra = 1 - identifica;
		return {
			cuadro: cuadroSinImpacto(identifica + (otra - identifica) * suave(2 * fase)),
			memoria,
		};
	}
	if (compas === null) return { cuadro: sinImpacto(anterior), memoria };

	const cuadro = cuadroRitmo(ahora - compas.ceroMs, compas.golpes, tipo, identifica);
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
	const u = Math.min((ahora - inicio) / 200, 1);
	return {
		cuadro: {
			...sinImpacto(cuadro)!,
			k: desde + (hasta - desde) * suave(u),
		},
		memoria: u >= 1 ? { ceroMs: memoriaNueva.ceroMs, transicion: null } : memoriaNueva,
	};
}
