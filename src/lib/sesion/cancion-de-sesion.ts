import {
	CANCIONES, elegirCancion, semitonosDe, velocidadPara, type Cancion, type Compas
} from '$lib/sonido/canciones';
import {
	mesa as mesaGlobal, type Mesa, type OpcionesCancion
} from '$lib/sonido/mesa';
import { musicaActivada } from '$lib/sonido/musica';

const DESFASE_MAXIMO_S = 0.06;
const FUNDIDO_MUSICA_MS = 200;
const FUNDIDO_FINAL_MS = 2500;

export type Momento = 'quieto' | 'serie' | 'pausa' | 'libre' | 'fin';
type MomentoCarga = 'preparar' | 'ya' | 'siguiente';
type Pedido = { cancion: Cancion; cargada: boolean; cuando: MomentoCarga };

export type OpcionesCancionDeSesion = {
	mesa?: Mesa;
	canciones?: readonly Cancion[];
	azar?: () => number;
	ahora?: () => number;
	momento: () => Momento;
};

export type CancionDeSesion = {
	entrar: () => void;
	salir: () => void;
	preparar: (compas: Compas) => void;
	empezar: (compas: Compas, nueva: boolean, ceroMs: number) => void;
	antesDeBombo: (grado: number | null, ahora: number) => number | undefined;
	terminar: () => void;
	libre: () => void;
	cambiarMusica: (encendida: boolean) => void;
	semitonos: (grado: number) => number;
	pulsoMs: () => number;
};

type EstadoCancion = {
	mesa: Mesa; canciones: readonly Cancion[]; azar: () => number; ahora: () => number;
	momento: () => Momento;
	musicaEncendida: boolean; encendido: Promise<void> | null;
	entrado: boolean; compasPendiente: Compas | null;
	pedido: Pedido | null; fallidas: string[];
	actual: Cancion | null; sonadas: string[]; compas: Compas | null; ceroMs: number;
	velocidad: number; inicioCancionMs: number; desdeCancion: number;
};

function nuevoEstado(opciones: OpcionesCancionDeSesion): EstadoCancion {
	return {
		mesa: opciones.mesa ?? mesaGlobal, canciones: opciones.canciones ?? CANCIONES,
		azar: opciones.azar ?? Math.random, ahora: opciones.ahora ?? (() => performance.now()),
		momento: opciones.momento,
		musicaEncendida: false, encendido: null,
		entrado: false, compasPendiente: null,
		pedido: null, fallidas: [],
		actual: null, sonadas: [], compas: null, ceroMs: 0,
		velocidad: 1, inicioCancionMs: 0, desdeCancion: 0
	};
}

function duracionDe(cancion: Cancion): number {
	return (cancion.compases * 240) / cancion.tempo;
}

function compasDe(estado: EstadoCancion): Compas {
	return estado.compas ?? { tipo: 'libre' };
}

function barraRealMs(cancion: Cancion, compas: Compas): number {
	return 240000 / (cancion.tempo * velocidadPara(cancion, compas));
}

function sirvePara(cancion: Cancion, compas: Compas): boolean {
	return elegirCancion(compas, [cancion], [], () => 0) !== null;
}

function registrarSonada(estado: EstadoCancion, cancion: Cancion): void {
	estado.sonadas.push(cancion.archivo);
	estado.pedido = null;
}

function poner(
	estado: EstadoCancion, cancion: Cancion, compas: Compas, desde: number, momento: number,
): boolean {
	const velocidad = velocidadPara(cancion, compas);
	const duracion = duracionDe(cancion);
	const inicio = ((desde % duracion) + duracion) % duracion;
	const opciones: OpcionesCancion = {
		archivo: cancion.archivo,
		velocidad,
		duracion,
		desde: inicio,
		enMs: Math.max(0, momento - estado.ahora())
	};
	if (!estado.mesa.ponerCancion(opciones)) return false;
	estado.actual = cancion;
	estado.velocidad = velocidad;
	estado.inicioCancionMs = momento;
	estado.desdeCancion = inicio;
	return true;
}

