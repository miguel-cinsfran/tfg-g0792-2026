// Cableado del piloto para la pantalla de la sesión: relee los ajustes al
// entrar, arma la entrada al ejercicio y maneja pausa, reanudado, detención
// y la transición de fase. La pantalla llama al entrar y al desmontar;
// EjercicioSesion dispara la entrada al montarse en EJERCICIO y registra
// a dónde cierra.

import { M } from '$lib/mensajes/ui';
import { anunciarYa } from '$lib/a11y/anunciar-ya';
import { sonar } from '$lib/sonido/reproducir';
import { vibrar } from '$lib/haptica/vibrar';
import { obtenerSesion } from '$lib/stores/sesion.svelte';
import type { SesionEnCurso } from '$lib/motor/schema';
import { avisarSesion, limpiarAvisoSesion } from './aviso-de-sesion';
import { acompanante } from './acompanar';
import * as descanso from './descanso-en-curso.svelte';
import * as avisos from './avisos-piloto';
import { crearPiloto, type EstadoPiloto, type Piloto } from './conducir-piloto';
import { armarEntrada, compasDe, opcionesDePreparacion, type AjustesCableado } from './entrada-piloto';
import {
	leerModoSesion,
	leerSegundosPorRepeticion,
	leerSegundosDePreparacion,
	type ModoSesion,
} from './ajustes-sesion';
import type { OrigenPiloto } from './piloto';
import type { Evento, OrigenDolor, Resultado, Subvista } from './fases';

export type DestinoCableado = {
	anunciarPausa: () => void;
	alSostenerTerminado: (segundos: number) => void;
	alRitmoTerminado: () => void;
};

let conductor: Piloto | null = null;
let destino: DestinoCableado | null = null;
let ajustes: AjustesCableado | null = null;
let vinoDeDescanso = false;
let descansoOmitido: false | OrigenPiloto = false;
let finalDescansoFuera = false;
let avisoSustitutoOmitido = false;
let ultimaClave: string | null = null;
let textoPreparacionInicial: string | null = null;
let ritmoTerminadoSolo = false;
// Instante del último cambio que llegó solo, para ignorar el toque que
// llega pegado a él. performance.now() mide aunque el reloj del sistema cambie.
let ultimoCambioSolo: number | null = null;
let estado = $state<EstadoPiloto | null>(null);

function registrarCambioSolo(): void {
	ultimoCambioSolo = performance.now();
}

function toqueTardio(): boolean {
	return ultimoCambioSolo !== null && performance.now() - ultimoCambioSolo < 700;
}
// Fase que registró transicionar. La pausa y la cuenta del descanso viven
// en descanso-en-curso: el descanso no tiene piloto.
let fase: Subvista = 'EJERCICIO';
// Al entrar con la app oculta la serie arranca en pausa, sin sonido ni
// número: la persona no está mirando la pantalla.
let entrandoOculto = false;

function obtenerEstado(): EstadoPiloto | null { return estado; }
function hayAccion(): boolean { return estado !== null; }
function enPausa(): boolean { return estado !== null ? estado.enPausa : descanso.enPausa(); }
function pausarPorVentana(): void {
	if (fase === 'DESCANSO' && estado === null) {
		acompanante.bajar();
		descanso.pausarPorVentana();
	}
}

function subirNivelDescanso(): void {
	if (fase === 'DESCANSO' && estado === null && !descanso.enPausa()) acompanante.subir();
}

function reanudarPorVentana(): void {
	descanso.reanudarPorVentana();
	subirNivelDescanso();
}

function registrarDestino(nuevo: DestinoCableado): void {
	destino = nuevo;
}

