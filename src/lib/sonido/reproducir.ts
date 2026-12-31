// Sonidos de la interfaz: efectos de un disparo. Cada evento decodifica su
// archivo al primer uso y queda en caché por ruta. Tres eventos de
// entrenamiento suenan los golpes de static/sonidos/golpes/, igual que en
// la sesión; el resto sale de static/sonidos/<tema>/. La caché distingue
// la ruta: cambiar de tema no reusa el buffer del otro.
//
// Contrato: NUNCA lanza. Archivo ausente, navegador sin AudioContext o
// localStorage no disponible fallan en silencio.
//
// Las voces de Kin y los efectos se gobiernan por separado: cada
// interruptor y cada volumen manda solo sobre su familia de eventos.
// Cada entrada del catálogo (lib/sonido/catalogo.ts) es un segundo
// interruptor: sonar() solo suena si la familia y la entrada están encendidas.

import { base } from '$app/paths';
import { sonidoEncendido, type EventoSonido } from './catalogo';
import { vozKinActivada, volumenVozKin } from './ajustes-kin';
import { elegirToma, rutasDe, type EventoVozKin, type TomaKin } from './voces-kin';
import { AJUSTES, type OpcionDe } from '$lib/preferencias/ajustes';
import { kinSeMuestra } from '$lib/kin/presencia';
import { contextoDeAudio, despertar } from './contexto-compartido';

export type { EventoSonido } from './catalogo';

export type TemaSonidos = OpcionDe<typeof AJUSTES.efectos.tema>;
export type GolpeMuestra = 'caja' | 'bombo';

export function sonidosActivados(): boolean {
	return AJUSTES.efectos.activados.leer();
}

export function establecerSonidos(activados: boolean): void {
	AJUSTES.efectos.activados.guardar(activados);
}

export function temaSonidos(): TemaSonidos {
	return AJUSTES.efectos.tema.leer();
}

export function establecerTemaSonidos(tema: TemaSonidos): void {
	if (tema !== 'tonos' && tema !== 'efectos') return;
	AJUSTES.efectos.tema.guardar(tema);
}

export function volumenEfectos(): number {
	return AJUSTES.efectos.volumen.leer();
}

export function establecerVolumenEfectos(v: number): void {
	AJUSTES.efectos.volumen.guardar(v);
}

// Eventos que suenan igual que en la sesión: la ruta no depende del tema.
const GOLPES: Partial<Record<EventoSonido, string>> = {
	largada: 'golpes/empezar.mp3',
	repeticion: 'golpes/bombo.ogg',
	'serie-completada': 'golpes/terminar.ogg'
};

// Un AudioBuffer por ruta; null marca "sin archivo" para no reintentar.
const cache = new Map<string, AudioBuffer | null>();
const fuentes = new Map<string, AudioBufferSourceNode>();

function esVoz(evento: EventoSonido): evento is EventoVozKin {
	return evento.startsWith('kin-');
}

function rutaDe(evento: EventoSonido, tema: TemaSonidos, toma?: TomaKin): string {
	if (esVoz(evento)) return toma?.ruta ?? elegirToma(evento).ruta;
	return GOLPES[evento] ?? `${tema}/${evento}.mp3`;
}

// Las voces de Kin se pisan entre sí; el bastón suena por su cuenta.
function canalDe(evento: EventoSonido, ruta: string): string {
	if (esVoz(evento) && evento !== 'kin-baston') return 'kin';
	return ruta;
}

async function obtenerBuffer(ctx: AudioContext, ruta: string): Promise<AudioBuffer | null> {
	const guardado = cache.get(ruta);
	if (guardado !== undefined) return guardado;
	let buffer: AudioBuffer | null = null;
	try {
		const respuesta = await fetch(`${base}/sonidos/${ruta}`);
		if (respuesta.ok) {
			const datos = await respuesta.arrayBuffer();
			buffer = await ctx.decodeAudioData(datos);
		}
	} catch {
		// contrato: nunca lanza
	}
	cache.set(ruta, buffer);
	return buffer;
}

function reproducirBuffer(ruta: string, volumen: number, canal: string): void {
	const ctx = contextoDeAudio();
	if (ctx === null) return;
	void obtenerBuffer(ctx, ruta).then((buffer) => {
		if (buffer === null) return;
		const actual = contextoDeAudio();
		if (actual === null) return;
		try {
			const anterior = fuentes.get(canal);
			if (anterior !== undefined) {
				anterior.stop();
				fuentes.delete(canal);
			}
			const fuente = actual.createBufferSource();
			fuente.buffer = buffer;
			const ganancia = actual.createGain();
			ganancia.gain.value = volumen;
			fuente.connect(ganancia);
			ganancia.connect(actual.destination);
			fuente.onended = () => {
				if (fuentes.get(canal) === fuente) fuentes.delete(canal);
			};
			fuente.start();
			fuentes.set(canal, fuente);
		} catch {
			// contrato: nunca lanza
		}
		despertar();
	});
}

export function sonar(evento: EventoSonido, toma?: TomaKin): void {
	const voz = esVoz(evento);
	if (!(voz ? vozKinActivada() && kinSeMuestra() : sonidosActivados())) return;
	if (!sonidoEncendido(evento)) return;
	const ruta = rutaDe(evento, temaSonidos(), toma);
	reproducirBuffer(
		ruta,
		voz ? volumenVozKin() : volumenEfectos(),
		canalDe(evento, ruta)
	);
}

// Muestra que la persona pidió en Ajustes: suena aunque el interruptor
// o la entrada estén apagados, con el volumen de cada familia.
export function sonarMuestra(evento: EventoSonido, tema: TemaSonidos = temaSonidos()): void {
	if (esVoz(evento)) {
		const ruta = `kin/${evento.slice(4)}-1.ogg`;
		reproducirBuffer(ruta, volumenVozKin(), canalDe(evento, ruta));
		return;
	}
	const ruta = rutaDe(evento, tema);
	reproducirBuffer(ruta, volumenEfectos(), ruta);
}

// Golpes que se oyen en la Ayuda cuando la persona pide escucharlos: van
// por la misma ruta que en la sesión y suenan aunque los efectos estén
// apagados, como cualquier otra muestra pedida.
export function sonarGolpe(golpe: GolpeMuestra): void {
	const ruta = `golpes/${golpe}.ogg`;
	reproducirBuffer(ruta, volumenEfectos(), ruta);
}

// Decodifica sin sonar. La primera reproducción de un buffer frío en la
// WebView de Capacitor puede perderse; pedirlo antes deja la caché lista.
export function precargar(objetivo: EventoSonido | GolpeMuestra): void {
	const ctx = contextoDeAudio();
	if (ctx === null) return;
	if (objetivo === 'caja' || objetivo === 'bombo') {
		void obtenerBuffer(ctx, `golpes/${objetivo}.ogg`);
		return;
	}
	if (esVoz(objetivo)) {
		for (const ruta of rutasDe(objetivo)) void obtenerBuffer(ctx, ruta);
		return;
	}
	void obtenerBuffer(ctx, rutaDe(objetivo, temaSonidos()));
}
