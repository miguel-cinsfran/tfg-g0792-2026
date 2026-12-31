import { base } from '$app/paths';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { contextoDeAudio, despertar, dormir } from './contexto-compartido';

export { PISTAS_FONDO } from '$lib/preferencias/ajustes';

export function musicaActivada(): boolean {
	// A 0,15 el volumen de fábrica no compite con TalkBack ni con los
	// efectos, así que la música puede arrancar activada.
	return AJUSTES.musica.activada.leer();
}

export function establecerMusicaActivada(activada: boolean): void {
	AJUSTES.musica.activada.guardar(activada);
	if (fondoCallado) return;
	if (activada) {
		intentarPlay();
	} else {
		detenerFuente();
	}
}

export function volumenMusica(): number {
	return AJUSTES.musica.volumen.leer();
}

export function pistaFondo(): string {
	return AJUSTES.musica.pista.leer();
}

export function establecerPistaFondo(pista: string): void {
	AJUSTES.musica.pista.guardar(pista);
	if (fondoCallado || !musicaActivada()) return;
	intentarPlay();
}

export function establecerVolumenMusica(v: number): void {
	const n = AJUSTES.musica.volumen.guardar(v);
	// Aplicar en vivo si hay una pista sonando: feedback inmediato del slider.
	if (ganancia === null) return;
	try {
		ganancia.gain.value = n;
	} catch {
		// contrato: nunca lanza
	}
}

// La sesión pone esta marca al entrar. Las preferencias se siguen
// guardando, pero solo reproducirFondo levanta el silencio.
let fondoCallado = false;

// Solo la pista que suena queda en memoria. Cambiar de pista suelta la
// anterior antes de guardar la nueva.
let pistaCargada: string | null = null;
let buffer: AudioBuffer | null = null;
let fuente: AudioBufferSourceNode | null = null;
let ganancia: GainNode | null = null;
let intento = 0;

function detenerFuente(): void {
	if (fuente === null) return;
	try {
		fuente.stop();
	} catch {
		// la fuente ya estaba detenida
	}
	fuente.buffer = null;
	fuente.disconnect();
	ganancia?.disconnect();
	fuente = null;
	ganancia = null;
}

function sonarBuffer(): void {
	const ctx = contextoDeAudio();
	if (ctx === null || buffer === null || fondoCallado || !musicaActivada()) return;
	detenerFuente();
	try {
		const nueva = ctx.createBufferSource();
		nueva.buffer = buffer;
		nueva.loop = true;
		const gan = ctx.createGain();
		gan.gain.value = volumenMusica();
		nueva.connect(gan);
		gan.connect(ctx.destination);
		nueva.start();
		fuente = nueva;
		ganancia = gan;
	} catch {
		return;
	}
	despertar();
}

async function cargar(pista: string, intentoActual: number): Promise<void> {
	const ctx = contextoDeAudio();
	if (ctx === null) return;
	try {
		const respuesta = await fetch(srcPara(pista));
		if (!respuesta.ok) return;
		const datos = await respuesta.arrayBuffer();
		const decodificado = await ctx.decodeAudioData(datos);
		if (
			intentoActual !== intento ||
			fondoCallado ||
			!musicaActivada() ||
			pistaFondo() !== pista
		) return;
		buffer = decodificado;
		pistaCargada = pista;
		sonarBuffer();
	} catch {
		// contrato: nunca lanza
	}
}

function srcPara(pista: string): string {
	return `${base}/musica/${pista}`;
}

function intentarPlay(): void {
	if (fondoCallado || !musicaActivada()) return;
	const pista = pistaFondo();
	if (pistaCargada === pista && buffer !== null) {
		sonarBuffer();
		return;
	}
	intento += 1;
	void cargar(pista, intento);
}

export function reproducirFondo(): void {
	fondoCallado = false;
	intentarPlay();
}

export function callarFondo(): void {
	fondoCallado = true;
	intento += 1;
	detenerFuente();
	buffer = null;
	pistaCargada = null;
}

// Volver del segundo plano no rompe el silencio de la sesión.
export function reanudar(): void {
	if (fondoCallado) return;
	despertar();
}

export function pausar(): void {
	dormir();
}
