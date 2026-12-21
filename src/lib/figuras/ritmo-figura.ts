// Traducción del tiempo de la serie a postura, aro y estallido de la figura.
// No mide relojes ni toca el DOM: recibe el tiempo desde el golpe de empezar.

import type { Golpe } from '$lib/sonido/partitura';

export type TipoRitmoFigura = 'ritmo' | 'sostener' | 'libre';
export type TipoRitmoConGolpes = Exclude<TipoRitmoFigura, 'libre'>;

export type CuadroRitmo = {
	k: number;
	aro: number | null;
	estallido: number;
	onda: number | null;
	chispas: number | null;
	aplastado: number;
	ultimo: boolean;
};

type Impacto = Pick<CuadroRitmo, 'estallido' | 'onda' | 'chispas' | 'aplastado' | 'ultimo'>;

const SIN_IMPACTO: Impacto = {
	estallido: 0, onda: null, chispas: null, aplastado: 0, ultimo: false,
};

export function sinImpacto(cuadro: CuadroRitmo | null): CuadroRitmo | null {
	return cuadro === null ? null : {
		...cuadro, aro: null, estallido: 0, onda: null, chispas: null, aplastado: 0,
	};
}

export function cuadroSinImpacto(k: number): CuadroRitmo {
	return { k, aro: null, ...SIN_IMPACTO };
}

function suave(u: number): number {
	return 0.5 - 0.5 * Math.cos(Math.PI * u);
}

// La curva --curva-respuesta de app.css, resuelta en el eje del tiempo por
// bisección para poder usarla también fuera del navegador.
function respuesta(u: number): number {
	if (u <= 0) return 0;
	if (u >= 1) return 1;
	let bajo = 0;
	let alto = 1;
	for (let i = 0; i < 24; i += 1) {
		const s = (bajo + alto) / 2;
		const x = 3 * (1 - s) ** 2 * s * 0.23 + 3 * (1 - s) * s ** 2 * 0.32 + s ** 3;
		if (x < u) bajo = s;
		else alto = s;
	}
	const s = (bajo + alto) / 2;
	return 3 * (1 - s) ** 2 * s + 3 * (1 - s) * s ** 2 + s ** 3;
}

function impacto(golpes: readonly Golpe[], transcurrido: number): Impacto {
	const bombos = golpes.filter((g) => g.tipo === 'bombo');
	const ultimoBombo = bombos.at(-1);
	const bombo = bombos.findLast((g) => g.ms <= transcurrido);
	if (bombo === undefined || ultimoBombo === undefined) return SIN_IMPACTO;
	const desde = transcurrido - bombo.ms;
	if (desde > 300) return SIN_IMPACTO;
	return {
		estallido: 1 - respuesta(desde / 300),
		onda: Math.min(desde / 250, 1),
		chispas: desde / 300,
		aplastado: 1 - respuesta(Math.min(desde / 160, 1)),
		ultimo: bombo === ultimoBombo,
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
		return { k, aro, ...golpe };
	}

	const { anterior, siguiente } = vecinos(golpes, transcurrido);
	if (anterior === undefined || siguiente === undefined) {
		return { k: 0, aro: null, ...golpe };
	}
	const avance = (transcurrido - anterior.ms) / (siguiente.ms - anterior.ms);
	return {
		k: suave(2 * avance),
		aro: aroDeRitmo(transcurrido, anterior, siguiente),
		...golpe,
	};
}
