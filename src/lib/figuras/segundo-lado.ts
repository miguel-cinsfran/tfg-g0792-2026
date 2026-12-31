// Qué lado muestra la figura cuando la serie pasa al segundo lado.

import type { EstadoPiloto } from '$lib/sesion/conducir-piloto';
import type { Figura } from './figuras';

export function enSegundoLado(estado: EstadoPiloto | null): boolean {
	return estado !== null && (estado.accion === 'cambio' || estado.lado === 'segundo');
}

export function intercambiarMiembros(figura: Figura | undefined, segundoLado: boolean): boolean {
	return segundoLado && figura !== undefined && !figura.lateral && !figura.alterna;
}

export function espejoLateral(
	figura: Figura | undefined,
	segundoLado: boolean,
	cuadro: string,
): string | undefined {
	if (!segundoLado || !figura?.lateral) return undefined;
	const [vx, , ancho] = cuadro.split(/\s+/).map(Number);
	return `translate(${2 * vx! + ancho!} 0) scale(-1 1)`;
}