function obtenerConductor(): Piloto {
	if (conductor === null) {
		conductor = crearPiloto({
			musica: acompanante,
			sonar: (e) => { if (!entrandoOculto) sonar(e); },
			vibrar: (t) => { if (!entrandoOculto) vibrar(t); },
			anunciar: (t) => { if (!entrandoOculto) anunciarYa(t); },
			avisar: (t) => { if (!entrandoOculto) avisarSesion(t); },
			anunciarPausa: () => destino?.anunciarPausa(),
			alEstado: (e) => {
				estado = e;
			},
			alSostenerTerminado: (s) => {
				registrarCambioSolo();
				destino?.alSostenerTerminado(s);
			},
			alRitmoTerminado: () => {
				registrarCambioSolo();
				ritmoTerminadoSolo = true;
				destino?.alRitmoTerminado();
			},
			alTerminarConteo: () => registrarCambioSolo(),
		});
	}
	return conductor;
}

// En automático la preparación dice qué sigue, igual que al aceptar un
// sustituto o al omitir un ejercicio. En manual lo dice el aviso sin nombre.
function avisarCambioDeEjercicio(): void {
	if (leerAjustes().modo === 'manual') avisos.avisarEntradaManual();
	else avisoSustitutoOmitido = true;
}

// Sustituto y ejercicio omitido: en automático lo dice la preparación; en
// manual lo dice el aviso sin nombre, igual que el cambio de ejercicio.
function avisarSustitutoOmitido(): void {
	const modo = leerAjustes().modo;
	if (modo !== 'manual') {
		vibrar('inicio');
		avisoSustitutoOmitido = true;
		return;
	}
	avisos.avisarSustitutoOmitido(modo);
}

// Los ajustes se leen al entrar a la pantalla y quedan fijos hasta salir.
function leerAjustes(): AjustesCableado {
	if (ajustes === null) {
		ajustes = {
			modo: leerModoSesion(),
			segPorRep: leerSegundosPorRepeticion(),
			prep: leerSegundosDePreparacion(),
		};
	}
	return ajustes;
}

// Entrar con una sesión empezada, de donde sea, descarta el piloto anterior
// y arranca de nuevo la serie en curso con los ajustes guardados.
function entrarALaPantalla(sesion: SesionEnCurso, textoPreparacion?: string): void {
	conductor?.detener();
	conductor = null;
	estado = null;
	ajustes = null;
	ultimaClave = null;
	textoPreparacionInicial = textoPreparacion ?? null;
	vinoDeDescanso = false;
	descansoOmitido = false;
	finalDescansoFuera = false;
	avisoSustitutoOmitido = false;
	ritmoTerminadoSolo = false;
	ultimoCambioSolo = null;
	descanso.reiniciar();
	fase = 'EJERCICIO';
	leerAjustes();
	entrarSiCorresponde(sesion);
}

// Salir de la pantalla detiene el reloj en silencio: la persona ya está
// en Inicio. Soltar los ajustes deja que la próxima entrada lea los
// guardados antes de que el ejercicio arme su acción.
function salirDeLaPantalla(): void {
	conductor?.detener();
	conductor = null;
	estado = null;
	ajustes = null;
	ritmoTerminadoSolo = false;
	ultimoCambioSolo = null;
	descanso.reiniciar();
}

// Una vez por serie: al volver del reporte de dolor la acción sigue en
// marcha o ya terminó, no se reentra.
function entrarSiCorresponde(sesion: SesionEnCurso | null): void {
	if (!sesion || !destino) return;
	const slot = sesion.plan[sesion.indice_ejercicio];
	if (!slot) return;
	// Una pantalla anterior pudo dejar la fase en DESCANSO.
	if (fase !== 'EJERCICIO') {
		fase = 'EJERCICIO';
		descanso.quitarPausa();
	}
	const ajustesLeidos = leerAjustes();
	const clave = `${sesion.indice_ejercicio}-${sesion.indice_serie}`;
	const desdeDescanso = vinoDeDescanso;
	const origen = descansoOmitido === false ? undefined : descansoOmitido;
	const actual = obtenerConductor();
	if (actual.enMarcha() && clave === ultimaClave && !desdeDescanso) return;
	ultimaClave = clave;
	entrandoOculto = desdeDescanso && typeof document !== 'undefined' && document.hidden;
	const entrada = armarEntrada(slot, ajustesLeidos, desdeDescanso, origen);
	const opciones = opcionesDePreparacion(slot, ajustesLeidos, avisoSustitutoOmitido, textoPreparacionInicial);
	avisoSustitutoOmitido = false;
	textoPreparacionInicial = null;
	acompanante.preparar(compasDe(slot, ajustesLeidos));
	actual.entrar(entrada, opciones);
	if (entrandoOculto || finalDescansoFuera) actual.pausar(!entrandoOculto);
	entrandoOculto = false;
	vinoDeDescanso = false;
	descansoOmitido = false;
	finalDescansoFuera = false;
}

