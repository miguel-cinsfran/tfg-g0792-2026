// Recuerda que se acaba de cerrar una serie, para que el descanso pueda
// dibujar el estallido sin demorar su cuenta ni el cambio de fase.

const VENTANA_MS = 1500;

let marca: number | null = null;

export function marcarSerieCerrada(ahora: number): void {
	marca = ahora;
}

export function tomarSerieCerrada(ahora: number): boolean {
	if (marca === null) return false;
	const dentroDeLaVentana = ahora - marca < VENTANA_MS;
	marca = null;
	return dentroDeLaVentana;
}
