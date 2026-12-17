// Conduce las acciones del piloto en la pantalla de sesión: decide la
// acción al entrar al ejercicio y la corre con dos relojes, uno para las
// cuentas (preparación y arranque) y otro para la acción en curso. Así la
// cuenta de arranque puede correr sin perder lo que faltaba de la acción.
// Sin Svelte ni Dexie: la pantalla pasa sonido, vibración y anuncios.

import { anuncioDeCuenta, segundoDeMitad } from './cuenta-hablada';
import { decidirPiloto, type AccionPiloto, type EntradaPiloto } from './piloto';
import { crearRelojPiloto, type RelojPiloto, type TemporizadorPiloto } from './reloj-piloto';

// El aviso de la preparación espera para que el lector termine de leer el
// título de la fase anterior. Lo que llega en la espera lo reemplaza.
const DEMORA_ANUNCIO_MS = 1500;
const SEGUNDOS_ARRANQUE = 5;

export type EstadoPiloto =
	| { accion: 'preparar' | 'arranque' | 'sostener'; restantes: number; duracion: number; enPausa: boolean; ciclo: number }
	| { accion: 'ritmo'; repeticion: number; total: number; enPausa: boolean; ciclo: number };

export type EfectosPiloto = {
	sonar: (
		evento: 'inicio-preparacion' | 'cuenta-largada' | 'largada' | 'repeticion' | 'mitad-tiempo',
	) => void;
	vibrar: (tipo: 'corto' | 'largo') => void;
	anunciar: (texto: string) => void;
	avisar: (texto: string) => void;
	anunciarPausa: () => void;
	alEstado: (estado: EstadoPiloto | null) => void;
	alSostenerTerminado: (segundos: number) => void;
	alRitmoTerminado: () => void;
};

export type Piloto = {
	entrar: (entrada: EntradaPiloto, anuncio: string | null) => void;
	pausar: (conAnuncio?: boolean) => void;
	reanudar: () => void;
	detener: () => void;
	enMarcha: () => boolean;
	cantidadAlFinalizar: () => number | null;
	omitirPreparacion: () => void;
};

type EstadoConductor = {
	accion: 'preparar' | 'arranque' | 'sostener' | 'ritmo' | null;
	accionGuardada: 'sostener' | 'ritmo' | null;
	duracionGuardada: number;
	restantesGuardados: number;
	cantidadGuardada: number | null;
	enPausa: boolean;
	ciclo: number;
	restantes: number;
	duracion: number;
	repeticion: number;
	total: number;
	ultimaEntrada: EntradaPiloto | null;
	avisoPendiente: ReturnType<typeof setTimeout> | null;
};

function nuevoEstado(): EstadoConductor {
	return {
		accion: null,
		accionGuardada: null,
		duracionGuardada: 0,
		restantesGuardados: 0,
		cantidadGuardada: null,
		enPausa: false,
		ciclo: 0,
		restantes: 0,
		repeticion: 1,
		total: 0,
		duracion: 0,
		ultimaEntrada: null,
		avisoPendiente: null,
	};
}

function publicar(estado: EstadoConductor, efectos: EfectosPiloto): void {
	if (estado.accion === null) {
		efectos.alEstado(null);
		return;
	}
	if (estado.accion === 'ritmo') {
		efectos.alEstado({
			accion: 'ritmo',
			repeticion: estado.repeticion,
			total: estado.total,
			enPausa: estado.enPausa,
			ciclo: estado.ciclo,
		});
	} else {
		efectos.alEstado({
			accion: estado.accion,
			restantes: estado.restantes,
			duracion: estado.duracion,
			enPausa: estado.enPausa,
			ciclo: estado.ciclo,
		});
	}
}

function limpiarAviso(estado: EstadoConductor): void {
	if (estado.avisoPendiente !== null) {
		clearTimeout(estado.avisoPendiente);
		estado.avisoPendiente = null;
	}
}

// La cuenta de arranque dice el 5 al empezar y corre sin otro texto. El
// reloj de la acción queda quieto con lo que faltaba, listo para reanudar.
function comenzarArranque(
	estado: EstadoConductor,
	efectos: EfectosPiloto,
	relojConteo: RelojPiloto,
): void {
	estado.accion = 'arranque';
	estado.restantes = SEGUNDOS_ARRANQUE;
	estado.duracion = SEGUNDOS_ARRANQUE;
	estado.enPausa = false;
	efectos.anunciar(String(SEGUNDOS_ARRANQUE));
	relojConteo.iniciar({ tipo: 'arranque', segundos: SEGUNDOS_ARRANQUE });
}

