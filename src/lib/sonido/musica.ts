import { base } from '$app/paths';

export type ContextoMusica = 'fondo' | 'sesion';

export const PISTAS_FONDO = ['fondo-guitarra.ogg', 'fondo-electronica.ogg'] as const;

export const PISTAS_SESION = [
	'sesion-lofi.ogg',
	'sesion-electro.ogg',
	'sesion-melodic-techno.ogg',
	'sesion-prog-house.ogg'
] as const;

const CLAVE_ACTIVADA = 'musica-activada';
const CLAVE_VOLUMEN = 'volumen-musica';
const CLAVE_PISTA_FONDO = 'pista-fondo';
// 15%: al 50% tapaba demasiado. Así no compite con TalkBack ni con los efectos.
const VOLUMEN_POR_DEFECTO = 0.15;

function clamp(n: number, min: number, max: number): number {
	if (n < min) return min;
	if (n > max) return max;
	return n;
}

export function musicaActivada(): boolean {
	try {
		// Opt-in explícito: la música arranca apagada; solo el '1'
		// guardado la activa. Un usuario reportó que arrancar sonando
		// estaba muy fuerte.
		return localStorage.getItem(CLAVE_ACTIVADA) === '1';
	} catch {
		return false;
	}
}

export function establecerMusicaActivada(activada: boolean): void {
	try {
		localStorage.setItem(CLAVE_ACTIVADA, activada ? '1' : '0');
	} catch {
		// sin storage la preferencia no persiste
	}
	// Sin recargar: pausar si suena, reanudar si estaba apagada.
	if (typeof Audio === 'undefined') return;
	const audio = audioLazy();
	if (audio === null) return;
	if (activada) {
		intentarPlay(contextoDeseado);
	} else {
		try {
			audio.pause();
		} catch {
			// no-op
		}
	}
}

export function volumenMusica(): number {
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

export function pistaFondo(): string {
	try {
		const guardada = localStorage.getItem(CLAVE_PISTA_FONDO);
		if (guardada !== null && (PISTAS_FONDO as readonly string[]).includes(guardada)) {
			return guardada;
		}
	} catch {
		// sin storage vale la primera
	}
	return PISTAS_FONDO[0];
}

export function establecerPistaFondo(pista: string): void {
	try {
		localStorage.setItem(CLAVE_PISTA_FONDO, pista);
	} catch {
		// sin storage la elección no persiste
	}
	// Solo interrumpe si el fondo está sonando. Con la sesión sonando
	// se guarda para la próxima; sin música, no creamos un Audio nuevo.
	if (contextoDeseado !== 'fondo' || !musicaActivada() || audio === null) return;
	intentarPlay('fondo');
}

export function establecerVolumenMusica(v: number): void {
	const n = clamp(v, 0, 1);
	try {
		localStorage.setItem(CLAVE_VOLUMEN, String(n));
	} catch {
		// sin storage el volumen no persiste
	}
	// Aplicar en vivo si hay un Audio sonando: feedback inmediato del slider.
	const audio = audioLazy();
	if (audio === null) return;
	try {
		audio.volume = n;
	} catch {
		// audio.volume readonly en algún navegador exótico
	}
}

// Lo que el caller pidió por última vez. Persiste aunque la música esté apagada.
let contextoDeseado: ContextoMusica = 'fondo';

// Pista de sesión elegida en la última llamada. Se mantiene hasta la próxima.
let pistaSesion: string = PISTAS_SESION[0];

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
		// Si la pista de sesión no carga, caemos al fondo elegido. Si ese
		// tampoco, el evento vuelve a dispararse pero contextoDeseado ya es
		// 'fondo' y no hace nada.
		a.addEventListener('error', () => {
			if (contextoDeseado === 'sesion') {
				contextoDeseado = 'fondo';
				intentarPlay('fondo');
			}
		});
		audio = a;
		return a;
	} catch {
		return null;
	}
}

function srcPara(pista: string): string {
	return `${base}/musica/${pista}`;
}

function pistaPara(contexto: ContextoMusica): string {
	return contexto === 'fondo' ? pistaFondo() : pistaSesion;
}

function intentarPlay(contexto: ContextoMusica): void {
	if (typeof Audio === 'undefined') return;
	if (!musicaActivada()) return;
	const a = audioLazy();
	if (a === null) return;
	try {
		// Solo cambiamos src (y reiniciamos el loop) si cambia el archivo.
		const pista = pistaPara(contexto);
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
		intentarPlay(contextoDeseado);
	};
	window.addEventListener('pointerdown', onGesto, { once: true });
	window.addEventListener('keydown', onGesto, { once: true });
}

export function reproducirFondo(): void {
	contextoDeseado = 'fondo';
	intentarPlay('fondo');
}

export function reproducirSesion(): void {
	pistaSesion = PISTAS_SESION[Math.floor(Math.random() * PISTAS_SESION.length)] ?? PISTAS_SESION[0];
	contextoDeseado = 'sesion';
	intentarPlay('sesion');
}

// Reanuda el contexto actual respetando el on/off. Usado al volver del background.
export function reanudar(): void {
	intentarPlay(contextoDeseado);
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
