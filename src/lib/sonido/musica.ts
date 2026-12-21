import { base } from '$app/paths';
import {
	leerTexto,
	guardarTexto,
	leerInterruptor,
	guardarInterruptor,
	leerNivel,
	guardarNivel
} from '$lib/preferencias/guardadas';

export const PISTAS_FONDO = ['fondo-guitarra.ogg', 'fondo-electronica.ogg'] as const;

const CLAVE_ACTIVADA = 'musica-activada';
const CLAVE_VOLUMEN = 'volumen-musica';
const CLAVE_PISTA_FONDO = 'pista-fondo';
// 15%: al 50% tapaba demasiado. Así no compite con TalkBack ni con los efectos.
const VOLUMEN_POR_DEFECTO = 0.15;

export function musicaActivada(): boolean {
	// Opt-in explícito: la música arranca apagada; solo el '1'
	// guardado la activa. Un usuario reportó que arrancar sonando
	// estaba muy fuerte.
	return leerInterruptor(CLAVE_ACTIVADA, false);
}

export function establecerMusicaActivada(activada: boolean): void {
	guardarInterruptor(CLAVE_ACTIVADA, activada);
	if (fondoCallado) return;
	if (typeof Audio === 'undefined') return;
	const audio = audioLazy();
	if (audio === null) return;
	if (activada) {
		intentarPlay();
	} else {
		try {
			audio.pause();
		} catch {
			// no-op
		}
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
	if (fondoCallado) return;
	if (!musicaActivada() || audio === null) return;
	intentarPlay();
}

export function establecerVolumenMusica(v: number): void {
	const n = guardarNivel(CLAVE_VOLUMEN, v);
	// Aplicar en vivo si hay un Audio sonando: feedback inmediato del slider.
	const audio = audioLazy();
	if (audio === null) return;
	try {
		audio.volume = n;
	} catch {
		// audio.volume readonly en algún navegador exótico
	}
}

// La sesión pone esta marca al entrar. Las preferencias se siguen
// guardando, pero solo reproducirFondo levanta el silencio.
let fondoCallado = false;

// Archivo ya cargado en el elemento. Evita resetear el src (y reiniciar
// el loop) cuando ya coincide. No se compara audio.src directo: su getter
// devuelve la URL absoluta resuelta, que nunca iguala la ruta relativa.
let pistaCargada: string | null = null;

// Audio único, lazy. Reutilizo el mismo elemento para cambiar el src
// sin destruir el caché del browser.
let audio: HTMLAudioElement | null = null;
// Ya intentamos play() y el gesto del usuario lo entrego. No re-registramos.
let desbloqueoRegistrado = false;

function audioLazy(): HTMLAudioElement | null {
	if (typeof Audio === 'undefined') return null;
	if (audio !== null) return audio;
	try {
		const a = new Audio();
		a.loop = true;
		a.preload = 'auto';
		a.volume = volumenMusica();
		audio = a;
		return a;
	} catch {
		return null;
	}
}

function srcPara(pista: string): string {
	return `${base}/musica/${pista}`;
}

function intentarPlay(): void {
	if (typeof Audio === 'undefined') return;
	if (!musicaActivada()) return;
	const a = audioLazy();
	if (a === null) return;
	try {
		// Solo cambiamos src (y reiniciamos el loop) si cambia el archivo.
		const pista = pistaFondo();
		if (pistaCargada !== pista) {
			a.src = srcPara(pista);
			pistaCargada = pista;
		}
		const promesa = a.play();
		if (promesa) {
			void promesa.catch(() => {
				registrarDesbloqueo();
			});
		}
	} catch {
		// contrato: nunca lanza
	}
}

function registrarDesbloqueo(): void {
	if (desbloqueoRegistrado) return;
	if (typeof window === 'undefined') return;
	desbloqueoRegistrado = true;
	const onGesto = () => {
		// Quitar antes de reproducir: si el play vuelve a fallar (raro
		// tras un gesto) no re-entramos en bucle.
		window.removeEventListener('pointerdown', onGesto);
		window.removeEventListener('keydown', onGesto);
		if (fondoCallado) return;
		intentarPlay();
	};
	window.addEventListener('pointerdown', onGesto, { once: true });
	window.addEventListener('keydown', onGesto, { once: true });
}

export function reproducirFondo(): void {
	fondoCallado = false;
	intentarPlay();
}

export function callarFondo(): void {
	fondoCallado = true;
	if (audio === null) return;
	try {
		audio.pause();
	} catch {
		// no-op
	}
}

// Volver del segundo plano no rompe el silencio de la sesión.
export function reanudar(): void {
	if (fondoCallado) return;
	intentarPlay();
}

export function pausar(): void {
	if (typeof Audio === 'undefined') return;
	const a = audioLazy();
	if (a === null) return;
	try {
		a.pause();
	} catch {
		// no-op
	}
}
