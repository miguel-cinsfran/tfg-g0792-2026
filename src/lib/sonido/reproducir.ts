// Sonidos de la interfaz: efectos de un disparo. Cada evento carga su
// .mp3 desde static/sonidos/<tema>/ al primer uso y queda en caché. La
// caché distingue el tema: cambiar de tema no reusa el Audio del otro.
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

export type { EventoSonido } from './catalogo';

export type TemaSonidos = 'efectos' | 'tonos';

const CLAVE_AJUSTE = 'sonidos-activados';
const CLAVE_VOLUMEN = 'volumen-efectos';
const CLAVE_TEMA = 'tema-sonidos';
const VOLUMEN_POR_DEFECTO = 1;
const TEMA_POR_DEFECTO: TemaSonidos = 'efectos';

export function sonidosActivados(): boolean {
	try {
		return localStorage.getItem(CLAVE_AJUSTE) !== '0';
	} catch {
		return true;
	}
}

export function establecerSonidos(activados: boolean): void {
	try {
		localStorage.setItem(CLAVE_AJUSTE, activados ? '1' : '0');
	} catch {
		// sin storage la preferencia no persiste
	}
}

export function temaSonidos(): TemaSonidos {
	try {
		const tema = localStorage.getItem(CLAVE_TEMA);
		return tema === 'tonos' || tema === 'efectos' ? tema : TEMA_POR_DEFECTO;
	} catch {
		return TEMA_POR_DEFECTO;
	}
}

export function establecerTemaSonidos(tema: TemaSonidos): void {
	if (tema !== 'tonos' && tema !== 'efectos') return;
	try {
		localStorage.setItem(CLAVE_TEMA, tema);
	} catch {
		// sin storage la preferencia no persiste
	}
}

export function volumenEfectos(): number {
	try {
		const crudo = localStorage.getItem(CLAVE_VOLUMEN);
		if (crudo === null) return VOLUMEN_POR_DEFECTO;
		const n = Number(crudo);
		if (!Number.isFinite(n)) return VOLUMEN_POR_DEFECTO;
		return clamp(n, 0, 1);
	} catch {
		return VOLUMEN_POR_DEFECTO;
	}
}

export function establecerVolumenEfectos(v: number): void {
	const n = clamp(v, 0, 1);
	try {
		localStorage.setItem(CLAVE_VOLUMEN, String(n));
	} catch {
		// sin storage el volumen no persiste
	}
}

function clamp(n: number, min: number, max: number): number {
	if (n < min) return min;
	if (n > max) return max;
	return n;
}

// Un Audio por tema y evento; null marca "sin archivo" para no reintentar.
const cache = new Map<string, HTMLAudioElement | null>();

export function sonar(evento: EventoSonido): void {
	if (typeof Audio === 'undefined') return;
	if (!sonidosActivados()) return;
	if (!sonidoEncendido(evento)) return;
	const audio = obtenerAudio(evento, temaSonidos());
	if (audio === null) return;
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

// Muestra que la persona pidió en Ajustes: suena aunque el interruptor
// general o la entrada estén apagados, con el volumen de efectos.
export function sonarMuestra(evento: EventoSonido, tema: TemaSonidos = temaSonidos()): void {
	if (typeof Audio === 'undefined') return;
	const audio = obtenerAudio(evento, tema);
	if (audio === null) return;
	try {
		audio.currentTime = 0;
		audio.volume = volumenEfectos();
		const promesa = audio.play();
		if (promesa) void promesa.catch(() => {});
	} catch {
		// contrato: nunca lanza
	}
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
	const clave = `${tema}/${evento}`;
	let audio = cache.get(clave);
	if (audio !== undefined) return audio;
	audio = new Audio(`${base}/sonidos/${tema}/${evento}.mp3`);
	audio.preload = 'auto';
	audio.addEventListener('error', () => {
		cache.set(clave, null);
	});
	cache.set(clave, audio);
	try {
		audio.load();
	} catch {
		// si load() no existe, el Audio queda creado y la caché poblada
	}
	return audio;
}
