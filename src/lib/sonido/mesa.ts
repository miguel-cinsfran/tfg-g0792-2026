import { base } from '$app/paths';
import { frecuenciaDe, volumenDe, type NivelCancion } from './nivel-cancion';
import { volumenEfectos } from './reproducir';

export type NombreGolpe =
	| 'empezar' | 'bombo' | 'caja' | 'caja-suave' | 'terminar' | 'barrido' | 'nota';

export interface OpcionesCancion {
	archivo: string;
	velocidad: number;
	duracion: number;
	desde: number;
	enMs: number;
	nivel: NivelCancion;
}

export interface Mesa {
	encender(): Promise<void>;
	apagar(): void;
	dormir(): void;
	despertar(): void;
	golpe(nombre: NombreGolpe, enMs: number, semitonos?: number): void;
	cancelarGolpes(margenMs?: number): void;
	cargarCancion(archivo: string): Promise<boolean>;
	ponerCancion(opciones: OpcionesCancion): boolean;
	segundoDeCancion(): number | null;
	nivelCancion(nivel: NivelCancion): void;
	atenuarCancion(atenuada: boolean): void;
	quitarCancion(fundidoMs: number): void;
}

const ARCHIVO_GOLPE: Record<NombreGolpe, string> = {
	empezar: 'empezar.mp3', barrido: 'barrido.mp3', bombo: 'bombo.ogg', caja: 'caja.ogg',
	'caja-suave': 'caja.ogg', terminar: 'terminar.ogg', nota: 'notas.ogg'
};

const ARCHIVOS_GOLPE = [...new Set(Object.values(ARCHIVO_GOLPE))];

const PRIMER_SEMITONO = -4;
const ULTIMO_SEMITONO = 19;
const SEGUNDOS_NOTA = 1.25;
const VOLUMEN_CAJA_SUAVE = 0.63;
const FUNDIDO_SALIDA = 0.03;
const FUNDIDO_ENTRADA = 0.005;
const FUNDIDO_NIVEL = 0.35;
const FUNDIDO_BARRIDO = 0.08;

type GolpeActivo = {
	fuente: AudioBufferSourceNode; ganancia: GainNode; nombre: NombreGolpe; cuando: number;
};

type Tramo = { filtro: BiquadFilterNode; ganancia: GainNode };

type CancionActiva = {
	fuente: AudioBufferSourceNode; ganancia: GainNode; archivo: string; cuando: number;
	desde: number; velocidad: number; duracion: number;
};

type EstadoMesa = {
	contexto: AudioContext | null; compresor: DynamicsCompressorNode | null; tramo: Tramo | null;
	encendida: boolean; intento: number; golpesCargados: boolean; nivel: NivelCancion;
	golpes: Map<string, AudioBuffer>; canciones: Map<string, AudioBuffer>;
	enVuelo: Map<string, Promise<boolean>>; activos: GolpeActivo[];
	cancion: CancionActiva | null; crearContexto: () => AudioContext; atenuada: boolean;
};

function nuevoEstado(crearContexto: () => AudioContext): EstadoMesa {
	return {
		contexto: null, compresor: null, tramo: null,
		encendida: false, intento: 0, golpesCargados: false,
		golpes: new Map(), canciones: new Map(), enVuelo: new Map(),
		activos: [], cancion: null, crearContexto, nivel: 'plena', atenuada: false
	};
}

function enRango(semitono: number): number {
	let resultado = semitono;
	while (resultado < PRIMER_SEMITONO) resultado += 12;
	while (resultado > ULTIMO_SEMITONO) resultado -= 12;
	return resultado;
}

// Corta lo que venía y fija el valor alcanzado antes de librar la rampa nueva.
function relevarParametro(
	parametro: AudioParam, valor: number, cuando: number, duracion: number, exponencial = false
): void {
	parametro.cancelScheduledValues(cuando);
	parametro.setValueAtTime(parametro.value, cuando);
	if (exponencial) {
		parametro.exponentialRampToValueAtTime(valor, cuando + duracion);
	} else {
		parametro.linearRampToValueAtTime(valor, cuando + duracion);
	}
}

