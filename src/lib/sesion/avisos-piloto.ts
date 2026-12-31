// Anuncios de cambio de fase del piloto, separados del cableado de la
// pantalla. Los avisos del descanso los decide la función pura que recibe
// el Temporizador.

import { M } from '$lib/mensajes/ui';
import { obtenerEjercicio } from '$lib/catalogo/consultas';
import { ejercicioDeUltimaSerie, mismoGrupoMuscular } from '$lib/motor/serie';
import type { SesionEnCurso } from '$lib/motor/schema';
import { sonar } from '$lib/sonido/reproducir';
import { vibrar } from '$lib/haptica/vibrar';
import { obtenerSesion } from '$lib/stores/sesion.svelte';
import { avisarSesion, DEMORA_EN_TURNO, DEMORA_TRAS_FOCO } from './aviso-de-sesion';
import {
	avisoAlEntrarDescanso,
	contarSeriesDeSesion,
	datosSiguientesDe,
	textoEnSerieSinNombre,
} from './anuncios-de-serie';
import type { ModoSesion } from './ajustes-sesion';

// En manual el título ya dice el nombre: el aviso solo da la serie y su
// cantidad. Espera al título y va por el lector sin cortar su lectura.
export function avisarEntradaManual(): void {
	vibrar('inicio');
	const s = obtenerSesion();
	if (s === null) return;
	const { hechas, total } = contarSeriesDeSesion(s);
	const datos = datosSiguientesDe(s);
	if (datos !== null) {
		avisarSesion(M.sesion.anuncioCambioEjercicioManual(textoEnSerieSinNombre(datos), hechas, total), {
			demora: DEMORA_EN_TURNO,
			turno: 'espera',
		});
	}
	sonar('inicio-serie');
}

// Sustituto y ejercicio omitido: en automático la preparación dice qué
// sigue; en manual lo dice el aviso sin nombre, igual que el cambio.
export function avisarSustitutoOmitido(modo: ModoSesion): void {
	if (modo === 'manual') avisarEntradaManual();
	else vibrar('inicio');
}

// Solo se dice «mismos músculos» cuando el ejercicio recién hecho y el que
// sigue comparten grupo: en la pareja, core y empuje no lo comparten.
function mismosMusculosEnDescanso(sesion: SesionEnCurso): boolean {
	const ultimo = ejercicioDeUltimaSerie(sesion);
	const slot = sesion.plan[sesion.indice_ejercicio];
	if (ultimo === null || slot === undefined) return false;
	return mismoGrupoMuscular(
		obtenerEjercicio(ultimo.ejercicio_id)?.patron,
		obtenerEjercicio(slot.ejercicio_id)?.patron,
	);
}

export function avisarDescanso(
	serieCompletada: number,
	totalSeries: number,
	descansoSegundos: number,
	registro: { cantidad: number; indicada: number; unidad: 'repeticiones' | 'segundos'; porLado?: boolean },
	entreEjercicios = false,
): void {
	const s = obtenerSesion();
	const datos = s === null ? null : datosSiguientesDe(s);
	const mismosMusculos = s === null ? false : mismosMusculosEnDescanso(s);
	const texto = avisoAlEntrarDescanso(
		serieCompletada, totalSeries, descansoSegundos, datos, registro, entreEjercicios, mismosMusculos,
	);
	avisarSesion(texto, { demora: DEMORA_TRAS_FOCO });
}

// Al terminar en automático el relevo lo da la señal de la serie, que sale
// del conductor. En manual, y al omitir en los dos modos, suena el cierre
// del descanso; en manual se dice además la serie que toca, detrás del
// título que ya recibió el foco.
export function avisarFinDescanso(
	omitido: boolean,
	modo: ModoSesion,
	entreEjercicios = false,
): void {
	if (entreEjercicios && modo === 'manual') {
		avisarEntradaManual();
		return;
	}
	if (omitido || modo === 'manual') {
		sonar('fin-descanso');
		vibrar('descanso-fin');
	}
	if (modo === 'manual') {
		const s = obtenerSesion();
		const datos = s === null ? null : datosSiguientesDe(s);
		if (datos !== null) {
			avisarSesion(`${textoEnSerieSinNombre(datos)}.`, { demora: DEMORA_EN_TURNO, turno: 'espera' });
		}
	}
}
