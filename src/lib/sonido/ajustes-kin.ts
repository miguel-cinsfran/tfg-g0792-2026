// Ajustes propios de la voz de Kin, independientes de los efectos.
import { AJUSTES } from '$lib/preferencias/ajustes';

export function vozKinActivada(): boolean {
	return AJUSTES.vozKin.activada.leer();
}

export function establecerVozKin(activada: boolean): void {
	AJUSTES.vozKin.activada.guardar(activada);
}

export function volumenVozKin(): number {
	return AJUSTES.vozKin.volumen.leer();
}

export function establecerVolumenVozKin(v: number): void {
	AJUSTES.vozKin.volumen.guardar(v);
}