async function cargarGolpes(estado: EstadoMesa): Promise<void> {
	const actual = estado.contexto;
	if (actual === null) return;
	await Promise.all(
		ARCHIVOS_GOLPE.map(async (archivo) => {
			try {
				const respuesta = await fetch(`${base}/sonidos/golpes/${archivo}`);
				if (!respuesta.ok) return;
				const datos = await respuesta.arrayBuffer();
				estado.golpes.set(archivo, await actual.decodeAudioData(datos));
			} catch {
				// un golpe que no carga queda en silencio
			}
		})
	);
}

function recortarCanciones(estado: EstadoMesa): void {
	while (estado.canciones.size > 2) {
		const descartable = [...estado.canciones.keys()].find(
			(archivo) => archivo !== estado.cancion?.archivo
		);
		if (descartable === undefined) return;
		estado.canciones.delete(descartable);
	}
}

function sonarGolpe(
	estado: EstadoMesa, buffer: AudioBuffer, nombre: NombreGolpe, cuando: number,
	volumen: number, semitonos?: number
): void {
	const actual = estado.contexto;
	const salida = estado.compresor;
	if (actual === null || salida === null) return;
	try {
		const fuente = actual.createBufferSource();
		fuente.buffer = buffer;
		const ganancia = actual.createGain();
		ganancia.gain.setValueAtTime(volumen, cuando);
		if (semitonos === undefined) {
			fuente.start(cuando);
		} else {
			fuente.start(cuando, (semitonos - PRIMER_SEMITONO) * SEGUNDOS_NOTA, SEGUNDOS_NOTA);
		}
		fuente.connect(ganancia);
		ganancia.connect(salida);
		const activo: GolpeActivo = { fuente, ganancia, nombre, cuando };
		estado.activos.push(activo);
		fuente.onended = () => {
			const indice = estado.activos.indexOf(activo);
			if (indice !== -1) estado.activos.splice(indice, 1);
		};
	} catch {
		// un golpe que no se puede reservar queda en silencio
	}
}

async function encender(estado: EstadoMesa): Promise<void> {
	const intento = ++estado.intento;
	try {
		if (estado.contexto === null) estado.contexto = estado.crearContexto();
		void estado.contexto.resume().catch(() => {});
		if (estado.compresor === null) {
			estado.compresor = estado.contexto.createDynamicsCompressor();
			estado.compresor.threshold.value = -3;
			estado.compresor.knee.value = 0;
			estado.compresor.ratio.value = 20;
			estado.compresor.attack.value = 0.002;
			estado.compresor.release.value = 0.1;
			estado.compresor.connect(estado.contexto.destination);
		}
		if (estado.tramo === null && estado.compresor !== null) {
			const filtro = estado.contexto.createBiquadFilter();
			filtro.type = 'lowpass';
			filtro.frequency.value = frecuenciaDe('plena');
			const ganancia = estado.contexto.createGain();
			ganancia.gain.value = volumenDe('plena', estado.atenuada);
			filtro.connect(ganancia);
			ganancia.connect(estado.compresor);
			estado.tramo = { filtro, ganancia };
		}
		if (!estado.golpesCargados) {
			estado.golpesCargados = true;
			await cargarGolpes(estado);
		}
		if (intento === estado.intento) estado.encendida = true;
	} catch {
		// sin motor de audio la mesa sigue en silencio
	}
}

function apagar(estado: EstadoMesa): void {
	estado.intento++;
	try {
		quitarCancion(estado, 0);
		cancelarGolpes(estado);
		if (estado.compresor !== null) {
			estado.compresor.disconnect();
			estado.compresor = null;
		}
		estado.tramo = null;
		estado.golpes.clear();
		estado.canciones.clear();
		estado.enVuelo.clear();
		estado.golpesCargados = false;
		estado.atenuada = false;
		estado.encendida = false;
		if (estado.contexto !== null) void estado.contexto.suspend().catch(() => {});
	} catch {
		// contrato: nunca lanza
	}
}

function dormir(estado: EstadoMesa): void {
	if (!estado.encendida || estado.contexto === null) return;
	try {
		void estado.contexto.suspend().catch(() => {});
	} catch {
		// contrato: nunca lanza
	}
}