function entrar(
	estado: EstadoConductor,
	efectos: EfectosPiloto,
	relojConteo: RelojPiloto,
	relojAccion: RelojPiloto,
	entrada: EntradaPiloto,
	anuncio: string | null,
): void {
	relojConteo.detener();
	relojAccion.detener();
	limpiarAviso(estado);
	estado.accion = null;
	estado.enPausa = false;
	estado.accionGuardada = null;
	estado.duracionGuardada = 0;
	estado.restantesGuardados = 0;
	estado.cantidadGuardada = null;
	const decision = decidirPiloto(entrada);
	if (decision.tipo === 'nada') {
		efectos.alEstado(null);
		return;
	}
	estado.ciclo += 1;
	estado.ultimaEntrada = entrada;
	iniciarDecision(estado, efectos, relojConteo, relojAccion, decision, anuncio);
}

// Cada decisión arranca su reloj. La preparación espera el aviso que la
// presenta; el arranque dice su primer número desde comenzarArranque.
function iniciarDecision(
	estado: EstadoConductor,
	efectos: EfectosPiloto,
	relojConteo: RelojPiloto,
	relojAccion: RelojPiloto,
	decision: AccionPiloto,
	anuncio: string | null,
): void {
	if (decision.tipo === 'preparar') {
		estado.accion = 'preparar';
		estado.restantes = decision.segundos;
		estado.duracion = decision.segundos;
		efectos.sonar('inicio-preparacion');
		if (anuncio !== null) {
			const texto = anuncio;
			estado.avisoPendiente = setTimeout(() => {
				estado.avisoPendiente = null;
				efectos.avisar(texto);
			}, DEMORA_ANUNCIO_MS);
		}
		relojConteo.iniciar({ tipo: 'preparar', segundos: decision.segundos });
	} else if (decision.tipo === 'arranque') {
		comenzarArranque(estado, efectos, relojConteo);
	} else if (decision.tipo === 'sostener') {
		estado.accion = 'sostener';
		estado.restantes = decision.segundos;
		estado.duracion = decision.segundos;
		relojAccion.iniciar({ tipo: 'sostener', segundos: decision.segundos });
	} else if (decision.tipo === 'ritmo') {
		estado.accion = 'ritmo';
		estado.total = decision.repeticiones;
		estado.repeticion = 1;
		relojAccion.iniciar({
			tipo: 'ritmo',
			repeticiones: decision.repeticiones,
			segundosPorRepeticion: decision.segundosPorRepeticion,
		});
	}
	publicar(estado, efectos);
}

// La preparación, el arranque y el ejercicio por tiempo dicen su cuenta.
// El ritmo no: su número sale en alRepeticion. La mitad suena una vez.
function anunciarCuenta(estado: EstadoConductor, efectos: EfectosPiloto, restantes: number): void {
	if (estado.accion === 'preparar' || estado.accion === 'arranque') {
		const texto = anuncioDeCuenta(estado.duracion, restantes, { soloFinal: true });
		if (texto !== null) efectos.anunciar(texto);
	} else if (estado.accion === 'sostener') {
		const texto = anuncioDeCuenta(estado.duracion, restantes, { soloFinal: false });
		if (texto !== null) efectos.anunciar(texto);
		if (restantes === segundoDeMitad(estado.duracion)) efectos.sonar('mitad-tiempo');
	}
}

function terminarConteo(
	estado: EstadoConductor,
	efectos: EfectosPiloto,
	relojConteo: RelojPiloto,
	relojAccion: RelojPiloto,
): void {
	if (estado.accion === null) return;
	efectos.sonar('largada');
	efectos.vibrar('largo');
	if (estado.accionGuardada !== null) {
		const accion = estado.accionGuardada;
		estado.accionGuardada = null;
		estado.cantidadGuardada = null;
		estado.accion = accion;
		estado.duracion = estado.duracionGuardada;
		estado.restantes = estado.restantesGuardados;
		estado.enPausa = false;
		if (accion === 'ritmo') relojAccion.reiniciarRepeticion();
		else relojAccion.reanudar();
		publicar(estado, efectos);
		if (accion === 'ritmo') efectos.anunciar(String(estado.repeticion));
	} else if (estado.ultimaEntrada !== null) {
		entrar(estado, efectos, relojConteo, relojAccion, { ...estado.ultimaEntrada, trasPreparar: true }, null);
	}
}

function terminarAccion(estado: EstadoConductor, efectos: EfectosPiloto): void {
	const hecha = estado.accion;
	estado.accion = null;
	estado.enPausa = false;
	estado.accionGuardada = null;
	estado.duracionGuardada = 0;
	estado.restantesGuardados = 0;
	estado.cantidadGuardada = null;
	efectos.alEstado(null);
	if (hecha === 'sostener') efectos.alSostenerTerminado(estado.duracion);
	else if (hecha === 'ritmo') efectos.alRitmoTerminado();
}

