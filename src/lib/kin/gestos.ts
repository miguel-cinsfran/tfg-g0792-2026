// Qué gestos tiene Kin, cómo se anuncian y cuándo deben callar.

import {
	CALI_PIE_ANTEOJOS_ID, CALI_PIE_CINTURA_ID, CALI_PIE_ESTIRAR_ID,
	CALI_PIE_GOLPE_ID, CALI_PIE_MARCHA_ID, CALI_PIE_MIRAR_ID, CALI_PIE_MUSCULOS_ID,
	CALI_PIE_OREJA_ID, CALI_PIE_PESO_ID, CALI_PIE_PUNTAS_ID, CALI_PIE_RESPIRAR_ID,
	CALI_PIE_RITMO_ID, CALI_PIE_RODILLA_ID, CALI_PIE_SALTITOS_ID, CALI_PIE_SALUDAR_ID,
	CALI_PIE_SENTADILLA_ID, CALI_PIE_VINCHA_ID,
	CALI_SENTADO_ANTEOJOS_ID, CALI_SENTADO_ATRAS_ID, CALI_SENTADO_DOBLA_ID,
	CALI_SENTADO_ESTIRAR_ID, CALI_SENTADO_FRENTE_ID, CALI_SENTADO_MIRAR_ID,
	CALI_SENTADO_MOVER_PIES_ID, CALI_SENTADO_PIES_ID, CALI_SENTADO_RESPIRAR_ID,
	CALI_SENTADO_RITMO_ID, CALI_SENTADO_RODILLAS_ID, CALI_SENTADO_SALUDAR_ID,
	CALI_SENTADO_VINCHA_ID,
} from '$lib/figuras/poses-cali';
import { guardarInterruptor, leerInterruptor } from '$lib/preferencias/guardadas';

export const CLAVE_ANUNCIAR_GESTOS = 'kin-anunciar-gestos';
export const ESPERA_ENTRE_ANUNCIOS_MS = 30_000;

export type Gesto =
	| 'anteojos' | 'mirar' | 'estirar' | 'respirar'
	| 'peso' | 'saludar' | 'musculos'
	| 'vincha' | 'rodilla' | 'puntas' | 'sentadilla' | 'ritmo'
	| 'cintura' | 'golpe' | 'saltitos' | 'oreja' | 'marcha'
	| 'pies' | 'rodillas' | 'frente' | 'dobla' | 'moverPies' | 'atras';

const TIPO_POR_ID: Record<string, Gesto> = {
	[CALI_PIE_ANTEOJOS_ID]: 'anteojos',
	[CALI_PIE_MIRAR_ID]: 'mirar',
	[CALI_PIE_ESTIRAR_ID]: 'estirar',
	[CALI_PIE_RESPIRAR_ID]: 'respirar',
	[CALI_PIE_PESO_ID]: 'peso',
	[CALI_PIE_SALUDAR_ID]: 'saludar',
	[CALI_PIE_MUSCULOS_ID]: 'musculos',
	[CALI_PIE_VINCHA_ID]: 'vincha',
	[CALI_PIE_RODILLA_ID]: 'rodilla',
	[CALI_PIE_PUNTAS_ID]: 'puntas',
	[CALI_PIE_SENTADILLA_ID]: 'sentadilla',
	[CALI_PIE_RITMO_ID]: 'ritmo',
	[CALI_PIE_CINTURA_ID]: 'cintura',
	[CALI_PIE_GOLPE_ID]: 'golpe',
	[CALI_PIE_SALTITOS_ID]: 'saltitos',
	[CALI_PIE_OREJA_ID]: 'oreja',
	[CALI_PIE_MARCHA_ID]: 'marcha',
	[CALI_SENTADO_ANTEOJOS_ID]: 'anteojos',
	[CALI_SENTADO_MIRAR_ID]: 'mirar',
	[CALI_SENTADO_ESTIRAR_ID]: 'estirar',
	[CALI_SENTADO_RESPIRAR_ID]: 'respirar',
	[CALI_SENTADO_VINCHA_ID]: 'vincha',
	[CALI_SENTADO_PIES_ID]: 'pies',
	[CALI_SENTADO_RODILLAS_ID]: 'rodillas',
	[CALI_SENTADO_RITMO_ID]: 'ritmo',
	[CALI_SENTADO_FRENTE_ID]: 'frente',
	[CALI_SENTADO_DOBLA_ID]: 'dobla',
	[CALI_SENTADO_MOVER_PIES_ID]: 'moverPies',
	[CALI_SENTADO_SALUDAR_ID]: 'saludar',
	[CALI_SENTADO_ATRAS_ID]: 'atras',
};

export function gestoDeId(id: string): Gesto | null {
	return TIPO_POR_ID[id] ?? null;
}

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
	return leerInterruptor(CLAVE_ANUNCIAR_GESTOS, true);
}

export function establecerAnunciosDeGestos(activado: boolean): void {
	guardarInterruptor(CLAVE_ANUNCIAR_GESTOS, activado);
}

export function puedeAnunciarGesto(ahora: number, ultimo: number | null): boolean {
	return ultimo === null || ahora - ultimo >= ESPERA_ENTRE_ANUNCIOS_MS;
}