function despertar(estado: EstadoMesa): void {
	if (!estado.encendida || estado.contexto === null) return;
	try {
		void estado.contexto.resume().catch(() => {});
	} catch {
		// contrato: nunca lanza
	}
}

function golpe(estado: EstadoMesa, nombre: NombreGolpe, enMs: number, semitonos?: number): void {
	if (!estado.encendida || estado.contexto === null) return;
	const cuando = estado.contexto.currentTime + Math.max(0, enMs) / 1000;
	const volumen = volumenEfectos() * (nombre === 'caja-suave' ? VOLUMEN_CAJA_SUAVE : 1);
	if (nombre === 'nota') {
		if (semitonos !== undefined) {
			const notas = estado.golpes.get('notas.ogg');
			if (notas) sonarGolpe(estado, notas, 'nota', cuando, volumen, enRango(semitonos));
		}
		return;
	}
	const buffer = estado.golpes.get(ARCHIVO_GOLPE[nombre]);
	if (buffer) sonarGolpe(estado, buffer, nombre, cuando, volumen);
	if (nombre === 'bombo' && semitonos !== undefined) {
		const notas = estado.golpes.get('notas.ogg');
		if (notas) sonarGolpe(estado, notas, 'nota', cuando, volumen, enRango(semitonos));
	}
}

function cancelarGolpes(estado: EstadoMesa, margenMs = 0): void {
	if (estado.contexto === null) return;
	const ahora = estado.contexto.currentTime;
	for (const activo of estado.activos) {
		try {
			if (activo.cuando > ahora + margenMs / 1000) {
				activo.fuente.stop(ahora);
			} else if (activo.nombre === 'barrido') {
				const fin = ahora + FUNDIDO_BARRIDO;
				relevarParametro(activo.ganancia.gain, 0, ahora, FUNDIDO_BARRIDO);
				activo.fuente.stop(fin);
			}
		} catch {
			// un golpe ya terminado no necesita corte
		}
	}
	estado.activos.length = 0;
}

async function cargarCancion(estado: EstadoMesa, archivo: string): Promise<boolean> {
	if (!estado.encendida || estado.contexto === null) return false;
	if (estado.canciones.has(archivo)) return true;
	const enMarcha = estado.enVuelo.get(archivo);
	if (enMarcha) return enMarcha;
	const actual = estado.contexto;
	const intento = estado.intento;
	const promesa = (async () => {
		try {
			const respuesta = await fetch(`${base}/musica/${archivo}`);
			if (!respuesta.ok) return false;
			const datos = await respuesta.arrayBuffer();
			const buffer = await actual.decodeAudioData(datos);
			if (!estado.encendida || intento !== estado.intento) return false;
			estado.canciones.set(archivo, buffer);
			recortarCanciones(estado);
			return true;
		} catch {
			return false;
		} finally {
			estado.enVuelo.delete(archivo);
		}
	})();
	estado.enVuelo.set(archivo, promesa);
	return promesa;
}

function ponerCancion(estado: EstadoMesa, opciones: OpcionesCancion): boolean {
	const tramo = estado.tramo;
	if (!estado.encendida || estado.contexto === null || tramo === null) return false;
	const buffer = estado.canciones.get(opciones.archivo);
	if (!buffer) return false;
	const { velocidad, duracion, desde, enMs, nivel } = opciones;
	const actual = estado.contexto;
	try {
		const cuando = actual.currentTime + Math.max(0, enMs) / 1000;
		const fuente = actual.createBufferSource();
		fuente.buffer = buffer;
		fuente.loop = true;
		fuente.loopStart = 0;
		fuente.loopEnd = duracion;
		fuente.playbackRate.value = velocidad;
		const ganancia = actual.createGain();
		ganancia.gain.setValueAtTime(desde === 0 ? 1 : 0, cuando);
		if (desde !== 0) {
			ganancia.gain.linearRampToValueAtTime(1, cuando + FUNDIDO_ENTRADA);
		}
		fuente.connect(ganancia);
		ganancia.connect(tramo.filtro);
		tramo.ganancia.gain.cancelScheduledValues(cuando);
		tramo.ganancia.gain.setValueAtTime(volumenDe(nivel, estado.atenuada), cuando);
		tramo.filtro.frequency.cancelScheduledValues(cuando);
		tramo.filtro.frequency.setValueAtTime(frecuenciaDe(nivel), cuando);
		estado.nivel = nivel;
		if (estado.cancion !== null) {
			relevarParametro(estado.cancion.ganancia.gain, 0, cuando, FUNDIDO_SALIDA);
			estado.cancion.fuente.stop(cuando + FUNDIDO_SALIDA);
		}
		estado.cancion = {
			fuente, ganancia, archivo: opciones.archivo, cuando, desde, velocidad, duracion
		};
		fuente.start(cuando, desde);
		return true;
	} catch {
		return false;
	}
}

