// Qué gestos tiene Kin, cómo se anuncian y cuándo deben callar.

import {
	CALI_PIE_ANTEOJOS_ID, CALI_PIE_ESTIRAR_ID, CALI_PIE_MIRAR_ID,
	CALI_PIE_MUSCULOS_ID, CALI_PIE_PESO_ID, CALI_PIE_RESPIRAR_ID,
	CALI_PIE_SALUDAR_ID, CALI_SENTADO_ANTEOJOS_ID, CALI_SENTADO_ESTIRAR_ID,
	CALI_SENTADO_MIRAR_ID, CALI_SENTADO_RESPIRAR_ID,
} from '$lib/figuras/poses-cali';
import { guardarInterruptor, leerInterruptor } from '$lib/preferencias/guardadas';

export const CLAVE_ANUNCIAR_GESTOS = 'kin-anunciar-gestos';
export const ESPERA_ENTRE_ANUNCIOS_MS = 30_000;

export type Gesto =
	| 'anteojos' | 'mirar' | 'estirar' | 'respirar'
	| 'peso' | 'saludar' | 'musculos';

const TIPO_POR_ID: Record<string, Gesto> = {
	[CALI_PIE_ANTEOJOS_ID]: 'anteojos',
	[CALI_PIE_MIRAR_ID]: 'mirar',
	[CALI_PIE_ESTIRAR_ID]: 'estirar',
	[CALI_PIE_RESPIRAR_ID]: 'respirar',
	[CALI_PIE_PESO_ID]: 'peso',
	[CALI_PIE_SALUDAR_ID]: 'saludar',
	[CALI_PIE_MUSCULOS_ID]: 'musculos',
	[CALI_SENTADO_ANTEOJOS_ID]: 'anteojos',
	[CALI_SENTADO_MIRAR_ID]: 'mirar',
	[CALI_SENTADO_ESTIRAR_ID]: 'estirar',
	[CALI_SENTADO_RESPIRAR_ID]: 'respirar',
};

export function gestoDeId(id: string): Gesto | null {
	return TIPO_POR_ID[id] ?? null;
}

export function anunciosDeGestosActivados(): boolean {
	return leerInterruptor(CLAVE_ANUNCIAR_GESTOS, true);
}

export function establecerAnunciosDeGestos(activado: boolean): void {
	guardarInterruptor(CLAVE_ANUNCIAR_GESTOS, activado);
}

export function puedeAnunciarGesto(ahora: number, ultimo: number | null): boolean {
	return ultimo === null || ahora - ultimo >= ESPERA_ENTRE_ANUNCIOS_MS;
}
