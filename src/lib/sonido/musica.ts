import { base } from '$app/paths';
import {
	leerTexto,
	guardarTexto,
	leerInterruptor,
	guardarInterruptor,
	leerNivel,
	guardarNivel
} from '$lib/preferencias/guardadas';
import { contextoDeAudio, despertar, dormir } from './contexto-compartido';

export const PISTAS_FONDO = ['fondo-guitarra.ogg', 'fondo-electronica.ogg'] as const;

const CLAVE_ACTIVADA = 'musica-activada';
const CLAVE_VOLUMEN = 'volumen-musica';
const CLAVE_PISTA_FONDO = 'pista-fondo';
const VOLUMEN_POR_DEFECTO = 0.2;

export function musicaActivada(): boolean {
	// A 0,2 el volumen de fábrica no compite con TalkBack ni con los
	// efectos, así que la música puede arrancar activada.
	return leerInterruptor(CLAVE_ACTIVADA, true);
}

export function establecerMusicaActivada(activada: boolean): void {
	guardarInterruptor(CLAVE_ACTIVADA, activada);
	if (fondoCallado) return;
	if (activada) {
		intentarPlay();
	} else {
		detenerFuente();
	}
}

export function volumenMusica(): number {
	return leerNivel(CLAVE_VOLUMEN, VOLUMEN_POR_DEFECTO);
}

export function pistaFondo(): string {
	const guardada = leerTexto(CLAVE_PISTA_FONDO);
	if (guardada !== null && (PISTAS_FONDO as readonly string[]).includes(guardada)) {
		return guardada;
	}
	return PISTAS_FONDO[0];
}

export function establecerPistaFondo(pista: string): void {
	guardarTexto(CLAVE_PISTA_FONDO, pista);
	if (fondoCallado || !musicaActivada()) return;
	intentarPlay();
}

export function establecerVolumenMusica(v: number): void {
	const n = guardarNivel(CLAVE_VOLUMEN, v);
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
