// Qué se dice y qué suena en cada cambio de fase de la sesión. La página
// pasa los datos y aplica el texto y el sonido; este módulo no hace I/O.

import { M } from '$lib/mensajes/ui';
import { formatearCantidad } from '$lib/mensajes/formato';
import { obtenerEjercicio } from '$lib/catalogo/consultas';
import type { Unidad } from '$lib/mensajes/formato';
import type { SesionEnCurso } from '$lib/motor/schema';

export interface CuentaDeSeries {
	hechas: number;
	total: number;
}

export type DatosSiguiente = {
	nombre: string;
	serie: number;
	total: number;
	cantidad: number;
	unidad: Unidad;
};

export type SonidoDeFase =
	| 'inicio-descanso'
	| 'inicio-preparacion'
	| 'inicio-serie'
	| 'fin-descanso'
	| null;

// Series ya hechas y totales de la sesión tras registrar la serie. Las
// hechas suman los ejercicios previos completos más el índice actual.
export function contarSeriesDeSesion(sesion: SesionEnCurso): CuentaDeSeries {
	const total = sesion.plan.reduce((acc, p) => acc + p.series, 0);
	const hechas =
		sesion.plan.slice(0, sesion.indice_ejercicio).reduce((acc, p) => acc + p.series, 0) +
		sesion.indice_serie;
	return { hechas, total };
}

// La serie siguiente del ejercicio en curso, ya con el índice avanzado
// por completarSerie.
export function datosSiguientesDe(sesion: SesionEnCurso): DatosSiguiente | null {
	const slot = sesion.plan[sesion.indice_ejercicio];
	if (!slot) return null;
	const ejercicio = obtenerEjercicio(slot.ejercicio_id);
	return {
		nombre: ejercicio?.nombre ?? slot.ejercicio_id,
		serie: sesion.indice_serie + 1,
		total: slot.series,
		cantidad: slot.reps_objetivo,
		unidad: ejercicio?.medido_en === 'segundos' ? 'segundos' : 'repeticiones',
	};
}

// Qué ejercicio y serie tocan al reanudar. Lo dicen el aviso manual y la
// preparación del automático, con la cantidad en la unidad del ejercicio.
export function textoEnSerie(datos: DatosSiguiente): string {
	const cantidad = formatearCantidad(datos.cantidad, datos.unidad);
	if (datos.serie === 1) {
		return `${datos.nombre}, ${datos.total} ${datos.total === 1 ? 'serie' : 'series'} de ${cantidad}`;
	}
	return `${datos.nombre}, serie ${datos.serie} de ${datos.total}, ${cantidad}`;
}

// La frase que entra al ejercicio en manual: el título ya dio el nombre,
// así que solo dice la serie y su cantidad.
export function textoEnSerieSinNombre(datos: DatosSiguiente): string {
	return `Serie ${datos.serie} de ${datos.total}, ${formatearCantidad(datos.cantidad, datos.unidad)}`;
}

// A los 15 s del descanso y al terminar: la serie siguiente del mismo
// ejercicio, con repeticiones o con duración.
export function textoLoQueSigue(datos: DatosSiguiente): string {
	return M.sesion.avisoSiguienteSerie(
		datos.nombre,
		datos.serie,
		datos.total,
		datos.cantidad,
		datos.unidad,
	);
}

// Serie intermedia: la serie y el descanso. La cantidad ejecutada entra
// solo si difiere de la indicada. En un descanso corto lo que sigue va
// en el mismo aviso.
export function avisoAlEntrarDescanso(
	serieCompletada: number,
	totalSeries: number,
	descansoSegundos: number,
	siguiente: DatosSiguiente | null,
	registro: { cantidad: number; indicada: number; unidad: Unidad } | null,
): { texto: string; sonido: SonidoDeFase } {
	const cantidad =
		registro === null
			? undefined
			: registro.cantidad === registro.indicada
				? null
				: formatearCantidad(registro.cantidad, registro.unidad);
	let texto = M.sesion.anuncioSerieConDescanso(
		serieCompletada, totalSeries, descansoSegundos, cantidad,
	);
	if (descansoSegundos < 20 && siguiente !== null) texto += ` ${textoLoQueSigue(siguiente)}`;
	return { texto, sonido: 'inicio-descanso' };
}

export function avisoAlSalirDescanso(
	siguiente: DatosSiguiente,
	yaSeDijo: boolean,
): { texto: string | null; sonido: SonidoDeFase } {
	return {
		texto: yaSeDijo ? null : textoLoQueSigue(siguiente),
		sonido: 'fin-descanso',
	};
}
