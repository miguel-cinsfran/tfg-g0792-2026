// Anuncios de cambio de fase del piloto, separados del cableado de la
// pantalla. Guardan si ya se dijo lo que sigue en el descanso.

import { M } from '$lib/mensajes/ui';
import { anunciarPolite } from '$lib/a11y/live-region';
import { sonar, precargar } from '$lib/sonido/reproducir';
import { vibrar } from '$lib/haptica/vibrar';
import { obtenerSesion } from '$lib/stores/sesion.svelte';
import { avisarSesion } from './aviso-de-sesion';
import {
	avisoAlEntrarDescanso,
	avisoAlSalirDescanso,
	contarSeriesDeSesion,
	datosSiguientesDe,
	textoEnSerieSinNombre,
	textoLoQueSigue,
} from './anuncios-de-serie';
import type { ModoSesion } from './ajustes-sesion';

let yaSeDijoLoQueSigue = false;

export function reiniciarAvisos(): void {
	yaSeDijoLoQueSigue = false;
}

// En manual el título ya dice el nombre: el aviso solo da la serie y su
// cantidad. Espera al título y va a la región viva, sin cortar su lectura.
export function avisarEntradaManual(): void {
	vibrar('inicio');
	const s = obtenerSesion();
	if (s === null) return;
	const { hechas, total } = contarSeriesDeSesion(s);
	const datos = datosSiguientesDe(s);
	if (datos !== null) {
		avisarSesion(M.sesion.anuncioCambioEjercicioManual(textoEnSerieSinNombre(datos), hechas, total), {
			demora: 1000,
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

export function avisarDescanso(
	serieCompletada: number,
	totalSeries: number,
	descansoSegundos: number,
	registro: { cantidad: number; indicada: number; unidad: 'repeticiones' | 'segundos' },
): void {
	const s = obtenerSesion();
	const datos = s === null ? null : datosSiguientesDe(s);
	const { texto, sonido } = avisoAlEntrarDescanso(
		serieCompletada, totalSeries, descansoSegundos, datos, registro,
	);
	avisarSesion(texto, { demora: 1500 });
	if (sonido !== null) sonar(sonido);
	precargar('fin-descanso');
	yaSeDijoLoQueSigue = descansoSegundos < 20;
}

// Lo que sigue a los 15 s de descanso corrido. En el descanso la persona
// está usando la pantalla: este aviso espera su turno en vez de cortar.
export function avisarLoQueSigue(): boolean {
	if (yaSeDijoLoQueSigue) return false;
	const s = obtenerSesion();
	const datos = s === null ? null : datosSiguientesDe(s);
	if (datos === null) return false;
	anunciarPolite(textoLoQueSigue(datos));
	yaSeDijoLoQueSigue = true;
	return true;
}

// Al omitir el descanso en automático la cuenta de arranque dice solo
// números, así que el aviso se calla para no pisarlos. En manual no hay
// cuenta y el aviso sigue siendo la única salida.
export function avisarFinDescanso(omitido: boolean, modo: ModoSesion): void {
	const s = obtenerSesion();
	const datos = s === null ? null : datosSiguientesDe(s);
	if (datos !== null && (!omitido || modo === 'manual')) {
		const { texto } = avisoAlSalirDescanso(datos, yaSeDijoLoQueSigue);
		if (texto !== null) avisarSesion(texto, { demora: 1500 });
	}
	yaSeDijoLoQueSigue = false;
}
