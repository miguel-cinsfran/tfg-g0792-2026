import { avisar } from '$lib/a11y/avisar.svelte';
import { anunciarAssertive } from '$lib/a11y/live-region';
import { textoDeError } from '$lib/errores/texto';
import { manejarExportar as manejarExportarArchivo } from '$lib/importar/compartir';
import { exportarDatos } from '$lib/importar/importar';

let exportando = false;

export async function exportarConAviso(
	codigoRespaldo: string,
	mensajeCopia: string
): Promise<string | null> {
	if (exportando) return null;
	exportando = true;
	try {
		const datos = await exportarDatos();
		const json = JSON.stringify(datos, null, 2);
		// APK abre el sheet de share con el archivo adjunto,
		// navegador descarga el blob.
		await manejarExportarArchivo(json, datos.perfil?.nombre ?? 'usuario', Date.now());
		avisar(mensajeCopia, 'exito');
		return null;
	} catch (e) {
		const mensaje = textoDeError(e, codigoRespaldo);
		anunciarAssertive(mensaje);
		return mensaje;
	} finally {
		exportando = false;
	}
}
