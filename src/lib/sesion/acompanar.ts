import { sonidoEncendido, type ClaveCatalogo } from '$lib/sonido/catalogo';
import type { Cancion, Compas } from '$lib/sonido/canciones';
import { mesa as mesaGlobal, type Mesa } from '$lib/sonido/mesa';
import type { Golpe } from '$lib/sonido/partitura';
import { sonidosActivados } from '$lib/sonido/reproducir';
import { crearCancionDeSesion, type CancionDeSesion, type Momento } from './cancion-de-sesion';
import { crearRepartidorGolpes, type RepartidorGolpes } from './repartir-golpes';

const MARGEN_ARRANQUE_MS = 30;
const DEMORA_BARRIDO_MS = 3004;
const DESFASE_NOTAS_MS = 250;
const MARGEN_CIERRE_MS = 150;

export type OpcionesAcompanante = {
	mesa?: Mesa;
	canciones?: readonly Cancion[];
	azar?: () => number;
	ahora?: () => number;
};

export type Acompanante = {
	entrar: () => void;
	salir: () => void;
	preparar: (compas: Compas) => void;
	anticipar: (ms: number) => void;
	empezar: (golpes: readonly Golpe[], compas: Compas, nueva: boolean) => void;
	bajar: () => void;
	subir: () => void;
	cerrar: (ultima: boolean, esperaPulsos: number) => void;
	terminar: () => void;
	libre: () => void;
	cambiarMusica: (encendida: boolean) => void;
	atenuar: (atenuada: boolean) => void;
	compasVisible: () => { ceroMs: number; golpes: readonly Golpe[] } | null;
};

type EstadoAcompanante = {
	mesa: Mesa;
	ahora: () => number;
	momento: Momento;
	ceroMs: number;
	golpes: readonly Golpe[];
};

function habilitado(evento: ClaveCatalogo): boolean {
	return sonidosActivados() && sonidoEncendido(evento);
}

function entrar(estado: EstadoAcompanante, cancion: CancionDeSesion): void {
	estado.momento = 'quieto';
	cancion.entrar();
}

function anticipar(estado: EstadoAcompanante, ms: number): void {
	if (habilitado('largada')) estado.mesa.golpe('barrido', ms - DEMORA_BARRIDO_MS);
}

function salir(
	estado: EstadoAcompanante, cancion: CancionDeSesion, repartidor: RepartidorGolpes,
): void {
	repartidor.cancelar();
	estado.mesa.apagar();
	cancion.salir();
	estado.momento = 'quieto';
}

function empezar(
	estado: EstadoAcompanante, cancion: CancionDeSesion, repartidor: RepartidorGolpes,
	golpes: readonly Golpe[], compas: Compas, nueva: boolean,
): void {
	repartidor.cancelar();
	estado.momento = 'serie';
	estado.ceroMs = estado.ahora() + MARGEN_ARRANQUE_MS;
	estado.golpes = golpes;
	cancion.empezar(compas, nueva, estado.ceroMs);
	repartidor.empezar(estado.ceroMs, golpes);
}

function bajar(
	estado: EstadoAcompanante, cancion: CancionDeSesion, repartidor: RepartidorGolpes,
): void {
	repartidor.cancelar();
	if (estado.momento === 'serie') estado.momento = 'pausa';
	cancion.bajar();
}

function sonarNotasFinales(
	estado: EstadoAcompanante, cancion: CancionDeSesion, enMs: number,
): void {
	const grados = [0, 3, 4];
	for (let i = 0; i < grados.length; i += 1) {
		estado.mesa.golpe('nota', enMs + (i + 1) * DESFASE_NOTAS_MS, cancion.semitonos(grados[i]));
	}
}

function terminar(estado: EstadoAcompanante, cancion: CancionDeSesion): void {
	cancion.terminar();
	estado.momento = 'fin';
}

function cerrar(
	estado: EstadoAcompanante, cancion: CancionDeSesion, repartidor: RepartidorGolpes,
	ultima: boolean, esperaPulsos: number,
): void {
	repartidor.cancelar(MARGEN_CIERRE_MS);
	estado.momento = ultima ? 'fin' : 'quieto';
	const enMs = esperaPulsos * cancion.pulsoMs();
	if (habilitado('serie-completada')) {
		estado.mesa.golpe('terminar', enMs);
		if (!ultima) sonarNotasFinales(estado, cancion, enMs);
	}
	if (ultima) terminar(estado, cancion);
	else cancion.cerrar();
}

function libre(
	estado: EstadoAcompanante, cancion: CancionDeSesion, repartidor: RepartidorGolpes,
): void {
	repartidor.cancelar();
	estado.momento = 'libre';
	cancion.libre();
}

export function crearAcompanante(opciones: OpcionesAcompanante = {}): Acompanante {
	const mesa = opciones.mesa ?? mesaGlobal;
	const ahora = opciones.ahora ?? (() => performance.now());
	const estado: EstadoAcompanante = { mesa, ahora, momento: 'quieto', ceroMs: 0, golpes: [] };
	const cancion = crearCancionDeSesion({
		mesa,
		canciones: opciones.canciones,
		azar: opciones.azar,
		ahora,
		momento: () => estado.momento
	});
	const repartidor = crearRepartidorGolpes({
		mesa,
		ahora,
		habilitado,
		antesDeBombo: (grado, instante) => cancion.antesDeBombo(grado, instante)
	});
	return {
		entrar: () => entrar(estado, cancion),
		salir: () => salir(estado, cancion, repartidor),
		preparar: (compas) => cancion.preparar(compas),
		anticipar: (ms) => anticipar(estado, ms),
		empezar: (golpes, compas, nueva) => empezar(estado, cancion, repartidor, golpes, compas, nueva),
		bajar: () => bajar(estado, cancion, repartidor),
		subir: () => cancion.subir(),
		cerrar: (ultima, esperaPulsos) => cerrar(estado, cancion, repartidor, ultima, esperaPulsos),
		terminar: () => {
			if (estado.momento === 'fin') return;
			repartidor.cancelar(MARGEN_CIERRE_MS);
			terminar(estado, cancion);
		},
		libre: () => libre(estado, cancion, repartidor),
		cambiarMusica: (encendida) => cancion.cambiarMusica(encendida),
		atenuar: (atenuada) => mesa.atenuarCancion(atenuada),
		compasVisible: () => estado.momento === 'serie'
			? { ceroMs: estado.ceroMs, golpes: estado.golpes }
			: null
	};
}

export const acompanante: Acompanante = crearAcompanante();
