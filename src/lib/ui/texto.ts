// Utilidades mínimas de texto para la UI.

// Para etiquetas del catálogo (patrones, niveles) que están en
// minúscula porque suelen ir en medio de una frase: cuando abren una
// línea o un título, se capitaliza la primera letra.
export function capitalizar(texto: string): string {
	return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function conNombre(nombre: string | null | undefined): string {
	const limpio = nombre?.trim() ?? '';
	return limpio === '' ? '' : `, ${limpio}`;
}

export function enMinuscula(texto: string): string {
	return texto.charAt(0).toLowerCase() + texto.slice(1);
}

// Parte una frase de dato en el primer dos puntos para que el texto visible
// salga de la misma frase que oye el lector.
export function partirDato(texto: string): { nombre: string; valor: string } {
	const separacion = texto.indexOf(':');
	if (separacion === -1) return { nombre: '', valor: texto };
	return {
		nombre: texto.slice(0, separacion).trim(),
		valor: capitalizar(texto.slice(separacion + 1).trim()),
	};
}
