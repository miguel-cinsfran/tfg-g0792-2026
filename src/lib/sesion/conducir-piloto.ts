// Conduce la sesión con dos relojes: uno para las cuentas y otro para la
// acción, para que el arranque no pierda lo que faltaba. Sin Svelte ni Dexie.

import { M } from '$lib/mensajes/ui';
import type { Compas } from '$lib/sonido/canciones';
import { partituraDeRitmo, partituraDeTiempo, type Golpe } from '$lib/sonido/partitura';
import { anuncioDeCuenta, fraseQueCabe, segundoDeMitad } from './cuenta-hablada';
import {
	cantidadDelLado, comenzarCambio, decisionDeSegundoLado, esCuenta,
	publicarEstado, trasTerminarConteo, trasTerminarLado, type Lado,
} from './cambio-de-lado';
import { cantidadAlFinalizar, nuevoEstado, vaciar, type EstadoConductor } from './estado-piloto';
import { decidirPiloto, type AccionPiloto, type EntradaPiloto } from './piloto';
import { crearRelojPiloto, type RelojPiloto, type TemporizadorPiloto } from './reloj-piloto';

// El aviso de la preparación espera para que el lector termine de leer el
// título de la fase anterior. Lo que llega en la espera lo reemplaza.
const DEMORA_ANUNCIO_MS = 1500;
// El lector puede tardar en empezar a decir la frase; reservar este margen
// evita que el primer número de la cuenta se la corte.
const MARGEN_ARRANQUE_LECTOR_MS = 800;
const SEGUNDOS_ARRANQUE = 5;

export type EstadoPiloto =
	| { accion: 'preparar' | 'arranque' | 'cambio' | 'sostener'; restantes: number; duracion: number; enPausa: boolean; ciclo: number; lado?: Lado }
	| { accion: 'ritmo'; repeticion: number; total: number; enPausa: boolean; ciclo: number; lado?: Lado };

export type EfectosPiloto = {
	musica: {
		anticipar: (ms: number) => void;
		empezar: (golpes: readonly Golpe[], compas: Compas, nueva: boolean) => void;
		pausar: () => void;
		libre: () => void;
	};
	sonar: (
		evento: 'inicio-preparacion' | 'cuenta-largada' | 'mitad-tiempo',
	) => void;
	vibrar: (tipo: 'corto' | 'largo') => void;
	anunciar: (texto: string) => void;
	avisar: (texto: string) => void;
	anunciarPausa: () => void;
	alEstado: (estado: EstadoPiloto | null) => void;
	alSostenerTerminado: (segundos: number) => void;
	alRitmoTerminado: () => void;
	// Solo cuando la cuenta pasa a la acción por su cuenta: omitirla a mano
	// no cuenta como cambio automático.
	alTerminarConteo?: () => void;
};

export type Piloto = {
	entrar: (entrada: EntradaPiloto, anuncio: string[] | null) => void;
	pausar: (conAnuncio?: boolean) => void;
	reanudar: () => void;
	detener: () => void;
	enMarcha: () => boolean;
	cantidadAlFinalizar: () => number | null;
	omitirPreparacion: () => void;
};

const publicar = publicarEstado;

function limpiarAviso(estado: EstadoConductor): void {
	if (estado.avisoPendiente !== null) {
		clearTimeout(estado.avisoPendiente);
		estado.avisoPendiente = null;
	}
}

// Un solo camino para empezar: música, golpes, vibración, palabra y reloj.
function comenzarAccion(
	efectos: EfectosPiloto,
	palabra: string,
	golpes: readonly Golpe[],
	compas: Compas,
	nueva: boolean,
	iniciarReloj: () => void,
): void {
	efectos.musica.empezar(golpes, compas, nueva);
	efectos.vibrar('largo');
	efectos.anunciar(palabra);
	iniciarReloj();
}

// El arranque dice el 5 y deja el reloj de la acción quieto.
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
	anuncio: string[] | null,
): void {
	relojConteo.detener();
	relojAccion.detener();
	limpiarAviso(estado);
	vaciar(estado);
	const decision = decidirPiloto(entrada);
	if (decision.tipo === 'nada') {
		if (entrada.modo === 'manual' && !entrada.esPorTiempo) efectos.musica.libre();
		efectos.alEstado(null);
		return;
	}
	estado.ciclo += 1;
	estado.ultimaEntrada = entrada;
	estado.lados = entrada.lados;
	estado.lado = entrada.lados === 'por-serie' ? 'primero' : null;
	iniciarDecision(estado, efectos, relojConteo, relojAccion, decision, anuncio);
}

