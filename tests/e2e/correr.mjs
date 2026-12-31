// Levanta la vista previa de la app construida, corre los recorridos de
// flujo-completo.mjs y consejos.mjs y apaga el servidor. Sale con un código
// distinto de 0 si falla cualquiera de los dos.
//
// El recorrido va como proceso hijo y no como import: así también corre solo
// con node, para el teléfono. El hijo se lanza con spawn y no con spawnSync,
// porque un proceso bloqueado no atiende las peticiones del servidor de Vite
// que vive en el mismo proceso.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
const RECORRIDO = fileURLToPath(new URL('./flujo-completo.mjs', import.meta.url));
const CONSEJOS = fileURLToPath(new URL('./consejos.mjs', import.meta.url));
const PAGINA = fileURLToPath(new URL('./pagina-actualizar.mjs', import.meta.url));

function correrGuion(ruta) {
	return new Promise((resolver, rechazar) => {
		const proceso = spawn(process.execPath, [ruta], { cwd: RAIZ, stdio: 'inherit' });
		proceso.on('error', rechazar);
		proceso.on('exit', (codigo) => resolver(codigo ?? 1));
	});
}

const servidor = await preview({ root: RAIZ, preview: { port: 4173, strictPort: true } });
let codigo;
try {
	const app = await correrGuion(RECORRIDO);
	const consejos = await correrGuion(CONSEJOS);
	const pagina = await correrGuion(PAGINA);
	codigo = app || consejos || pagina;
} finally {
	// Se apaga aunque el recorrido falle: el puerto no puede quedar tomado.
	await servidor.close();
}
process.exitCode = codigo;
