// Consultas reactivas de la UI: centralizan el wiring de liveQuery y el
// mapeo de error que cada ruta repetía a mano. Sin runes: cada
// consumidor conserva su $effect y la función de desuscripción (ADR-0006).
import { liveQuery } from 'dexie';
import { obtenerPerfil } from './perfil';
import { obtenerEstadosTodos, obtenerEstadosBloqueados } from './estado';
import { obtenerHistorial } from './sesiones';
import { obtenerHistorialDolor } from './dolor';
import { textoDeError } from '$lib/errores/texto';
import type {
	Perfil,
	EstadoEjercicio,
	RegistroDolor,
	SesionCompletada,
} from '$lib/motor/schema';

type AlFallar = (mensaje: string, error: unknown) => void;

function suscribir<T>(
	leer: () => Promise<T>,
	alRecibir: (valor: T) => void,
	alFallar: AlFallar,
): () => void {
	const sub = liveQuery(leer).subscribe({
		next: (valor) => alRecibir(valor),
		error: (error) => alFallar(textoDeError(error, 'ERR-DB-READ'), error),
	});
	return () => sub.unsubscribe();
}

export function suscribirPerfil(
	alRecibir: (perfil: Perfil | null) => void,
	alFallar: AlFallar,
): () => void {
	return suscribir(obtenerPerfil, (valor) => alRecibir(valor ?? null), alFallar);
}

export function suscribirEstados(
	alRecibir: (estados: EstadoEjercicio[]) => void,
	alFallar: AlFallar,
): () => void {
	return suscribir(obtenerEstadosTodos, alRecibir, alFallar);
}

export function suscribirBloqueados(
	alRecibir: (bloqueados: EstadoEjercicio[]) => void,
	alFallar: AlFallar,
): () => void {
	return suscribir(obtenerEstadosBloqueados, alRecibir, alFallar);
}

export function suscribirHistorial(
	alRecibir: (historial: SesionCompletada[]) => void,
	alFallar: AlFallar,
): () => void {
	return suscribir(obtenerHistorial, alRecibir, alFallar);
}

export function suscribirHistorialDolor(
	alRecibir: (registros: RegistroDolor[]) => void,
	alFallar: AlFallar,
): () => void {
	return suscribir(obtenerHistorialDolor, alRecibir, alFallar);
}
