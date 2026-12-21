// Qué se guarda cuando alguien reporta dolor. La pantalla solo llama;
// el anuncio, el sonido y la fase siguen en +page.svelte.
import { obtenerEstadosTodos, bloquearEjercicio, ampliarBloqueo } from '$lib/db/estado';
import { registrarDolor, corregirDolor } from '$lib/stores/sesion.svelte';
import { buscarSustituto } from '$lib/motor/dolor';
import type { PerfilParaSustituto, Sustituto } from '$lib/motor/dolor';
import type {
	Ejercicio,
	EjercicioPlanificado,
	EstadoEjercicio,
	Zona,
} from '$lib/motor/schema';

export type ResultadoReporte = 'nuevo' | 'corregido' | 'igual';

// Compara conjuntos de zonas sin importar el orden de marcado.
export function mismasZonas(a: Zona[], b: Zona[]): boolean {
	if (a.length !== b.length) return false;
	return a.every((z) => b.includes(z));
}

// registrar -> bloquear -> buscar sustituto, en ese orden. El bloqueo
// va antes para que una recarga en el peor momento no pierda el bloqueo.
export async function registrarReporte(
	ejercicioId: string,
	zonas: Zona[],
	zonasYaBloqueadas: Zona[],
	ahora: number,
	desdeDescanso = false,
): Promise<ResultadoReporte> {
	if (zonasYaBloqueadas.length === 0) {
		registrarDolor([...zonas], ahora, desdeDescanso);
		await bloquearEjercicio(ejercicioId, [...zonas], ahora);
		return 'nuevo';
	}
	if (!mismasZonas(zonasYaBloqueadas, zonas)) {
		// Segunda confirmación tras "Revisar mis zonas": la guarda
		// anti-duplicado no puede saltarse el registro, tiene que
		// corregirlo. corregirDolor quita las zonas que el reporte
		// ya no confirma y agrega las nuevas; no toca las de
		// reportes anteriores.
		await ampliarBloqueo(ejercicioId, [...zonas], ahora);
		corregirDolor(zonasYaBloqueadas, [...zonas], ahora, desdeDescanso);
		return 'corregido';
	}
	return 'igual';
}

export async function buscarSustitutoDelReporte(
	ejercicio: Ejercicio,
	zonas: Zona[],
	catalogo: Ejercicio[],
	perfil: PerfilParaSustituto,
	plan: readonly EjercicioPlanificado[],
): Promise<{ sustituto: Sustituto | null; estados: EstadoEjercicio[] }> {
	const estados = await obtenerEstadosTodos();
	const sustituto = buscarSustituto(ejercicio, [...zonas], catalogo, estados, perfil, plan);
	return { sustituto, estados };
}
