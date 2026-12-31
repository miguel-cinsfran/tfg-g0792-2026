// Única fuente de decisión del movimiento. Combina la preferencia de la
// app (localStorage, como el aspecto) con el ajuste del teléfono y publica
// el resultado en <html> antes de que la app pinte.

import { M } from '$lib/mensajes/ui';
import { leerTexto, guardarTexto, leerInterruptor } from '$lib/preferencias/guardadas';

export type PreferenciaAnimaciones = 'sistema' | 'activadas' | 'desactivadas';

export const CLAVE_ANIMACIONES = 'animaciones';
export const CLAVE_QUITAR_ANIMACIONES = 'quitar-animaciones';
const CONSULTA_REDUCIR = '(prefers-reduced-motion: reduce)';

export function leerAnimaciones(): PreferenciaAnimaciones {
	const crudo = leerTexto(CLAVE_ANIMACIONES);
	if (crudo === 'sistema' || crudo === 'activadas' || crudo === 'desactivadas') {
		return crudo;
	}
	if (leerInterruptor(CLAVE_QUITAR_ANIMACIONES, false)) return 'desactivadas';
	return 'activadas';
}

export function guardarAnimaciones(preferencia: PreferenciaAnimaciones): void {
	guardarTexto(CLAVE_ANIMACIONES, preferencia);
}

export function etiquetaAnimaciones(preferencia: PreferenciaAnimaciones): string {
	switch (preferencia) {
		case 'activadas':
			return M.configuracion.animaciones.activadasEtiqueta;
		case 'desactivadas':
			return M.configuracion.animaciones.desactivadasEtiqueta;
		default:
			return M.configuracion.animaciones.sistemaEtiqueta;
	}
}

export function sistemaReduceMovimiento(): boolean {
	try {
		return window.matchMedia(CONSULTA_REDUCIR).matches;
	} catch {
		return false;
	}
}

/** "Activadas" manda siempre; "sistema" sigue al teléfono. */
export function resolverMovimiento(
	preferencia: PreferenciaAnimaciones,
	sistemaReduce: boolean
): boolean {
	if (preferencia === 'activadas') return true;
	if (preferencia === 'desactivadas') return false;
	return !sistemaReduce;
}

export function hayMovimiento(): boolean {
	return resolverMovimiento(leerAnimaciones(), sistemaReduceMovimiento());
}

/** El atributo publicado es lo que consulta el CSS; sin él no hay movimiento. */
export function movimientoActivo(): boolean {
	return document.documentElement.getAttribute('data-movimiento') === 'activo';
}

export function aplicarMovimiento(sistemaReduce = sistemaReduceMovimiento()): void {
	const activo = resolverMovimiento(leerAnimaciones(), sistemaReduce);
	try {
		document.documentElement.setAttribute('data-movimiento', activo ? 'activo' : 'quieto');
	} catch {
		// Sin documento no hay nada que publicar.
	}
}

export function iniciarEscuchaMovimiento(): () => void {
	try {
		const consulta = window.matchMedia(CONSULTA_REDUCIR);
		const alCambiar = (evento: MediaQueryListEvent): void => {
			aplicarMovimiento(evento.matches);
		};
		consulta.addEventListener('change', alCambiar);
		return () => {
			try {
				consulta.removeEventListener('change', alCambiar);
			} catch {
				// Si no se puede desuscribir, la escucha queda; es inocua.
			}
		};
	} catch {
		return () => {};
	}
}
