// Sentido del desplazamiento entre rutas. Entre pestañas el cambio es
// directo; volver desliza al revés. La marca la pone BotonVolver: su
// goto es un volver aunque el tipo de navegación sea 'goto' (el atrás
// del teléfono también pasa por ese manejador).
export type SentidoTransicion = 'ninguna' | 'adelante' | 'atras';

const PESTANAS_RAIZ: readonly string[] = ['/', '/biblioteca', '/progreso', '/perfil'];

let proximaEsVolver = false;

export function marcarProximaComoVolver(): void {
	proximaEsVolver = true;
}

export function consumirMarcaVolver(): boolean {
	const marcada = proximaEsVolver;
	proximaEsVolver = false;
	return marcada;
}

export function decidirTransicion(
	origen: string | null,
	destino: string | null,
	tipo: string,
	esVolver: boolean,
): SentidoTransicion {
	if (esVolver || tipo === 'popstate') return 'atras';
	if (origen !== null && PESTANAS_RAIZ.includes(origen) && destino !== null && PESTANAS_RAIZ.includes(destino)) {
		return 'ninguna';
	}
	return 'adelante';
}
