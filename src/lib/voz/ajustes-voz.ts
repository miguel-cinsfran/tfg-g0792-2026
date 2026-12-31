import { AJUSTES } from '$lib/preferencias/ajustes';

// Ninguna velocidad baja de 1: las frases están medidas para entrar
// entre dos repeticiones.
export const VELOCIDADES_VOZ = [1, 1.3, 1.6] as const;

export function vozActivada(): boolean {
	return AJUSTES.vozSesion.activada.leer();
}

export function establecerVozActivada(activada: boolean): void {
	AJUSTES.vozSesion.activada.guardar(activada);
}

export function velocidadVoz(): number {
	const crudo = AJUSTES.vozSesion.velocidad.leer();
	if (crudo === null) return VELOCIDADES_VOZ[0];
	const valor = Number(crudo);
	if (!(VELOCIDADES_VOZ as readonly number[]).includes(valor)) return VELOCIDADES_VOZ[0];
	return valor;
}

export function establecerVelocidadVoz(valor: number): void {
	if (!(VELOCIDADES_VOZ as readonly number[]).includes(valor)) return;
	AJUSTES.vozSesion.velocidad.guardar(String(valor));
}

export function volumenVoz(): number {
	return AJUSTES.vozSesion.volumen.leer();
}

export function establecerVolumenVoz(valor: number): number {
	return AJUSTES.vozSesion.volumen.guardar(valor);
}
