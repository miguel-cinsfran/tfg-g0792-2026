// Qué se muestra al cerrar una sesión. La página aporta los datos
// frescos post-cierre (perfil, estados, historial) y este módulo decide
// la racha, el progreso, la vista previa, las sugerencias y qué sonido
// toca; el anuncio, el sonido y la vibración siguen en la página.
import { calcularRacha } from '$lib/motor/racha';
import { contarProgresoSemana, type ProgresoSemanal } from '$lib/ui/progreso-semanal';
import { obtenerVistaPrevia, type VistaPrevia } from '$lib/motor/vista-previa';
import {
	evaluarSugerenciasDeCierre,
	type SugerenciaProgresion,
} from '$lib/motor/progresion-sugerida';
import { vueltaVigente } from './vuelta-elegida';
import type {
	Ejercicio,
	EstadoEjercicio,
	Perfil,
	SesionCompletada,
} from '$lib/motor/schema';

export type SonidoDeCierre = 'racha' | 'sesion-completada' | null;

export interface DatosDeCierre {
	racha: number | null;
	progreso: ProgresoSemanal | null;
	vistaPrevia: VistaPrevia | null;
	sugerencias: SugerenciaProgresion[];
	sonido: SonidoDeCierre;
}

export interface EntradaDeCierre {
	perfil: Perfil | null;
	estados: EstadoEjercicio[];
	historial: SesionCompletada[];
	resultado: SesionCompletada;
	catalogo: Ejercicio[];
	reglaProgresion: number;
	segPorRepeticion: number;
	ahora: number;
}

// Sin perfil no hay racha, progreso ni vista previa; el sonido y las
// sugerencias dependen solo de si se canceló por dolor.
export function calcularDatosDeCierre(entrada: EntradaDeCierre): DatosDeCierre {
	const { perfil, estados, historial, resultado, catalogo, reglaProgresion, segPorRepeticion, ahora } = entrada;
	const racha = perfil === null ? null : calcularRacha(historial, perfil.dias_semana, ahora);
	const progreso =
		perfil === null ? null : contarProgresoSemana(historial, perfil.dias_semana, ahora);
	const vistaPrevia =
		perfil === null
			? null
			: obtenerVistaPrevia(
				perfil, estados, resultado, catalogo, segPorRepeticion,
				vueltaVigente(historial, ahora),
			);
	let sonido: SonidoDeCierre = null;
	if (!resultado.cancelada_por_dolor) {
		sonido = 'sesion-completada';
		if (progreso !== null && progreso.meta > 0 && progreso.hechas === progreso.meta) {
			sonido = 'racha';
		}
	}
	// El chequeo se evalúa contra el historial previo: la base ya trae la
	// sesión cerrada adentro y su id la distingue. Racha, progreso y
	// vista previa siguen con el historial completo, como hoy. El
	// objetivo del perfil define el rango, la holgura y el paso de cada
	// sugerencia; sin perfil no hay sugerencias que evaluar.
	const previo = historial.filter((s) => s.id !== resultado.id);
	const sugerencias =
		resultado.cancelada_por_dolor || perfil === null
			? []
			: evaluarSugerenciasDeCierre(previo, resultado, catalogo, reglaProgresion, estados, perfil.objetivo);
	return { racha, progreso, vistaPrevia, sugerencias, sonido };
}
