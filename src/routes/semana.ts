// Semana natural desde la primera sesión: la primera cuenta como
// "Semana 1" (no 0). Vive fuera del componente para poder testearla
// sin montar Svelte y para que el `ahora` sea un argumento explícito
// (regla del proyecto: no Date.now() en lógica testeable).
export function numeroSemana(primeraSesionMs: number, ahora: number): number {
	return Math.floor((ahora - primeraSesionMs) / (7 * 86_400_000)) + 1;
}
