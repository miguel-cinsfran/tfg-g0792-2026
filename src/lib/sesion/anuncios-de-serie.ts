// Qué se dice y qué suena en cada cambio de fase de la sesión. La página
// pasa los datos y aplica el texto y el sonido; este módulo no hace I/O.

import { M } from '$lib/mensajes/ui';
import { formatearCantidad } from '$lib/mensajes/formato';
import { obtenerEjercicio } from '$lib/catalogo/consultas';
import { seriesHechas } from '$lib/motor/serie';
import { anuncioDeCuenta, fraseQueCabe } from './cuenta-hablada';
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
	porLado?: boolean;
};

// Series ya hechas y totales de la sesión tras registrar la serie. Las
// hechas suman lo completado de cada ejercicio, que con parejas y circuitos
// ya no coincide con los índices en curso.
export function contarSeriesDeSesion(sesion: SesionEnCurso): CuentaDeSeries {
	const total = sesion.plan.reduce((acc, p) => acc + p.series, 0);
	return { hechas: seriesHechas(sesion.ejecutados), total };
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
		porLado: ejercicio?.lados === 'por-serie',
	};
}

// Qué ejercicio y serie tocan al reanudar. Lo dicen el aviso manual y la
// preparación del automático, con la cantidad en la unidad del ejercicio.
export function textoEnSerie(datos: DatosSiguiente): string {
	const cantidad = formatearCantidad(datos.cantidad, datos.unidad, datos.porLado);
	if (datos.serie === 1) {
		return `${datos.nombre}, ${datos.total} ${datos.total === 1 ? 'serie' : 'series'} de ${cantidad}`;
	}
	return `${datos.nombre}, serie ${datos.serie} de ${datos.total}, ${cantidad}`;
}

// La frase que entra al ejercicio en manual: el título ya dio el nombre,
// así que solo dice la serie y su cantidad.
export function textoEnSerieSinNombre(datos: DatosSiguiente): string {
	return `Serie ${datos.serie} de ${datos.total}, ${formatearCantidad(datos.cantidad, datos.unidad, datos.porLado)}`;
}

// La frase de lo que sigue, única para los dos descansos: se nombra el
// ejercicio al empezarlo y cada vez que la serie viene de otro ejercicio,
// porque decir solo la serie haría creer que se repite el que se acabó.
export function despuesDe(datos: DatosSiguiente, cambiaDeEjercicio = false): string {
	return datos.serie === 1 || cambiaDeEjercicio
		? M.sesion.despuesDeEjercicio(textoEnSerie(datos))
		: M.sesion.despuesDe(
				datos.serie,
				datos.total,
				formatearCantidad(datos.cantidad, datos.unidad, datos.porLado),
			);
}

// El aviso de entrada dura más de diez segundos y repetirlo enseguida cansa.
const CORRIDOS_PARA_REPETIR = 30;

// Lo que se dice en cada segundo del descanso. Los números finales van
// aparte: tienen que caer en su segundo. Antes de los diez segundos
// corridos solo suena la cuenta, para no cortar el aviso de entrada.
export function avisoDelDescanso(
	total: number,
	restantes: number,
	corridos: number,
	siguiente: DatosSiguiente | null,
	entreEjercicios = false,
): string | null {
	if (restantes >= 1 && restantes <= 5) return String(restantes);
	if (corridos < 10) return null;
	if (restantes === 20 && total >= 30 && siguiente !== null) {
		if (entreEjercicios) {
			if (corridos < CORRIDOS_PARA_REPETIR) return null;
			// El aviso tiene que terminar antes del de los diez segundos.
			return fraseQueCabe(
				[
					M.sesion.faltan20ConDespues(despuesDe(siguiente, entreEjercicios)),
					M.sesion.faltan20SoloNombre(siguiente.nombre),
				],
				10_000,
			);
		}
		return M.sesion.faltan20(
			siguiente.serie,
			siguiente.total,
			formatearCantidad(siguiente.cantidad, siguiente.unidad, siguiente.porLado),
		);
	}
	if (restantes === 10) return M.sesion.faltan10;
	return anuncioDeCuenta(total, restantes, { soloFinal: false });
}

// Serie intermedia: la serie y el descanso. La cantidad ejecutada entra
// solo si difiere de la indicada. En un descanso corto lo que sigue va
// en el mismo aviso, sin repetir el nombre del ejercicio.
export function avisoAlEntrarDescanso(
	serieCompletada: number,
	totalSeries: number,
	descansoSegundos: number,
	siguiente: DatosSiguiente | null,
	registro: { cantidad: number; indicada: number; unidad: Unidad; porLado?: boolean } | null,
	entreEjercicios = false,
	mismosMusculos = false,
): string {
	const cantidad =
		registro === null
			? undefined
			: registro.cantidad === registro.indicada
				? null
				: formatearCantidad(registro.cantidad, registro.unidad, registro.porLado);
	let texto = M.sesion.anuncioSerieConDescanso(
		serieCompletada, totalSeries, descansoSegundos, cantidad,
	);
	if (siguiente !== null && (entreEjercicios || descansoSegundos <= 30)) {
		texto += ` ${despuesDe(siguiente, entreEjercicios)}`;
		if (entreEjercicios && descansoSegundos > 30 && mismosMusculos) {
			texto += ` ${M.sesion.mismosMusculos}`;
		}
	}
	return texto;
}
