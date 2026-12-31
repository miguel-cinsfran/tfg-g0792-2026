// Semana natural desde la primera sesión: la primera cuenta como
// "Semana 1" (no 0). Vive fuera del componente para poder testearla
// sin montar Svelte y para que el `ahora` sea un argumento explícito
// (regla del proyecto: no Date.now() en lógica testeable).
import { DIA_MS } from '$lib/motor/dias';

export function numeroSemana(primeraSesionMs: number, ahora: number): number {
	return Math.floor((ahora - primeraSesionMs) / (7 * DIA_MS)) + 1;
}
