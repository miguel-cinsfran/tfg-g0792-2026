// Qué gestos tiene Kin, cómo se anuncian y cuándo deben callar.

import {
	KIN_PIE_ANTEOJOS_ID, KIN_PIE_CINTURA_ID, KIN_PIE_ESTIRAR_ID,
	KIN_PIE_GOLPE_ID, KIN_PIE_MARCHA_ID, KIN_PIE_MIRAR_ID, KIN_PIE_MUSCULOS_ID,
	KIN_PIE_OREJA_ID, KIN_PIE_PESO_ID, KIN_PIE_PUNTAS_ID, KIN_PIE_RESPIRAR_ID,
	KIN_PIE_RITMO_ID, KIN_PIE_RODILLA_ID, KIN_PIE_SALTITOS_ID, KIN_PIE_SALUDAR_ID,
	KIN_PIE_SENTADILLA_ID, KIN_PIE_VINCHA_ID,
	KIN_SENTADO_ANTEOJOS_ID, KIN_SENTADO_ATRAS_ID, KIN_SENTADO_DOBLA_ID,
	KIN_SENTADO_ESTIRAR_ID, KIN_SENTADO_FRENTE_ID, KIN_SENTADO_MIRAR_ID,
	KIN_SENTADO_MOVER_PIES_ID, KIN_SENTADO_PIES_ID, KIN_SENTADO_RESPIRAR_ID,
	KIN_SENTADO_RITMO_ID, KIN_SENTADO_RODILLAS_ID, KIN_SENTADO_SALUDAR_ID,
	KIN_SENTADO_VINCHA_ID,
} from '$lib/figuras/poses-kin';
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
	[KIN_PIE_ANTEOJOS_ID]: 'anteojos',
	[KIN_PIE_MIRAR_ID]: 'mirar',
	[KIN_PIE_ESTIRAR_ID]: 'estirar',
	[KIN_PIE_RESPIRAR_ID]: 'respirar',
	[KIN_PIE_PESO_ID]: 'peso',
	[KIN_PIE_SALUDAR_ID]: 'saludar',
	[KIN_PIE_MUSCULOS_ID]: 'musculos',
	[KIN_PIE_VINCHA_ID]: 'vincha',
	[KIN_PIE_RODILLA_ID]: 'rodilla',
	[KIN_PIE_PUNTAS_ID]: 'puntas',
	[KIN_PIE_SENTADILLA_ID]: 'sentadilla',
	[KIN_PIE_RITMO_ID]: 'ritmo',
	[KIN_PIE_CINTURA_ID]: 'cintura',
	[KIN_PIE_GOLPE_ID]: 'golpe',
	[KIN_PIE_SALTITOS_ID]: 'saltitos',
	[KIN_PIE_OREJA_ID]: 'oreja',
	[KIN_PIE_MARCHA_ID]: 'marcha',
	[KIN_SENTADO_ANTEOJOS_ID]: 'anteojos',
	[KIN_SENTADO_MIRAR_ID]: 'mirar',
	[KIN_SENTADO_ESTIRAR_ID]: 'estirar',
	[KIN_SENTADO_RESPIRAR_ID]: 'respirar',
	[KIN_SENTADO_VINCHA_ID]: 'vincha',
	[KIN_SENTADO_PIES_ID]: 'pies',
	[KIN_SENTADO_RODILLAS_ID]: 'rodillas',
	[KIN_SENTADO_RITMO_ID]: 'ritmo',
	[KIN_SENTADO_FRENTE_ID]: 'frente',
	[KIN_SENTADO_DOBLA_ID]: 'dobla',
	[KIN_SENTADO_MOVER_PIES_ID]: 'moverPies',
	[KIN_SENTADO_SALUDAR_ID]: 'saludar',
	[KIN_SENTADO_ATRAS_ID]: 'atras',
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
