// Estado de la página al salir de un recorrido por una excepción. La captura
// va a la carpeta temporal del sistema y su ruta se imprime para poder mirarla.
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export async function diagnosticar(pagina, nombre) {
	const url = pagina.url();
	const titulo = await pagina.locator('h1').first().textContent({ timeout: 1000 }).catch(() => null);
	const dialogos = await pagina.getByRole('dialog').count().catch(() => 0);
	const ruta = join(tmpdir(), `kinalan-${nombre}-${process.pid}-${Date.now()}.png`);
	let captura = 'no se pudo guardar';
	try {
		await pagina.screenshot({ path: ruta, timeout: 5000 });
		captura = ruta;
	} catch {
		// Con la página cerrada o navegando sigue sirviendo el estado impreso.
	}
	console.error(`DIAGNOSTICO  ${nombre}: url ${url}`);
	console.error(`DIAGNOSTICO  ${nombre}: h1 "${titulo?.trim() ?? ''}"`);
	console.error(`DIAGNOSTICO  ${nombre}: diálogo ${dialogos > 0 ? 'abierto' : 'cerrado'}`);
	console.error(`DIAGNOSTICO  ${nombre}: captura ${captura}`);
}
