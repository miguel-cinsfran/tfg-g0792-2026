// Cuándo deben callar los anuncios de los gestos de Kin y cómo elegirlos.

import { AJUSTES } from '$lib/preferencias/ajustes';
import { kinSeMuestra } from './presencia';

export const CLAVE_ANUNCIAR_GESTOS = AJUSTES.vozKin.anunciarGestos.clave;
export const ESPERA_ENTRE_ANUNCIOS_MS = 30_000;

// Los pendientes son los gestos que faltan en el ciclo. Al vaciarse se abre
// otro con todos, menos el último para que no abra el nuevo ciclo.
export function siguienteGesto(
	gestos: readonly string[],
	pendientes: readonly string[],
	ultimo: string | null,
	azar: () => number,
): { gesto: string; pendientes: string[] } {
	const restantes = pendientes.length === 0 ? gestos : pendientes;
	const candidatos = pendientes.length === 0 && ultimo !== null
		? gestos.filter((id) => id !== ultimo)
		: restantes;
	const indice = Math.min(Math.floor(azar() * candidatos.length), candidatos.length - 1);
	const gesto = candidatos[indice]!;
	return { gesto, pendientes: restantes.filter((id) => id !== gesto) };
}

export function anunciosDeGestosActivados(): boolean {
	return AJUSTES.vozKin.anunciarGestos.leer();
}

export function anunciosDeGestosHabilitados(): boolean {
	return anunciosDeGestosActivados() && kinSeMuestra();
}

export function establecerAnunciosDeGestos(activado: boolean): void {
	AJUSTES.vozKin.anunciarGestos.guardar(activado);
}

export function puedeAnunciarGesto(ahora: number, ultimo: number | null): boolean {
	return ultimo === null || ahora - ultimo >= ESPERA_ENTRE_ANUNCIOS_MS;
}
