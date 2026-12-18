// Única fuente de decisión del movimiento. Combina la preferencia de la
// app (localStorage, como el aspecto) con el ajuste del teléfono y publica
// el resultado en <html> antes de que la app pinte.

export const CLAVE_QUITAR_ANIMACIONES = 'quitar-animaciones';
const CONSULTA_REDUCIR = '(prefers-reduced-motion: reduce)';

export function leerQuitarAnimaciones(): boolean {
	try {
		return localStorage.getItem(CLAVE_QUITAR_ANIMACIONES) === '1';
	} catch {
		return false;
	}
}

export function guardarQuitarAnimaciones(activado: boolean): void {
	try {
		localStorage.setItem(CLAVE_QUITAR_ANIMACIONES, activado ? '1' : '0');
	} catch {
		// Sin persistencia el cambio dura solo esta corrida.
	}
}

export function sistemaReduceMovimiento(): boolean {
	try {
		return window.matchMedia(CONSULTA_REDUCIR).matches;
	} catch {
		return false;
	}
}

/** Cualquiera de los dos ajustes apaga todo el movimiento. */
export function resolverMovimiento(quitarAnimaciones: boolean, sistemaReduce: boolean): boolean {
	return !quitarAnimaciones && !sistemaReduce;
}

export function hayMovimiento(): boolean {
	return resolverMovimiento(leerQuitarAnimaciones(), sistemaReduceMovimiento());
}

/** El atributo publicado es lo que consulta el CSS; sin él no hay movimiento. */
export function movimientoActivo(): boolean {
	return document.documentElement.getAttribute('data-movimiento') === 'activo';
}

export function aplicarMovimiento(sistemaReduce = sistemaReduceMovimiento()): void {
	const activo = resolverMovimiento(leerQuitarAnimaciones(), sistemaReduce);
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
