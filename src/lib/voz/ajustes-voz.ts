import {
	guardarInterruptor,
	guardarNivel,
	guardarTexto,
	leerInterruptor,
	leerNivel,
	leerTexto
} from '$lib/preferencias/guardadas';

const CLAVE_ACTIVADA = 'voz-activada';
const CLAVE_VELOCIDAD = 'voz-velocidad';
const CLAVE_VOLUMEN = 'voz-volumen';

// Ninguna velocidad baja de 1: las frases están medidas para entrar
// entre dos repeticiones.
export const VELOCIDADES_VOZ = [1, 1.3, 1.6] as const;

export function vozActivada(): boolean {
	return leerInterruptor(CLAVE_ACTIVADA, true);
}

export function establecerVozActivada(activada: boolean): void {
	guardarInterruptor(CLAVE_ACTIVADA, activada);
}

export function velocidadVoz(): number {
	const crudo = leerTexto(CLAVE_VELOCIDAD);
	if (crudo === null) return VELOCIDADES_VOZ[0];
	const valor = Number(crudo);
	if (!(VELOCIDADES_VOZ as readonly number[]).includes(valor)) return VELOCIDADES_VOZ[0];
	return valor;
}

export function establecerVelocidadVoz(valor: number): void {
	if (!(VELOCIDADES_VOZ as readonly number[]).includes(valor)) return;
	guardarTexto(CLAVE_VELOCIDAD, String(valor));
}

export function volumenVoz(): number {
	return leerNivel(CLAVE_VOLUMEN, 1);
}

export function establecerVolumenVoz(valor: number): number {
	return guardarNivel(CLAVE_VOLUMEN, valor);
}
