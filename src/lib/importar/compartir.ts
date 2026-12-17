// Lógica de exportación como archivo. Módulo puro en su mayor parte: arma
// el nombre del archivo y expone dos funciones para las dos ramas
// (nativa / navegador). El handler de Configuración las orquesta.
//
// Nombre: `calistenia-{nombre}-{YYYY-MM-DD}.json`, fecha UTC, `ahora`
// por argumento para tests deterministas. El reporte usa el mismo camino
// con extensión .txt y tipo text/plain.

import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

function fechaDelNombre(ahora: number): string {
	const fecha = new Date(ahora);
	const yyyy = fecha.getUTCFullYear().toString().padStart(4, '0');
	const mm = (fecha.getUTCMonth() + 1).toString().padStart(2, '0');
	const dd = fecha.getUTCDate().toString().padStart(2, '0');
	return `${yyyy}-${mm}-${dd}`;
}

function slugNombre(nombre: string): string {
	const sinAcentos = nombre
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '');
	const limpio = sinAcentos
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
	return limpio === '' ? 'usuario' : limpio.slice(0, 30);
}

export function nombreArchivoExportacion(
	nombrePerfil: string,
	ahora: number
): string {
	return `calistenia-${slugNombre(nombrePerfil)}-${fechaDelNombre(ahora)}.json`;
}

export function nombreArchivoReporte(ahora: number): string {
	return `calistenia-reporte-${fechaDelNombre(ahora)}.txt`;
}

// Android rechaza con "Share canceled" y la Web Share API con AbortError
// cuando la persona cierra el menú sin elegir destino.
export function esCancelacion(e: unknown): boolean {
	if (typeof e !== 'object' || e === null) return false;
	const err = e as { message?: unknown; name?: unknown };
	return err.message === 'Share canceled' || err.name === 'AbortError';
}

// Rama APK: escribe a Directory.Cache (puede limpiarse en low memory,
// fine para un export) y comparte la URI con @capacitor/share. El usuario
// lo recibe como adjunto, no como texto pegado.
// Rama navegador: descarga como blob.
async function compartirArchivo(
	contenido: string,
	nombreArchivo: string,
	tipo: string
): Promise<void> {
	if (Capacitor.isNativePlatform()) {
		const resultado = await Filesystem.writeFile({
			path: nombreArchivo,
			data: contenido,
			directory: Directory.Cache,
			encoding: Encoding.UTF8
		});
		await Share.share({
			title: nombreArchivo,
			url: resultado.uri,
			text: ''
		});
	} else {
		descargarComoBlob(contenido, nombreArchivo, tipo);
	}
}

export async function compartirComoArchivo(
	json: string,
	nombrePerfil: string,
	ahora: number
): Promise<void> {
	await compartirArchivo(json, nombreArchivoExportacion(nombrePerfil, ahora), 'application/json');
}

export function descargarComoBlob(
	contenido: string,
	nombreArchivo: string,
	tipo = 'application/json'
): void {
	const blob = new Blob([contenido], { type: tipo });
	const url = URL.createObjectURL(blob);
	const enlace = document.createElement('a');
	enlace.href = url;
	enlace.download = nombreArchivo;
	enlace.click();
	URL.revokeObjectURL(url);
}

// Comparte el reporte como archivo de texto. Cancelar el menú no es un
// fallo y no se avisa: la persona sigue con el texto en pantalla.
export async function manejarCompartirReporte(
	texto: string,
	ahora: number
): Promise<void> {
	try {
		await compartirArchivo(texto, nombreArchivoReporte(ahora), 'text/plain');
	} catch (e) {
		if (esCancelacion(e)) return;
		throw e;
	}
}

// Detecta plataforma y delega. Permanece acá para que el handler de la
// UI sea un one-liner.
export async function manejarExportar(
	json: string,
	nombrePerfil: string,
	ahora: number
): Promise<void> {
	await compartirComoArchivo(json, nombrePerfil, ahora);
}