function segundoDeCancion(estado: EstadoMesa): number | null {
	if (estado.cancion === null || estado.contexto === null) return null;
	const transcurrido = Math.max(0, estado.contexto.currentTime - estado.cancion.cuando);
	const posicion = estado.cancion.desde + transcurrido * estado.cancion.velocidad;
	return ((posicion % estado.cancion.duracion) + estado.cancion.duracion) % estado.cancion.duracion;
}

function nivelCancion(estado: EstadoMesa, nivel: NivelCancion): void {
	const tramo = estado.tramo;
	if (!estado.encendida || estado.contexto === null || tramo === null) return;
	estado.nivel = nivel;
	try {
		const ahora = estado.contexto.currentTime;
		relevarParametro(tramo.ganancia.gain, volumenDe(nivel, estado.atenuada), ahora, FUNDIDO_NIVEL);
		relevarParametro(tramo.filtro.frequency, frecuenciaDe(nivel), ahora, FUNDIDO_NIVEL, true);
	} catch {
		// contrato: nunca lanza
	}
}

function atenuarCancion(estado: EstadoMesa, atenuada: boolean): void {
	estado.atenuada = atenuada;
	const tramo = estado.tramo;
	if (estado.cancion === null || estado.contexto === null || tramo === null) return;
	try {
		const volumen = volumenDe(estado.nivel, atenuada);
		relevarParametro(tramo.ganancia.gain, volumen, estado.contexto.currentTime, FUNDIDO_NIVEL);
	} catch {
		// contrato: nunca lanza
	}
}

function quitarCancion(estado: EstadoMesa, fundidoMs: number): void {
	const tramo = estado.tramo;
	if (estado.cancion === null || estado.contexto === null || tramo === null) return;
	try {
		const ahora = estado.contexto.currentTime;
		const fin = ahora + Math.max(0, fundidoMs) / 1000;
		relevarParametro(tramo.ganancia.gain, 0, ahora, fin - ahora);
		relevarParametro(estado.cancion.ganancia.gain, 0, ahora, fin - ahora);
		estado.cancion.fuente.stop(fin);
	} catch {
		// contrato: nunca lanza
	}
	estado.cancion = null;
}

export function crearMesa(
	crearContexto: () => AudioContext = () => new AudioContext({ latencyHint: 'interactive' })
): Mesa {
	const estado = nuevoEstado(crearContexto);
	return {
		encender: () => encender(estado),
		apagar: () => apagar(estado),
		dormir: () => dormir(estado),
		despertar: () => despertar(estado),
		golpe: (nombre, enMs, semitonos) => golpe(estado, nombre, enMs, semitonos),
		cancelarGolpes: (margenMs) => cancelarGolpes(estado, margenMs),
		cargarCancion: (archivo) => cargarCancion(estado, archivo),
		ponerCancion: (opciones) => ponerCancion(estado, opciones),
		segundoDeCancion: () => segundoDeCancion(estado),
		nivelCancion: (nivel) => nivelCancion(estado, nivel),
		atenuarCancion: (atenuada) => atenuarCancion(estado, atenuada),
		quitarCancion: (fundidoMs) => quitarCancion(estado, fundidoMs)
	};
}

export const mesa: Mesa = crearMesa();
