import { anunciarPolite } from '$lib/a11y/live-region';
import { M } from '$lib/mensajes/ui';
import { obtenerEjercicio } from '$lib/catalogo/consultas';
import { obtenerCatalogo } from '$lib/catalogo/estado';
import { varianteDeHoy } from '$lib/motor/cambio-de-hoy';
import { seriesHechas } from '$lib/motor/serie';
import { cambiarPorHoy, descartar, omitirEjercicio } from '$lib/stores/sesion.svelte';
import type { EstadoEjercicio, Perfil, SesionEnCurso } from '$lib/motor/schema';
import { piloto } from './cableado-piloto.svelte';
import type { Evento } from './fases';

export interface PantallaCambio {
	sesion: () => SesionEnCurso | null;
	perfil: () => Perfil | null | undefined;
	estados: () => EstadoEjercicio[];
	transicionar: (evento: Evento) => void;
	cerrar: () => Promise<void>;
	volverAlInicio: () => void;
}

type EstadoCambio = {
	variante: ReturnType<typeof varianteDeHoy>;
};

export function descartarSinSeries(alVolver: () => void): void {
	descartar();
	anunciarPolite(M.sesion.anuncioSesionDescartada);
	alVolver();
}

function abrir(estado: EstadoCambio, pantalla: PantallaCambio): void {
	const s = pantalla.sesion();
	const perfil = pantalla.perfil();
	const slot = s?.plan[s.indice_ejercicio];
	const ejercicio = slot === undefined ? undefined : obtenerEjercicio(slot.ejercicio_id);
	estado.variante = s && perfil && ejercicio
		? varianteDeHoy(ejercicio, [...obtenerCatalogo()], pantalla.estados(), perfil, s.plan)
		: null;
	pantalla.transicionar({ tipo: 'abrirCambio' });
}

function cambiar(estado: EstadoCambio, pantalla: PantallaCambio): void {
	const s = pantalla.sesion();
	const perfil = pantalla.perfil();
	if (!estado.variante || !s || !perfil) return;
	cambiarPorHoy(estado.variante, pantalla.estados(), perfil.objetivo, Date.now());
	piloto.avisarSustitutoOmitido();
	pantalla.transicionar({ tipo: 'cambiarPorHoy' });
}

function omitir(pantalla: PantallaCambio): void {
	omitirEjercicio(Date.now());
	const despues = pantalla.sesion();
	const esFinDeSesion = despues !== null && despues.indice_ejercicio >= despues.plan.length;
	pantalla.transicionar({ tipo: 'omitirHoy', esFinDeSesion });
	if (esFinDeSesion) {
		if (despues !== null && seriesHechas(despues.ejecutados) > 0) void pantalla.cerrar();
		else descartarSinSeries(pantalla.volverAlInicio);
		return;
	}
	piloto.avisarSustitutoOmitido();
}

function volver(pantalla: PantallaCambio): void {
	pantalla.transicionar({ tipo: 'cancelarCambio' });
}

export function crearCambioEnCurso(pantalla: PantallaCambio) {
	const estado = $state<EstadoCambio>({ variante: null });
	return {
		get variante() { return estado.variante; },
		abrir: () => abrir(estado, pantalla),
		cambiar: () => cambiar(estado, pantalla),
		omitir: () => omitir(pantalla),
		volver: () => volver(pantalla),
	};
}