function ponerEnCompasSiguiente(
	estado: EstadoCancion, cancion: Cancion, compas: Compas,
): void {
	const barra = barraRealMs(cancion, compas);
	const numero = Math.floor((estado.ahora() - estado.ceroMs) / barra) + 1;
	const desde = (cancion.fase_ms ?? 0) / 1000;
	if (!poner(estado, cancion, compas, desde, estado.ceroMs + numero * barra)) return;
	registrarSonada(estado, cancion);
}

function sonarYa(estado: EstadoCancion, cancion: Cancion, compas: Compas): void {
	const desde = (cancion.fase_ms ?? 0) / 1000;
	if (!poner(estado, cancion, compas, desde, estado.ahora())) return;
	registrarSonada(estado, cancion);
}

function usarCargada(estado: EstadoCancion, pedido: Pedido, compas: Compas): void {
	const enPreparacion = pedido.cuando === 'preparar' &&
		estado.actual === null && estado.momento() === 'quieto';
	if (pedido.cuando === 'ya' || enPreparacion) {
		sonarYa(estado, pedido.cancion, compas);
	} else if (estado.momento() === 'serie') {
		ponerEnCompasSiguiente(estado, pedido.cancion, compas);
	}
}

function usarPreparada(estado: EstadoCancion, compas: Compas, cuando: MomentoCarga): boolean {
	const pedido = estado.pedido;
	if (pedido === null || !sirvePara(pedido.cancion, compas)) return false;
	pedido.cuando = cuando;
	if (pedido.cargada) usarCargada(estado, pedido, compas);
	return true;
}

function cargarPara(
	estado: EstadoCancion, compas: Compas, cuando: MomentoCarga, reutilizar = false,
): void {
	if (reutilizar && usarPreparada(estado, compas, cuando)) return;
	const elegida = elegirCancion(
		compas,
		estado.canciones.filter((c) => !estado.fallidas.includes(c.archivo)),
		estado.sonadas,
		estado.azar
	);
	if (elegida === null) {
		estado.pedido = null;
		return;
	}
	const pedido: Pedido = { cancion: elegida, cargada: false, cuando };
	estado.pedido = pedido;
	void Promise.resolve(estado.encendido)
		.then(() => {
			if (estado.pedido !== pedido || !estado.musicaEncendida) return false;
			return Promise.resolve(estado.mesa.cargarCancion(elegida.archivo));
		})
		.then((ok) => {
			if (estado.pedido !== pedido || !estado.musicaEncendida) return;
			if (!ok) {
				if (!estado.fallidas.includes(elegida.archivo)) estado.fallidas.push(elegida.archivo);
				cargarPara(estado, compas, pedido.cuando);
				return;
			}
			pedido.cargada = true;
			usarCargada(estado, pedido, compas);
		});
}

function reacomodar(estado: EstadoCancion, ahora: number): void {
	const cancion = estado.actual;
	if (!estado.musicaEncendida || cancion === null || ahora < estado.inicioCancionMs) return;
	const real = estado.mesa.segundoDeCancion();
	if (real === null) return;
	const duracion = duracionDe(cancion);
	const transcurrido = ((ahora - estado.inicioCancionMs) / 1000) * estado.velocidad;
	const esperado = (((estado.desdeCancion + transcurrido) % duracion) + duracion) % duracion;
	const diferencia = Math.abs(real - esperado);
	if (Math.min(diferencia, duracion - diferencia) <= DESFASE_MAXIMO_S) return;
	poner(estado, cancion, compasDe(estado), esperado, ahora);
}

function sonarPreparadaAlEmpezar(estado: EstadoCancion, compas: Compas): void {
	const pedido = estado.pedido;
	if (pedido === null) return;
	if (!poner(estado, pedido.cancion, compas, 0, estado.ceroMs)) return;
	registrarSonada(estado, pedido.cancion);
}

function empezarConNueva(estado: EstadoCancion, compas: Compas): void {
	if (estado.pedido !== null && estado.pedido.cargada) {
		sonarPreparadaAlEmpezar(estado, compas);
		return;
	}
	const anterior = estado.actual;
	if (anterior !== null && sirvePara(anterior, compas)) empezarConAnterior(estado, compas);
	else if (anterior !== null) {
		estado.mesa.quitarCancion(FUNDIDO_MUSICA_MS);
		estado.actual = null;
	}
}

