// Sonidos de la interfaz: efectos de un disparo. Cada evento decodifica su
// archivo al primer uso y queda en caché por ruta. Tres eventos de
// entrenamiento suenan los golpes de static/sonidos/golpes/, igual que en
// la sesión; el resto sale de static/sonidos/<tema>/. La caché distingue
// la ruta: cambiar de tema no reusa el buffer del otro.
//
// Contrato: NUNCA lanza. Archivo ausente, navegador sin AudioContext o
// localStorage no disponible fallan en silencio.
//
// `sonidosActivados` es el interruptor maestro (off no suena nada). El
// volumen es el nivel cuando está on (volumen 0 no es lo mismo que off).
// Cada entrada del catálogo (lib/sonido/catalogo.ts) es un segundo
// interruptor: sonar() solo suena si ambos están encendidos.

import { base } from '$app/paths';
import { sonidoEncendido, type EventoSonido } from './catalogo';
import { elegirToma, rutasDe, type EventoVozKin, type TomaKin } from './voces-kin';
import {
	leerTexto,
	guardarTexto,
	leerInterruptor,
	guardarInterruptor,
	leerNivel,
	guardarNivel
} from '$lib/preferencias/guardadas';
import { contextoDeAudio, despertar } from './contexto-compartido';

export type { EventoSonido } from './catalogo';

export type TemaSonidos = 'efectos' | 'tonos';
export type GolpeMuestra = 'caja' | 'bombo';

const CLAVE_AJUSTE = 'sonidos-activados';
const CLAVE_VOLUMEN = 'volumen-efectos';
const CLAVE_TEMA = 'tema-sonidos';
const VOLUMEN_POR_DEFECTO = 1;
const TEMA_POR_DEFECTO: TemaSonidos = 'efectos';

export function sonidosActivados(): boolean {
	return leerInterruptor(CLAVE_AJUSTE, true);
}

export function establecerSonidos(activados: boolean): void {
	guardarInterruptor(CLAVE_AJUSTE, activados);
}

export function temaSonidos(): TemaSonidos {
	const tema = leerTexto(CLAVE_TEMA);
	return tema === 'tonos' || tema === 'efectos' ? tema : TEMA_POR_DEFECTO;
}

export function establecerTemaSonidos(tema: TemaSonidos): void {
	if (tema !== 'tonos' && tema !== 'efectos') return;
	guardarTexto(CLAVE_TEMA, tema);
}

export function volumenEfectos(): number {
	return leerNivel(CLAVE_VOLUMEN, VOLUMEN_POR_DEFECTO);
}

export function establecerVolumenEfectos(v: number): void {
	guardarNivel(CLAVE_VOLUMEN, v);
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

function reproducirBuffer(ruta: string): void {
	const ctx = contextoDeAudio();
	if (ctx === null) return;
	const volumen = volumenEfectos();
	void obtenerBuffer(ctx, ruta).then((buffer) => {
		if (buffer === null) return;
		const actual = contextoDeAudio();
		if (actual === null) return;
		try {
			const anterior = fuentes.get(ruta);
			if (anterior !== undefined) {
				anterior.stop();
				fuentes.delete(ruta);
			}
			const fuente = actual.createBufferSource();
			fuente.buffer = buffer;
			const ganancia = actual.createGain();
			ganancia.gain.value = volumen;
			fuente.connect(ganancia);
			ganancia.connect(actual.destination);
			fuente.onended = () => {
				if (fuentes.get(ruta) === fuente) fuentes.delete(ruta);
			};
			fuente.start();
			fuentes.set(ruta, fuente);
		} catch {
			// contrato: nunca lanza
		}
		despertar();
	});
}

export function sonar(evento: EventoSonido, toma?: TomaKin): void {
	if (!sonidosActivados()) return;
	if (!sonidoEncendido(evento)) return;
	reproducirBuffer(rutaDe(evento, temaSonidos(), toma));
}

// Muestra que la persona pidió en Ajustes: suena aunque el interruptor
// general o la entrada estén apagados, con el volumen de efectos.
export function sonarMuestra(evento: EventoSonido, tema: TemaSonidos = temaSonidos()): void {
	if (esVoz(evento)) {
		reproducirBuffer(`kin/${evento.slice(4)}-1.ogg`);
		return;
	}
	reproducirBuffer(rutaDe(evento, tema));
}

// Golpes que se oyen en la Ayuda cuando la persona pide escucharlos: van
// por la misma ruta que en la sesión y suenan aunque los efectos estén
// apagados, como cualquier otra muestra pedida.
export function sonarGolpe(golpe: GolpeMuestra): void {
	reproducirBuffer(`golpes/${golpe}.ogg`);
}

// Decodifica sin sonar. La primera reproducción de un buffer frío en la
// WebView de Capacitor puede perderse; pedirlo antes deja la caché lista.
export function precargar(evento: EventoSonido): void {
	const ctx = contextoDeAudio();
	if (ctx === null) return;
	if (esVoz(evento)) {
		for (const ruta of rutasDe(evento)) void obtenerBuffer(ctx, ruta);
		return;
	}
	void obtenerBuffer(ctx, rutaDe(evento, temaSonidos()));
}
