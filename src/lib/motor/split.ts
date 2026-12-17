// Elegir split y tipo de sesión del día. Límites en rules.split. Una
// sola decisión da el tipo y la regla que lo fijó; las dos firmas
// antiguas se apoyan en ella.

import type { IdRegla, Nivel, SesionCompletada, Split, TipoSesion } from './schema.js';
import { rules } from './reglas.js';

export interface ResultadoSplit {
	split: Split;
	// true cuando el usuario pidió más días que el máximo recomendado y
	// se ajustó. La UI muestra el aviso; el motor solo informa.
	aviso_limite_dias: boolean;
}

export interface ResultadoDivision {
	tipo: TipoSesion;
	regla: IdRegla;
	aviso_limite_dias: boolean;
}

interface DivisionBase {
	split: Split;
	regla: IdRegla;
	aviso_limite_dias: boolean;
}

function decidirSplit(dias_semana: number, nivel_experiencia: Nivel): DivisionBase {
	const limites = rules.split;
	if (dias_semana > limites['RULE-SPLIT-MAX-DIAS-FB']) {
		// 6+ días: PPL no está en MVP; se ajusta al máximo con aviso.
		return { split: 'FULL_BODY', regla: 'R-DIV-05', aviso_limite_dias: true };
	}
	if (dias_semana < limites['RULE-SPLIT-MIN-DIAS-UL']) {
		return { split: 'FULL_BODY', regla: 'R-DIV-01', aviso_limite_dias: false };
	}
	if (nivel_experiencia === 'principiante') {
		return { split: 'FULL_BODY', regla: 'R-DIV-02', aviso_limite_dias: false };
	}
	return { split: 'UPPER_LOWER', regla: 'R-DIV-03', aviso_limite_dias: false };
}

function tipoDeSplit(split: Split, ultimaSesion: SesionCompletada | null): {
	tipo: TipoSesion;
	regla: IdRegla;
} {
	if (split === 'FULL_BODY') return { tipo: 'FULL_BODY', regla: 'R-DIV-01' };
	// LOWER, o FULL_BODY si el usuario acaba de cambiar de split:
	// el ciclo upper/lower (re)arranca en UPPER.
	if (ultimaSesion === null || ultimaSesion.tipo !== 'UPPER') {
		return { tipo: 'UPPER', regla: 'R-DIV-03' };
	}
	return { tipo: 'LOWER', regla: 'R-DIV-04' };
}

export function decidirTipo(
	dias_semana: number,
	nivel_experiencia: Nivel,
	ultimaSesion: SesionCompletada | null,
): ResultadoDivision {
	const base = decidirSplit(dias_semana, nivel_experiencia);
	if (base.split === 'FULL_BODY') {
		return {
			tipo: 'FULL_BODY', regla: base.regla, aviso_limite_dias: base.aviso_limite_dias,
		};
	}
	const { tipo, regla } = tipoDeSplit(base.split, ultimaSesion);
	return { tipo, regla, aviso_limite_dias: base.aviso_limite_dias };
}

export function elegirSplit(dias_semana: number, nivel_experiencia: Nivel): ResultadoSplit {
	const { split, aviso_limite_dias } = decidirSplit(dias_semana, nivel_experiencia);
	return { split, aviso_limite_dias };
}

// `ultimaSesion` es null para la primera sesión del usuario.
export function determinarTipoSesion(
	split: Split,
	ultimaSesion: SesionCompletada | null,
): TipoSesion {
	return tipoDeSplit(split, ultimaSesion).tipo;
}
