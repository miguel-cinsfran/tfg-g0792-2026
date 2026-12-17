// Anuncia los errores que nadie atrapó. La ventana evita que un fallo en
// bucle sature la región viva con el mismo texto una y otra vez.
import { anunciarError } from './anunciar';
import { guardarError } from './registro';

const VENTANA_MS = 5000;

let ultimoAnuncio = Number.NEGATIVE_INFINITY;

function errorDelEvento(e: Event): unknown {
	const conError = e as ErrorEvent & { reason?: unknown };
	return conError.error ?? conError.reason;
}

// El navegador avisa con este mensaje que pospuso una medida al cuadro
// siguiente. No hay nada roto: anunciarlo y guardarlo sería falso.
function esAvisoDeMedida(e: Event): boolean {
	if (e.type !== 'error') return false;
	const mensaje = (e as ErrorEvent).message;
	return typeof mensaje === 'string' && mensaje.startsWith('ResizeObserver loop');
}

function manejarError(e: Event): void {
	if (esAvisoDeMedida(e)) return;
	// Se guarda aunque la ventana calle el anuncio: un fallo en bucle
	// saturaría la región viva, pero cada error distinto cuenta.
	guardarError(errorDelEvento(e), undefined, 'ERR-INESPERADO');
	const ahora = Date.now();
	if (ahora - ultimoAnuncio < VENTANA_MS) return;
	ultimoAnuncio = ahora;
	anunciarError('ERR-INESPERADO');
}

export function instalarCapturaGlobal(): () => void {
	window.addEventListener('unhandledrejection', manejarError);
	window.addEventListener('error', manejarError);
	return () => {
		window.removeEventListener('unhandledrejection', manejarError);
		window.removeEventListener('error', manejarError);
	};
}
