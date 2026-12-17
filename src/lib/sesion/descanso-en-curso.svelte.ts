// Cuenta del descanso en curso, fuera del Temporizador: sobrevive al
// desmontaje mientras se corrige, se reporta dolor o se confirma el final.
// La pausa de la persona y la de una ventana son estados distintos.

type DescansoGuardado = { restantes: number; corridos: number };

let descansoEnPausa = $state(false);
let descansoEnVentana = $state(false);
let descansoGuardado: DescansoGuardado | null = null;

export function ponerEnPausa(): void {
	descansoEnPausa = true;
}

export function quitarPausa(): void {
	descansoEnPausa = false;
}

export function pausarPorVentana(): void {
	descansoEnVentana = true;
}

export function reanudarPorVentana(): void {
	descansoEnVentana = false;
}

export function enPausa(): boolean {
	return descansoEnPausa || descansoEnVentana;
}

export function enPausaPorPersona(): boolean {
	return descansoEnPausa;
}

export function leer(): DescansoGuardado | null {
	return descansoGuardado;
}

export function guardar(restantes: number, corridos: number): void {
	descansoGuardado = { restantes, corridos };
}

export function soltar(): void {
	descansoEnVentana = false;
	descansoGuardado = null;
}

export function reiniciar(): void {
	descansoEnPausa = false;
	descansoEnVentana = false;
	descansoGuardado = null;
}
