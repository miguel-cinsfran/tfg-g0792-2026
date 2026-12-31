// Store reactivo de sesión en curso. Estado privado con $state,
// transiciones puras que delegan al motor. Sin clase, sin setters
// directos. Cero lógica de negocio aquí.

import { crearEstadoInicial, cancelarSesionEnCurso, cerrarSesionEnCurso, anotarAvance } from '$lib/motor/cierre';
import { aplicarSerieCompletada, pasarSiguienteEjercicio, omitirEjercicio as omitirEjercicioMotor, corregirUltimaSerie as corregirUltimaSerieMotor } from '$lib/motor/serie';
import { registrarZonasDolor, corregirZonasDolor, aplicarSustitucion } from '$lib/motor/dolor';
import type { Sustituto } from '$lib/motor/dolor';
import { cambiarPorHoy as cambiarPorHoyMotor } from '$lib/motor/cambio-de-hoy';
import { cerrarSesion } from '$lib/db/sesiones';
import { guardarSesionEnCurso, borrarSesionEnCurso } from '$lib/db/sesion-en-curso';
import { obtenerEstadosTodos } from '$lib/db/estado';
import type {
	DecisionSesion, EjercicioPlanificado, EstadoEjercicio, Objetivo, TipoSesion,
	SesionEnCurso, SesionCompletada, VueltaAplicada, Zona,
} from '$lib/motor/schema';

let estado = $state<SesionEnCurso | null>(null);

const SIN_SESION = 'No hay sesión activa';

// Respaldo tras cada transición: fire-and-forget y best-effort (nunca
// lanza). Snapshot porque a IndexedDB no viajan proxies de Svelte 5.
function respaldar(ahora: number): void {
	if (estado === null) return;
	estado = anotarAvance(estado, ahora);
	void guardarSesionEnCurso($state.snapshot(estado) as SesionEnCurso, ahora);
}

export function obtenerSesion(): SesionEnCurso | null {
	return estado;
}

export function comenzar(
	plan: EjercicioPlanificado[],
	tipo: TipoSesion,
	ahora: number,
	decisiones?: DecisionSesion[],
	vuelta?: VueltaAplicada | null,
): void {
	estado = crearEstadoInicial(plan, tipo, ahora, decisiones, vuelta);
	respaldar(ahora);
}

// Reanudación: vuelve a memoria un respaldo leído por la pantalla de
// sesión. No re-respalda: ya está guardado.
export function restaurar(sesion: SesionEnCurso): void {
	estado = sesion;
}

export function completarSerie(reps: number, rir: number | null, ahora: number): void {
	if (estado === null) throw new Error(SIN_SESION);
	estado = aplicarSerieCompletada(estado, reps, rir, ahora);
	respaldar(ahora);
}

export function siguienteEjercicio(ahora: number): void {
	if (estado === null) throw new Error(SIN_SESION);
	estado = pasarSiguienteEjercicio(estado, ahora);
	respaldar(ahora);
}

// Omitir el ejercicio en curso lo saca del orden y deja los índices en la
// serie que devuelve el motor.
export function omitirEjercicio(ahora: number): void {
	if (estado === null) throw new Error(SIN_SESION);
	estado = omitirEjercicioMotor(estado, ahora);
	respaldar(ahora);
}

// Corrige la cantidad de la última serie ya registrada (caso común: el
// usuario hizo distinto del objetivo y lo arregla desde el descanso).
// `rir_declarado` queda intacto: la corrección es de cantidad, no de esfuerzo.
export function corregirUltimaSerie(reps: number, ahora: number): void {
	if (estado === null) throw new Error(SIN_SESION);
	estado = corregirUltimaSerieMotor(estado, reps, ahora);
	respaldar(ahora);
}

export function registrarDolor(zonas: Zona[], ahora: number, desdeDescanso = false): void {
	if (estado === null) throw new Error(SIN_SESION);
	estado = registrarZonasDolor(estado, zonas, desdeDescanso);
	respaldar(ahora);
}

// Segunda confirmación del mismo reporte de dolor ("Revisar mis zonas"):
// corrige lo que ese reporte había marcado en vez de acumular (que
// conservaría las zonas quitadas).
export function corregirDolor(
	zonasPrevias: Zona[],
	zonas: Zona[],
	ahora: number,
	desdeDescanso = false,
): void {
	if (estado === null) throw new Error(SIN_SESION);
	estado = corregirZonasDolor(estado, zonasPrevias, zonas, desdeDescanso);
	respaldar(ahora);
}

export function sustituir(
	sustituto: Sustituto,
	estados: EstadoEjercicio[],
	objetivo: Objetivo,
	ahora: number,
): void {
	if (estado === null) throw new Error(SIN_SESION);
	estado = aplicarSustitucion(estado, sustituto, estados, objetivo, ahora);
	respaldar(ahora);
}

export function cambiarPorHoy(
	sustituto: Sustituto,
	estados: EstadoEjercicio[],
	objetivo: Objetivo,
	ahora: number,
): void {
	if (estado === null) throw new Error(SIN_SESION);
	estado = cambiarPorHoyMotor(estado, sustituto, estados, objetivo, ahora);
	respaldar(ahora);
}

export function cancelar(ahora: number): void {
	if (estado === null) throw new Error(SIN_SESION);
	estado = cancelarSesionEnCurso(estado, ahora);
	respaldar(ahora);
}

export function descartar(): void {
	estado = null;
	void borrarSesionEnCurso();
}

export async function cerrar(ahora: number): Promise<SesionCompletada> {
	if (estado === null) throw new Error(SIN_SESION);
	// Snapshot: el estado es un proxy reactivo profundo e IndexedDB no
	// clona proxies (DataCloneError en el put).
	const plano = $state.snapshot(estado) as SesionEnCurso;
	const estadosPrevios = await obtenerEstadosTodos();
	const resultado = cerrarSesionEnCurso(plano, estadosPrevios, ahora);
	await cerrarSesion(resultado.sesion, resultado.estados, ahora);
	estado = null;
	return resultado.sesion;
}