// Pausar y Reanudar de la pantalla: el piloto si hay una acción en marcha,
// y el descanso si la fase es DESCANSO. Abrir una ventana pausa igual, pero
// sin anunciar: el foco del diálogo tiene que hablar primero.
function pausar(conAnuncio = true): void {
	if (estado !== null) {
		conductor?.pausar(conAnuncio);
	} else if (fase === 'DESCANSO' && !descanso.enPausaPorPersona()) {
		acompanante.bajar();
		descanso.ponerEnPausa();
		if (conAnuncio) avisarSesion(M.sesion.anuncioEnPausa);
	}
}

function hayAccionEnPausa(): boolean {
	return (estado !== null && estado.enPausa) || (fase === 'DESCANSO' && descanso.enPausaPorPersona());
}

// Las ventanas devuelven el foco al control que tienen debajo. Si quedó
// una cuenta en pausa, ese control es Reanudar.
function devolverFocoReanudar(): void {
	if (hayAccionEnPausa()) document.getElementById('piloto-pausa')?.focus();
}

// La cantidad cumplida la da el conductor: la última repetición dicha o
// los segundos transcurridos. Al registrar se detiene la acción en silencio.
function finalizarSerie(): number | null {
	const cantidad = conductor?.cantidadAlFinalizar() ?? null;
	conductor?.detener();
	return cantidad;
}

function omitirPreparacion(): void {
	conductor?.omitirPreparacion();
}

// Manual por tiempo: "Iniciar" entra en la cuenta de arranque del piloto.
function iniciarTiempo(): void {
	const s = obtenerSesion();
	const slot = s?.plan[s.indice_ejercicio];
	if (!slot) return;
	obtenerConductor().entrar(armarEntrada(slot, leerAjustes(), false, 'iniciar'), null);
}

// La página distingue el descanso cumplido del omitido antes de cambiar
// de fase: el primero arranca directo, el segundo lleva cuenta de arranque.
function registrarFinDescanso(omitido: boolean, entreEjercicios = false, restantes?: number): void {
	limpiarAvisoSesion();
	finalDescansoFuera = !omitido && restantes !== undefined && restantes <= -2;
	if (!omitido) registrarCambioSolo();
	// Bajar calla el barrido pendiente; subir en el mismo paso deja la canción plena.
	if (omitido) acompanante.bajar();
	acompanante.subir();
	vinoDeDescanso = true;
	descansoOmitido = omitido ? (entreEjercicios ? 'nuevo' : 'omitido') : false;
	descanso.soltar();
}

function reanudar(): void {
	if (estado !== null) {
		conductor?.reanudar();
	} else if (fase === 'DESCANSO' && descanso.enPausaPorPersona()) {
		descanso.quitarPausa();
		avisarSesion(M.sesion.anuncioReanudado);
		subirNivelDescanso();
	}
}

// La pantalla pide el modo antes de que el piloto entre: lo lee del
// almacén, que es lo que manda al abrir la pantalla.
function modoActual(): ModoSesion {
	return leerModoSesion();
}

function detener(): void {
	conductor?.detener();
}

function reiniciar(): void {
	detener();
	conductor = null;
	ajustes = null;
	vinoDeDescanso = false;
	descansoOmitido = false;
	finalDescansoFuera = false;
	descanso.reiniciar();
	ultimaClave = null;
	textoPreparacionInicial = null;
	ritmoTerminadoSolo = false;
	ultimoCambioSolo = null;
}

