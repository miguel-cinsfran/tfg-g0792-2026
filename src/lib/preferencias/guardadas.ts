// Preferencias sueltas del dispositivo en localStorage. Sin almacenamiento
// (navegación privada o WebView sin storage), leer devuelve el valor de
// fábrica o null y guardar no hace nada: ninguna función de este módulo lanza.

import { acotar } from '$lib/a11y/volumen';

export function leerTexto(clave: string): string | null {
	try {
		return localStorage.getItem(clave);
	} catch {
		return null;
	}
}

export function guardarTexto(clave: string, valor: string): void {
	try {
		localStorage.setItem(clave, valor);
	} catch {
		// Sin persistencia la preferencia no sobrevive al cierre.
	}
}

export function borrarTexto(clave: string): void {
	try {
		localStorage.removeItem(clave);
	} catch {
		// Sin persistencia no hay nada que borrar.
	}
}

export function leerInterruptor(clave: string, deFabrica: boolean): boolean {
	const crudo = leerTexto(clave);
	if (crudo === null) return deFabrica;
	return deFabrica ? crudo !== '0' : crudo === '1';
}

export function guardarInterruptor(clave: string, encendido: boolean): void {
	guardarTexto(clave, encendido ? '1' : '0');
}

export function leerNivel(clave: string, deFabrica: number): number {
	const crudo = leerTexto(clave);
	if (crudo === null) return deFabrica;
	const nivel = Number(crudo);
	if (!Number.isFinite(nivel)) return deFabrica;
	return acotar(nivel, 0, 1);
}

export function guardarNivel(clave: string, nivel: number): number {
	const acotado = acotar(nivel, 0, 1);
	guardarTexto(clave, String(acotado));
	return acotado;
}