// La preparación elige el aviso que cabe antes del primer número.
function iniciarDecision(
	estado: EstadoConductor,
	efectos: EfectosPiloto,
	relojConteo: RelojPiloto,
	relojAccion: RelojPiloto,
	decision: AccionPiloto,
	anuncio: string[] | null,
): void {
	if (decision.tipo === 'preparar') {
		estado.accion = 'preparar';
		estado.restantes = decision.segundos;
		estado.duracion = decision.segundos;
		efectos.sonar('inicio-preparacion');
		if (anuncio !== null && anuncio.length > 0) {
			const desde = decision.segundos === 10 ? 3 : 5;
			const disponible = (decision.segundos - desde) * 1000 - DEMORA_ANUNCIO_MS - MARGEN_ARRANQUE_LECTOR_MS;
			const texto = fraseQueCabe(anuncio, disponible);
			estado.avisoPendiente = setTimeout(() => {
				estado.avisoPendiente = null;
				efectos.avisar(texto);
			}, DEMORA_ANUNCIO_MS);
		}
		relojConteo.iniciar({ tipo: 'preparar', segundos: decision.segundos });
	} else if (decision.tipo === 'arranque') {
		comenzarArranque(estado, efectos, relojConteo);
	} else if (decision.tipo === 'sostener' || decision.tipo === 'ritmo') {
		iniciarAccion(estado, efectos, relojAccion, decision);
	}
	publicar(estado, efectos);
}

// La acción con partitura comparte el orden: estado, música, palabra y reloj.
function iniciarAccion(
	estado: EstadoConductor,
	efectos: EfectosPiloto,
	relojAccion: RelojPiloto,
	decision: Extract<AccionPiloto, { tipo: 'sostener' | 'ritmo' }>,
	nueva = true,
): void {
	if (decision.tipo === 'sostener') {
		estado.accion = 'sostener';
		estado.restantes = decision.segundos;
		estado.duracion = decision.segundos;
		comenzarAccion(
			efectos, M.sesion.empieza, partituraDeTiempo(decision.segundos),
			{ tipo: 'tiempo' }, nueva,
			() => relojAccion.iniciar({ tipo: 'sostener', segundos: decision.segundos }),
		);
		return;
	}
	estado.accion = 'ritmo';
	estado.total = decision.repeticiones;
	estado.repeticion = 1;
	estado.ultimoNumero = 0;
	estado.segPorRep = decision.segundosPorRepeticion;
	comenzarAccion(
		efectos, M.sesion.empieza,
		partituraDeRitmo(decision.repeticiones, decision.segundosPorRepeticion),
		{ tipo: 'ritmo', segPorRep: decision.segundosPorRepeticion }, nueva,
		() => relojAccion.iniciar({
			tipo: 'ritmo',
			repeticiones: decision.repeticiones,
			segundosPorRepeticion: decision.segundosPorRepeticion,
		}),
	);
}

