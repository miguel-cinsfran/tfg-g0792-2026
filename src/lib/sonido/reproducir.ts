// Sonidos de la interfaz: efectos de un disparo. Cada evento carga su
// archivo al primer uso y queda en caché por ruta. Tres eventos de
// entrenamiento suenan los golpes de static/sonidos/golpes/, igual que en
// la sesión; el resto sale de static/sonidos/<tema>/. La caché distingue
// la ruta: cambiar de tema no reusa el Audio del otro.
//
// Contrato: NUNCA lanza. Archivo ausente, autoplay bloqueado, navegador
// sin Audio o localStorage no disponible fallan en silencio.
//
// `sonidosActivados` es el interruptor maestro (off no suena nada). El
// volumen es el nivel cuando está on (volumen 0 no es lo mismo que off).
// Cada entrada del catálogo (lib/sonido/catalogo.ts) es un segundo
// interruptor: sonar() solo suena si ambos están encendidos.

import { base } from '$app/paths';
import { sonidoEncendido, type EventoSonido } from './catalogo';
import {
	leerTexto,
	guardarTexto,
	leerInterruptor,
	guardarInterruptor,
	leerNivel,
	guardarNivel
} from '$lib/preferencias/guardadas';

export type { EventoSonido } from './catalogo';

export type TemaSonidos = 'efectos' | 'tonos';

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

// Un Audio por ruta; null marca "sin archivo" para no reintentar.
const cache = new Map<string, HTMLAudioElement | null>();

function reproducirAudio(audio: HTMLAudioElement): void {
	try {
		audio.currentTime = 0;
		// Volumen justo antes de play para que un cambio de preferencia
		// tome efecto sin recargar el Audio.
		audio.volume = volumenEfectos();
		const promesa = audio.play();
		if (promesa) void promesa.catch(() => {});
	} catch {
		// contrato: nunca lanza
	}
}

export function sonar(evento: EventoSonido): void {
	if (typeof Audio === 'undefined') return;
	if (!sonidosActivados()) return;
	if (!sonidoEncendido(evento)) return;
	const audio = obtenerAudio(evento, temaSonidos());
	if (audio === null) return;
	reproducirAudio(audio);
}

// Muestra que la persona pidió en Ajustes: suena aunque el interruptor
// general o la entrada estén apagados, con el volumen de efectos.
export function sonarMuestra(evento: EventoSonido, tema: TemaSonidos = temaSonidos()): void {
	if (typeof Audio === 'undefined') return;
	const audio = obtenerAudio(evento, tema);
	if (audio === null) return;
	reproducirAudio(audio);
}

// Crea y cachea el Audio sin reproducir. La primera reproducción de un
// Audio "frio" en la WebView de Capacitor puede perderse; precargar()
// fuerza la carga para que cuando termine el descanso ya esté listo.
export function precargar(evento: EventoSonido): void {
	if (typeof Audio === 'undefined') return;
	obtenerAudio(evento, temaSonidos());
}

// Comparte la lógica entre sonar() y precargar(). Devuelve null si el
// evento ya falló antes (no reintenta) o si no hay Audio en el entorno.
function obtenerAudio(evento: EventoSonido, tema: TemaSonidos): HTMLAudioElement | null {
	const ruta = GOLPES[evento] ?? `${tema}/${evento}.mp3`;
	let audio = cache.get(ruta);
	if (audio !== undefined) return audio;
	audio = new Audio(`${base}/sonidos/${ruta}`);
	audio.preload = 'auto';
	audio.addEventListener('error', () => {
		cache.set(ruta, null);
	});
	cache.set(ruta, audio);
	try {
		audio.load();
	} catch {
		// si load() no existe, el Audio queda creado y la caché poblada
	}
	return audio;
}
