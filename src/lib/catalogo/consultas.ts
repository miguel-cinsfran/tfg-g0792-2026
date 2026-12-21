import { obtenerCatalogo } from './estado';
import type { EjercicioValidado } from './schema';

export function obtenerEjercicio(id: string): EjercicioValidado | undefined {
	return obtenerCatalogo().find((e) => e.id === id);
}