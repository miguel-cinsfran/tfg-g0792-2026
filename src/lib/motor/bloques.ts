// Lo que decide el orden de las series dentro de la sesión. El plan trae
// su bloque desde la generación; un plan guardado sin ese campo se lee
// como un bloque por ejercicio, que es la sesión de siempre.

import { grupoDePatron } from './evaluacion.js';
import type { DescansoAntes, Ejercicio, EjercicioPlanificado, Objetivo, SesionEnCurso } from './schema.js';

// Con resistencia todos los ejercicios forman el circuito. Con fuerza e
// hipertrofia se emparejan dos seguidos de grupos distintos; si el
// siguiente repite grupo, el que quedaba abierto cierra solo su bloque.
export function formarBloques(
	plan: readonly EjercicioPlanificado[],
	objetivo: Objetivo,
	catalogo: readonly Ejercicio[],
): EjercicioPlanificado[] {
	const porId = new Map(catalogo.map((ejercicio) => [ejercicio.id, ejercicio]));
	const grupoDe = (entry: EjercicioPlanificado): string =>
		grupoDePatron(porId.get(entry.ejercicio_id)!.patron);
	if (objetivo === 'resistencia') {
		return plan.map((entry) => ({ ...entry, bloque: 0, grupo: grupoDe(entry) }));
	}
	let bloque = 0;
	let pendiente: string | null = null;
	return plan.map((entry) => {
		const grupo = grupoDe(entry);
		if (pendiente !== null && pendiente !== grupo) {
			pendiente = null;
			const asignado = { ...entry, bloque, grupo };
			bloque += 1;
			return asignado;
		}
		if (pendiente !== null) bloque += 1;
		pendiente = grupo;
		return { ...entry, bloque, grupo };
	});
}

export type MomentoSerie = 'primera' | 'intermedia' | 'ultima';

export interface PasoSerie {
	tipo: 'serie';
	indice_ejercicio: number;
	indice_serie: number;
	descanso_antes: DescansoAntes;
	momento: MomentoSerie;
}

export interface PasoFin {
	tipo: 'fin';
}

export type Paso = PasoSerie | PasoFin;

interface SerieOrdenada {
	indice: number;
	vuelta: number;
	bloque: number;
}

// La vuelta se termina para todo el bloque antes de empezar la siguiente:
// por eso el orden es bloque, vuelta y luego el lugar dentro del bloque.
function ordenDeSeries(sesion: SesionEnCurso): SerieOrdenada[] {
	const omitidos = new Set(sesion.omitidos ?? []);
	const porBloque = new Map<number, number[]>();
	sesion.plan.forEach((entry, indice) => {
		if (omitidos.has(indice)) return;
		const bloque = entry.bloque ?? indice;
		porBloque.set(bloque, [...(porBloque.get(bloque) ?? []), indice]);
	});
	const orden: SerieOrdenada[] = [];
	for (const [bloque, indices] of porBloque) {
		const maximo = Math.max(...indices.map((indice) => sesion.plan[indice].series));
		for (let vuelta = 0; vuelta < maximo; vuelta++) {
			for (const indice of indices) {
				if (vuelta < sesion.plan[indice].series) orden.push({ indice, vuelta, bloque });
			}
		}
	}
	return orden;
}

function seriesHechas(sesion: SesionEnCurso, indice: number): number {
	const id = sesion.plan[indice].ejercicio_id;
	return sesion.ejecutados.find((ejecutado) => ejecutado.ejercicio_id === id)?.series_completadas ?? 0;
}

export function siguientePaso(sesion: SesionEnCurso): Paso {
	const orden = ordenDeSeries(sesion);
	const completadas = sesion.plan.reduce((total, _entry, indice) => {
		if ((sesion.omitidos ?? []).includes(indice)) return total;
		return total + seriesHechas(sesion, indice);
	}, 0);
	const proxima = orden[completadas];
	if (proxima === undefined) return { tipo: 'fin' };

	const anterior = completadas === 0 ? undefined : orden[completadas - 1];
	let descanso_antes: DescansoAntes = 'ninguno';
	if (anterior !== undefined) {
		if (anterior.bloque !== proxima.bloque) {
			// Al pasar a otro bloque se descansa del objetivo solo si el
			// grupo se repite; si cambia, la pausa corta sirve para cambiar
			// de posición. Los planes sin grupo conservan la cuenta vieja.
			const termina = sesion.plan[anterior.indice].grupo;
			const empieza = sesion.plan[proxima.indice].grupo;
			descanso_antes =
				termina === undefined || empieza === undefined || termina === empieza
					? 'vuelta'
					: 'transicion';
		} else {
			descanso_antes = anterior.vuelta !== proxima.vuelta ? 'vuelta' : 'transicion';
		}
	}

	const series = sesion.plan[proxima.indice].series;
	const momento: MomentoSerie =
		proxima.vuelta === 0 ? 'primera' : proxima.vuelta === series - 1 ? 'ultima' : 'intermedia';
	return {
		tipo: 'serie',
		indice_ejercicio: proxima.indice,
		indice_serie: proxima.vuelta,
		descanso_antes,
		momento,
	};
}