// La preparación, el arranque y el ejercicio por tiempo dicen su cuenta.
// El ritmo no: su número sale en alRepeticion. La mitad suena una vez.
function anunciarCuenta(estado: EstadoConductor, efectos: EfectosPiloto, restantes: number): void {
	if (esCuenta(estado.accion)) {
		const texto = estado.accion === 'cambio'
			? (restantes >= 1 && restantes <= 3 ? String(restantes) : null)
			: anuncioDeCuenta(estado.duracion, restantes, { soloFinal: true });
		if (texto !== null) efectos.anunciar(texto);
		if (restantes === 4) efectos.musica.anticipar(4000);
	} else if (estado.accion === 'sostener') {
		const texto = anuncioDeCuenta(estado.duracion, restantes, { soloFinal: false }) ?? (restantes === estado.duracion - 1 ? '1' : null);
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
	if (estado.accionGuardada !== null) {
		const accion = estado.accionGuardada;
		const hechas = estado.cantidadGuardada ?? 0;
		const palabra = accion === 'ritmo'
			? fraseQueCabe([M.sesion.repeticion(estado.repeticion), M.sesion.empieza], estado.segPorRep * 1000)
			: M.sesion.empieza;
		estado.accionGuardada = null;
		estado.cantidadGuardada = null;
		estado.accion = accion;
		estado.duracion = estado.duracionGuardada;
		estado.restantes = estado.restantesGuardados;
		estado.enPausa = false;
		const golpes = accion === 'ritmo'
			? partituraDeRitmo(estado.total, estado.segPorRep, estado.ultimoNumero)
			: partituraDeTiempo(estado.duracion, hechas);
		const compas: Compas = accion === 'ritmo'
			? { tipo: 'ritmo', segPorRep: estado.segPorRep }
			: { tipo: 'tiempo' };
		comenzarAccion(efectos, palabra, golpes, compas, false, () => {
			if (accion === 'ritmo') relojAccion.reiniciarRepeticion();
			else relojAccion.reanudar();
		});
		publicar(estado, efectos);
	} else if (estado.ultimaEntrada !== null) {
		if (trasTerminarConteo(estado.accion, estado.lado) === 'segundo' && estado.lados === 'por-serie') {
			const decision = decisionDeSegundoLado(estado.ultimaEntrada);
			if (decision !== null) {
				estado.lado = 'segundo';
				iniciarAccion(estado, efectos, relojAccion, decision, false);
				publicar(estado, efectos);
			}
		} else {
			entrar(estado, efectos, relojConteo, relojAccion, { ...estado.ultimaEntrada, trasPreparar: true }, null);
		}
	}
}

function terminarAccion(
	estado: EstadoConductor,
	efectos: EfectosPiloto,
	relojConteo: RelojPiloto,
): void {
	const hecha = estado.accion;
	const cantidad = cantidadDelLado(hecha, estado.ultimoNumero, estado.duracion, estado.restantes);
	const siguiente = trasTerminarLado(estado.lados, estado.lado);
	vaciar(estado);
	efectos.alEstado(null);
	if (siguiente.tipo === 'cambio') {
		comenzarCambio(estado, efectos, relojConteo, siguiente.segundos, cantidad);
		return;
	}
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
	efectos.musica.pausar();
	if (conAnuncio) efectos.anunciarPausa();
	publicar(estado, efectos);
}

function reanudar(
	estado: EstadoConductor,
	efectos: EfectosPiloto,
	relojConteo: RelojPiloto,
): void {
	if (estado.accion === null || !estado.enPausa) return;
	if (esCuenta(estado.accion)) {
		relojConteo.reanudar();
		estado.enPausa = false;
		publicar(estado, efectos);
		return;
	}
	estado.accionGuardada = estado.accion;
	estado.duracionGuardada = estado.duracion;
	estado.restantesGuardados = estado.restantes;
	estado.cantidadGuardada =
		estado.accion === 'ritmo' ? estado.ultimoNumero : estado.duracion - estado.restantes;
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
	efectos.musica.pausar();
	relojConteo.detener();
	relojAccion.detener();
	vaciar(estado);
	efectos.alEstado(null);
}

function omitirPreparacion(
	estado: EstadoConductor,
	efectos: EfectosPiloto,
	relojConteo: RelojPiloto,
	relojAccion: RelojPiloto,
): void {
	if (estado.accion === null || !esCuenta(estado.accion)) return;
	limpiarAviso(estado);
	relojConteo.detener();
	if (estado.restantes > SEGUNDOS_ARRANQUE) {
		comenzarArranque(estado, efectos, relojConteo);
		publicar(estado, efectos);
	} else {
		terminarConteo(estado, efectos, relojConteo, relojAccion);
	}
}

function alSegundoConteo(estado: EstadoConductor, efectos: EfectosPiloto, r: number): void {
	estado.restantes = r;
	anunciarCuenta(estado, efectos, r);
	publicar(estado, efectos);
}

function alSegundoAccion(estado: EstadoConductor, efectos: EfectosPiloto, r: number): void {
	if (estado.accion === 'sostener') {
		estado.restantes = r;
		anunciarCuenta(estado, efectos, r);
	}
	publicar(estado, efectos);
}

// El número dice la repetición hecha; la frase de la penúltima se acorta
// con el tiempo de un latido para no pisar el número siguiente.
function alRepeticion(estado: EstadoConductor, efectos: EfectosPiloto, n: number): void {
	estado.ultimoNumero = n;
	estado.repeticion = Math.min(n + 1, estado.total);
	// El último número del primer lado cede al aviso de cambio, que llega
	// en el mismo instante y no puede pisar ni ser pisado.
	const cedeAlCambio = estado.lados === 'por-serie' && estado.lado === 'primero' && n === estado.total;
	const frase = cedeAlCambio ? null : n === estado.total - 1
		? fraseQueCabe([M.sesion.repeticionFaltaUna(n), String(n)], estado.segPorRep * 1000)
		: String(n);
	if (frase !== null) efectos.anunciar(frase);
	publicar(estado, efectos);
}

export function crearPiloto(efectos: EfectosPiloto, temporizador?: TemporizadorPiloto): Piloto {
	const estado = nuevoEstado();
	const relojConteo: RelojPiloto = crearRelojPiloto(
		{
			alSegundo: (r) => alSegundoConteo(estado, efectos, r),
			alUltimosTres: () => { efectos.sonar('cuenta-largada'); efectos.vibrar('corto'); },
			alTerminar: () => {
				efectos.alTerminarConteo?.();
				terminarConteo(estado, efectos, relojConteo, relojAccion);
			},
		},
		temporizador,
	);
	const relojAccion: RelojPiloto = crearRelojPiloto(
		{
			alSegundo: (r) => alSegundoAccion(estado, efectos, r),
			alRepeticion: (n) => alRepeticion(estado, efectos, n),
			alTerminar: () => terminarAccion(estado, efectos, relojConteo),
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