function empezarConAnterior(estado: EstadoCancion, compas: Compas): void {
	const anterior = estado.actual;
	if (anterior === null) {
		if (estado.pedido !== null && estado.pedido.cargada) sonarPreparadaAlEmpezar(estado, compas);
		return;
	}
	const compasArchivo = 240 / anterior.tempo;
	const posicion = estado.mesa.segundoDeCancion() ?? estado.desdeCancion;
	const desde = Math.ceil(posicion / compasArchivo - 1e-9) * compasArchivo;
	poner(estado, anterior, compas, desde, estado.ceroMs);
}

function entrar(estado: EstadoCancion): void {
	estado.encendido = Promise.resolve(estado.mesa.encender());
	estado.musicaEncendida = musicaActivada();
	estado.fallidas = [];
	estado.pedido = null;
	estado.entrado = true;
	const pendiente = estado.compasPendiente;
	estado.compasPendiente = null;
	if (estado.musicaEncendida && pendiente !== null) preparar(estado, pendiente);
}

function salir(estado: EstadoCancion): void {
	estado.encendido = null;
	estado.entrado = false;
	estado.compasPendiente = null;
	estado.pedido = null;
	estado.actual = null;
	estado.compas = null;
	estado.musicaEncendida = false;
}

function preparar(estado: EstadoCancion, compas: Compas): void {
	if (!estado.entrado) {
		estado.compasPendiente = compas;
		return;
	}
	if (!estado.musicaEncendida) return;
	if (estado.pedido !== null && sirvePara(estado.pedido.cancion, compas)) return;
	cargarPara(estado, compas, 'preparar');
}

function empezar(estado: EstadoCancion, compas: Compas, nueva: boolean, ceroMs: number): void {
	estado.compas = compas;
	estado.ceroMs = ceroMs;
	if (!estado.musicaEncendida) return;
	if (nueva) empezarConNueva(estado, compas);
	else empezarConAnterior(estado, compas);
}

function antesDeBombo(
	estado: EstadoCancion, grado: number | null, ahora: number,
): number | undefined {
	reacomodar(estado, ahora);
	return grado === null
		? undefined
		: semitonosDe(estado.actual, grado, estado.velocidad);
}

function terminar(estado: EstadoCancion): void {
	estado.pedido = null;
	if (estado.actual === null) return;
	estado.mesa.quitarCancion(FUNDIDO_FINAL_MS);
	estado.actual = null;
}

function libre(estado: EstadoCancion): void {
	estado.compas = { tipo: 'libre' };
	if (!estado.musicaEncendida) return;
	if (estado.actual !== null && estado.pedido === null) return;
	cargarPara(estado, { tipo: 'libre' }, 'ya', true);
}

function cambiarMusica(estado: EstadoCancion, encendida: boolean): void {
	if (estado.momento() === 'fin') {
		if (encendida) estado.musicaEncendida = true;
		return;
	}
	if (!encendida) {
		estado.musicaEncendida = false;
		estado.pedido = null;
		estado.mesa.quitarCancion(FUNDIDO_MUSICA_MS);
		estado.actual = null;
		return;
	}
	estado.musicaEncendida = true;
	const compas = compasDe(estado);
	if (estado.momento() === 'serie') {
		cargarPara(estado, compas, 'siguiente');
	} else {
		cargarPara(estado, compas, 'ya', true);
	}
}

function semitonos(estado: EstadoCancion, grado: number): number {
	return semitonosDe(estado.actual, grado, estado.velocidad);
}

function pulsoMs(estado: EstadoCancion): number {
	return estado.actual === null ? 500 : 60000 / (estado.actual.tempo * estado.velocidad);
}

export function crearCancionDeSesion(opciones: OpcionesCancionDeSesion): CancionDeSesion {
	const estado = nuevoEstado(opciones);
	return {
		entrar: () => entrar(estado),
		salir: () => salir(estado),
		preparar: (compas) => preparar(estado, compas),
		empezar: (compas, nueva, ceroMs) => empezar(estado, compas, nueva, ceroMs),
		antesDeBombo: (grado, ahora) => antesDeBombo(estado, grado, ahora),
		terminar: () => terminar(estado),
		libre: () => libre(estado),
		cambiarMusica: (encendida) => cambiarMusica(estado, encendida),
		semitonos: (grado) => semitonos(estado, grado),
		pulsoMs: () => pulsoMs(estado)
	};
}