// Salir de EJERCICIO detiene el reloj, salvo al reporte de dolor, que
// lo deja en pausa para reanudar al volver. Omitir arranca de cero.
function alSalir(subvista: Subvista, evento: Evento, resultado: Resultado): Subvista {
	if (resultado.tipo !== 'ir-a') return subvista;
	const proxima = resultado.subvista;
	if (evento.tipo === 'omitirPatron' || evento.tipo === 'continuarSustituto') {
		reiniciar();
	} else if (evento.tipo === 'cerrarSerie') {
		const espera = ritmoTerminadoSolo ? 2 : 0;
		ritmoTerminadoSolo = false;
		detener();
		acompanante.cerrar(evento.esFinDeSesion, espera);
	} else if (evento.tipo === 'abrirDolor') {
		if (fase === 'DESCANSO' && estado === null) pausarPorVentana(); else pausar(false);
	} else if (subvista === 'EJERCICIO' && proxima !== 'EJERCICIO' && proxima !== 'DOLOR_ZONAS') {
		detener();
	}
	return proxima;
}

// Aplica al piloto la transición de fase y ajusta el origen del dolor:
// abrir el reporte lo fija y salir del flujo lo limpia. Devuelve la fase
// y el origen con los que sigue la pantalla.
function transicionar(
	subvista: Subvista,
	evento: Evento,
	resultado: Resultado,
	origenDolor: OrigenDolor | null,
	saleDelDolor: boolean,
): { subvista: Subvista; origenDolor: OrigenDolor | null } {
	const proxima = alSalir(subvista, evento, resultado);
	// La ventana se suelta al volver al descanso o al salir, no al abrir el reporte.
	if (proxima === 'DESCANSO' || (subvista === 'DESCANSO' && proxima !== 'DOLOR_ZONAS')) {
		descanso.reanudarPorVentana();
	}
	// Un descanso nuevo arranca corriendo; volver del reporte conserva la pausa.
	if (proxima === 'DESCANSO' && !saleDelDolor) descanso.quitarPausa();
	fase = proxima;
	// El resumen no deja la canción sonando baja. Si la última serie cerró
	// normal, cerrar() ya la apagó y terminar() no hace nada.
	if (proxima === 'CIERRE') acompanante.terminar();
	if (proxima === 'DESCANSO') {
		subirNivelDescanso();
		const s = obtenerSesion();
		const slot = s?.plan[s.indice_ejercicio];
		if (slot) acompanante.preparar(compasDe(slot, leerAjustes()));
	}
	let origen = origenDolor;
	if (evento.tipo === 'abrirDolor') {
		origen = evento.desde;
	} else if (saleDelDolor) {
		origen = null;
	}
	return { subvista: proxima, origenDolor: origen };
}

// Al ocultarse pausa solo la serie o su preparación, sin anunciar; el
// descanso sigue corriendo. Al volver dice "En pausa" si algo quedó detenido;
// si el descanso terminó fuera, entrarSiCorresponde ya pausó la serie.
function vigilarSegundoPlano(): () => void {
	if (typeof document === 'undefined') return () => {};
	const alCambiar = (): void => {
		if (document.hidden && hayAccion()) pausar(false);
		else if (!document.hidden && hayAccionEnPausa()) avisarSesion(M.sesion.anuncioEnPausa);
	};
	document.addEventListener('visibilitychange', alCambiar);
	return () => {
		document.removeEventListener('visibilitychange', alCambiar);
	};
}

export const piloto = {
	registrarDestino,
	avisarCambioDeEjercicio,
	avisarDescanso: avisos.avisarDescanso,
	avisarFinDescanso: avisos.avisarFinDescanso,
	entrarALaPantalla,
	salirDeLaPantalla,
	entrarSiCorresponde,
	pausar,
	reanudar,
	pausarPorVentana,
	reanudarPorVentana,
	leerDescanso: descanso.leer,
	guardarDescanso: descanso.guardar,
	hayAccionEnPausa,
	devolverFocoReanudar,
	finalizarSerie,
	omitirPreparacion,
	iniciarTiempo,
	registrarFinDescanso,
	avisarSustitutoOmitido,
	transicionar,
	vigilarSegundoPlano,
	toqueTardio,
	hay: hayAccion,
	obtenerEstado,
	enPausa,
	modo: modoActual,
};
