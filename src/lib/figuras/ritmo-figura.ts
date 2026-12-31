// Traducción del tiempo de la serie a postura, aro y estallido de la figura.
// No mide relojes ni toca el DOM: recibe el tiempo desde el golpe de empezar.

import type { Golpe } from '$lib/sonido/partitura';
import { avance, respuesta, suave } from './curvas';

export type TipoRitmoFigura = 'ritmo' | 'sostener' | 'libre';
export type TipoRitmoConGolpes = Exclude<TipoRitmoFigura, 'libre'>;

export type CuadroRitmo = {
	k: number;
	otroLado: boolean;
	aro: number | null;
	estallido: number;
	onda: number | null;
	chispas: number | null;
	aplastado: number;
};

type Impacto = Pick<CuadroRitmo, 'estallido' | 'onda' | 'chispas' | 'aplastado'>;

const SIN_IMPACTO: Impacto = {
	estallido: 0, onda: null, chispas: null, aplastado: 0,
};

export function sinImpacto(cuadro: CuadroRitmo | null): CuadroRitmo | null {
	return cuadro === null ? null : {
		...cuadro, aro: null, estallido: 0, onda: null, chispas: null, aplastado: 0,
	};
}

export function cuadroSinImpacto(k: number, otroLado = false): CuadroRitmo {
	return { k, otroLado, aro: null, ...SIN_IMPACTO };
}

function impacto(golpes: readonly Golpe[], transcurrido: number): Impacto {
	const bombos = golpes.filter((g) => g.tipo === 'bombo');
	const bombo = bombos.findLast((g) => g.ms <= transcurrido);
	if (bombo === undefined) return SIN_IMPACTO;
	const desde = transcurrido - bombo.ms;
	if (desde > 300) return SIN_IMPACTO;
	return {
		estallido: 1 - respuesta(desde / 300),
		onda: Math.min(desde / 250, 1),
		chispas: desde / 300,
		aplastado: 1 - respuesta(Math.min(desde / 160, 1)),
	};
}

function vecinos(golpes: readonly Golpe[], transcurrido: number): {
	anterior: Golpe | undefined;
	siguiente: Golpe | undefined;
} {
	const bombos = golpes.filter((g) => g.tipo === 'bombo');
	return {
		anterior: bombos.findLast((g) => g.ms < transcurrido) ??
			golpes.find((g) => g.tipo === 'empezar'),
		siguiente: bombos.find((g) => g.ms >= transcurrido),
	};
}

function aroDeRitmo(
	transcurrido: number, anterior: Golpe, siguiente: Golpe,
): number | null {
	const aparece = siguiente.ms - 0.4 * (siguiente.ms - anterior.ms);
	if (transcurrido < aparece || transcurrido > siguiente.ms) return null;
	return (transcurrido - aparece) / (siguiente.ms - aparece);
}

export function cuadroRitmo(
	transcurrido: number,
	golpes: readonly Golpe[],
	tipo: TipoRitmoConGolpes,
	identifica: number,
	alterna = false,
): CuadroRitmo {
	const golpe = impacto(golpes, transcurrido);
	if (tipo === 'sostener') {
		const otra = 1 - identifica;
		const fase = ((transcurrido - 600) % 4000) / 4000;
		const vaiven = 0.5 - 0.5 * Math.cos(2 * Math.PI * fase);
		const k = transcurrido < 600
			? identifica + (otra - identifica) * (1 - suave(transcurrido / 600))
			: identifica + (otra - identifica) * 0.08 * vaiven;
		const bombo = golpes.find(
			(g) => g.tipo === 'bombo' && g.ms - 600 <= transcurrido && transcurrido <= g.ms,
		);
		const aro = bombo === undefined ? null : (transcurrido - (bombo.ms - 600)) / 600;
		return { k, otroLado: false, aro, ...golpe };
	}

	const { anterior, siguiente } = vecinos(golpes, transcurrido);
	if (anterior === undefined || siguiente === undefined) {
		return { k: 0, otroLado: false, aro: null, ...golpe };
	}
	const av = avance(transcurrido, anterior.ms, siguiente.ms);
	return {
		k: suave((alterna ? 4 : 2) * av),
		otroLado: alterna && av >= 0.5,
		aro: aroDeRitmo(transcurrido, anterior, siguiente),
		...golpe,
	};
}
