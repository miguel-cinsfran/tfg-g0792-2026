// Utilidades mínimas de texto para la UI.

// Para etiquetas del catálogo (patrones, niveles) que están en
// minúscula porque suelen ir en medio de una frase: cuando abren una
// línea o un título, se capitaliza la primera letra.
export function capitalizar(texto: string): string {
	return texto.charAt(0).toUpperCase() + texto.slice(1);
}
