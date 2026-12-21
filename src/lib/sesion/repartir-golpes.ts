import type { ClaveCatalogo } from '$lib/sonido/catalogo';
import type { Mesa } from '$lib/sonido/mesa';
import type { Golpe } from '$lib/sonido/partitura';

const VENTANA_GOLPES_MS = 1000;
const PASO_REPARTO_MS = 100;
const RETARDO_GOLPE_MS = 150;

export type OpcionesReparto = {
	mesa: Mesa;
	ahora: () => number;
	habilitado: (evento: ClaveCatalogo) => boolean;
	antesDeBombo: (grado: number | null, ahora: number) => number | undefined;
};

export type RepartidorGolpes = {
	empezar: (ceroMs: number, golpes: readonly Golpe[]) => void;
	detener: () => void;
	cancelar: (margenMs?: number) => void;
	hayPendientes: () => boolean;
};

type EstadoReparto = {
	mesa: Mesa;
	ahora: () => number;
	habilitado: (evento: ClaveCatalogo) => boolean;
	antesDeBombo: (grado: number | null, ahora: number) => number | undefined;
	ceroMs: number;
	golpes: readonly Golpe[];
	indice: number;
	intervalo: ReturnType<typeof setInterval> | null;
};

function detener(estado: EstadoReparto): void {
	if (estado.intervalo !== null) {
		clearInterval(estado.intervalo);
		estado.intervalo = null;
	}
}

function pedirGolpe(estado: EstadoReparto, golpe: Golpe, momento: number, instante: number): void {
	const enMs = Math.max(0, momento - instante);
	if (golpe.tipo === 'empezar') {
		if (estado.habilitado('largada')) estado.mesa.golpe('empezar', enMs);
		return;
	}
	if (!estado.habilitado('repeticion')) return;
	if (golpe.tipo === 'bombo') {
		estado.mesa.golpe('bombo', enMs, estado.antesDeBombo(golpe.grado, instante));
		return;
	}
	estado.mesa.golpe(golpe.tipo, enMs);
}

function repartir(estado: EstadoReparto): void {
	const instante = estado.ahora();
	const limite = instante + VENTANA_GOLPES_MS;
	while (estado.indice < estado.golpes.length) {
		const golpe = estado.golpes[estado.indice];
		const momento = estado.ceroMs + golpe.ms;
		if (momento > limite) break;
		estado.indice += 1;
		if (instante - momento > RETARDO_GOLPE_MS) continue;
		pedirGolpe(estado, golpe, momento, instante);
	}
	if (estado.indice >= estado.golpes.length) detener(estado);
}

function empezar(estado: EstadoReparto, ceroMs: number, golpes: readonly Golpe[]): void {
	estado.ceroMs = ceroMs;
	estado.golpes = golpes;
	estado.indice = 0;
	repartir(estado);
	if (estado.indice < estado.golpes.length) {
		estado.intervalo = setInterval(() => repartir(estado), PASO_REPARTO_MS);
	}
}

function cancelar(estado: EstadoReparto, margenMs = 0): void {
	detener(estado);
	estado.mesa.cancelarGolpes(margenMs);
}

export function crearRepartidorGolpes(opciones: OpcionesReparto): RepartidorGolpes {
	const estado: EstadoReparto = {
		mesa: opciones.mesa,
		ahora: opciones.ahora,
		habilitado: opciones.habilitado,
		antesDeBombo: opciones.antesDeBombo,
		ceroMs: 0,
		golpes: [],
		indice: 0,
		intervalo: null
	};
	return {
		empezar: (ceroMs, golpes) => empezar(estado, ceroMs, golpes),
		detener: () => detener(estado),
		cancelar: (margenMs) => cancelar(estado, margenMs),
		hayPendientes: () => estado.indice < estado.golpes.length
	};
}