function pausar(
	estado: EstadoConductor,
	efectos: EfectosPiloto,
	relojConteo: RelojPiloto,
	relojAccion: RelojPiloto,
	conAnuncio: boolean,
): void {
	if (estado.accion === null || estado.enPausa) return;
	limpiarAviso(estado);
	relojConteo.pausar();
	relojAccion.pausar();
	estado.enPausa = true;
	if (conAnuncio) efectos.anunciarPausa();
	publicar(estado, efectos);
}

function reanudar(
	estado: EstadoConductor,
	efectos: EfectosPiloto,
	relojConteo: RelojPiloto,
): void {
	if (estado.accion === null || !estado.enPausa) return;
	if (estado.accion === 'preparar' || estado.accion === 'arranque') {
		relojConteo.reanudar();
		estado.enPausa = false;
		publicar(estado, efectos);
		return;
	}
	estado.accionGuardada = estado.accion;
	estado.duracionGuardada = estado.duracion;
	estado.restantesGuardados = estado.restantes;
	estado.cantidadGuardada =
		estado.accion === 'ritmo' ? estado.repeticion : estado.duracion - estado.restantes;
	comenzarArranque(estado, efectos, relojConteo);
	publicar(estado, efectos);
}

function detener(estado: EstadoConductor, efectos: EfectosPiloto, relojConteo: RelojPiloto, relojAccion: RelojPiloto): void {
	limpiarAviso(estado);
	if (estado.accion === null) {
		relojConteo.detener();
		relojAccion.detener();
		return;
	}
	relojConteo.detener();
	relojAccion.detener();
	estado.accion = null;
	estado.enPausa = false;
	estado.accionGuardada = null;
	estado.duracionGuardada = 0;
	estado.restantesGuardados = 0;
	estado.cantidadGuardada = null;
	efectos.alEstado(null);
}

function cantidadAlFinalizar(estado: EstadoConductor): number | null {
	if (estado.accion === null) return null;
	if (estado.accion === 'preparar') return 0;
	if (estado.accion === 'arranque') return estado.cantidadGuardada ?? 0;
	if (estado.accion === 'ritmo') return estado.repeticion;
	return estado.duracion - estado.restantes;
}

function omitirPreparacion(
	estado: EstadoConductor,
	efectos: EfectosPiloto,
	relojConteo: RelojPiloto,
	relojAccion: RelojPiloto,
): void {
	if (estado.accion !== 'preparar' && estado.accion !== 'arranque') return;
	limpiarAviso(estado);
	relojConteo.detener();
	if (estado.restantes > SEGUNDOS_ARRANQUE) {
		comenzarArranque(estado, efectos, relojConteo);
		publicar(estado, efectos);
	} else {
		terminarConteo(estado, efectos, relojConteo, relojAccion);
	}
}

export function crearPiloto(efectos: EfectosPiloto, temporizador?: TemporizadorPiloto): Piloto {
	const estado = nuevoEstado();
	const relojConteo: RelojPiloto = crearRelojPiloto(
		{
			alSegundo: (r) => {
				estado.restantes = r;
				anunciarCuenta(estado, efectos, r);
				publicar(estado, efectos);
			},
			alUltimosTres: () => {
				efectos.sonar('cuenta-largada');
				efectos.vibrar('corto');
			},
			alTerminar: () => terminarConteo(estado, efectos, relojConteo, relojAccion),
		},
		temporizador,
	);
	const relojAccion: RelojPiloto = crearRelojPiloto(
		{
			alSegundo: (r) => {
				if (estado.accion === 'sostener') {
					estado.restantes = r;
					anunciarCuenta(estado, efectos, r);
				}
				publicar(estado, efectos);
			},
			alRepeticion: (n) => {
				estado.repeticion = n;
				efectos.sonar('repeticion');
				efectos.anunciar(String(n));
				publicar(estado, efectos);
			},
			alTerminar: () => terminarAccion(estado, efectos),
		},
		temporizador,
	);

	return {
		entrar: (entrada, anuncio) => entrar(estado, efectos, relojConteo, relojAccion, entrada, anuncio),
		pausar: (conAnuncio = true) => pausar(estado, efectos, relojConteo, relojAccion, conAnuncio),
		reanudar: () => reanudar(estado, efectos, relojConteo),
		detener: () => detener(estado, efectos, relojConteo, relojAccion),
		enMarcha: () => estado.accion !== null,
		cantidadAlFinalizar: () => cantidadAlFinalizar(estado),
		omitirPreparacion: () => omitirPreparacion(estado, efectos, relojConteo, relojAccion),
	};
}
