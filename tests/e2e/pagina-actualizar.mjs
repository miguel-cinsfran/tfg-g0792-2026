// Recorrido de la página de actualizaciones con un servidor local y la
// respuesta de GitHub interceptada: ninguna consulta sale a la red. Comprueba
// los estados de la página, el foco al reintentar y el cambio de fragmento.
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const LOCAL = new URL('../../pagina-actualizar/', import.meta.url);
const PUBLICO = new URL('../../docs/', import.meta.url);
const RAIZ = existsSync(LOCAL) ? LOCAL : PUBLICO;
const PUERTO = 4174;
const BASE = `http://localhost:${PUERTO}/`;
const URL_API = 'https://api.github.com/repos/miguel-cinsfran/tfg-g0792-2026/releases/latest';
const APK = 'https://github.com/miguel-cinsfran/tfg-g0792-2026/releases/download/v0.14.0/app-release.apk';
const CABECERAS = { 'access-control-allow-origin': '*', 'cache-control': 'no-store' };
const AXE = readFileSync(new URL('../../node_modules/axe-core/axe.min.js', import.meta.url), 'utf-8');

const TIPOS = {
	'index.html': 'text/html; charset=utf-8',
	'version.js': 'text/javascript; charset=utf-8',
	'estilo.css': 'text/css; charset=utf-8',
	'icono.png': 'image/png',
	'atkinson-hyperlegible-next-latin.woff2': 'font/woff2',
};

const servidor = createServer((peticion, respuesta) => {
	const nombre = (peticion.url ?? '/').split('#')[0].split('?')[0].replace(/^\//, '') || 'index.html';
	try {
		const cuerpo = readFileSync(new URL(nombre, RAIZ));
		respuesta.writeHead(200, { 'content-type': TIPOS[nombre] ?? 'application/octet-stream' });
		respuesta.end(cuerpo);
	} catch {
		respuesta.writeHead(404);
		respuesta.end();
	}
});
await new Promise((resolver) => servidor.listen(PUERTO, resolver));

const pasos = [];
function ok(mensaje) {
	pasos.push(mensaje);
	console.log(`OK  ${mensaje}`);
}
function fallo(mensaje) {
	console.error(`FALLO  ${mensaje}`);
	process.exitCode = 1;
}

const navegador = await chromium.launch();
const pagina = await navegador.newPage();
pagina.setDefaultTimeout(8000);
await pagina.route(URL_API, (ruta) => ruta.abort());

function contestar(tag, estado = 200, datos = {}) {
	return (ruta) =>
		ruta.fulfill({
			status: estado,
			contentType: 'application/json',
			headers: CABECERAS,
			body: JSON.stringify({
				tag_name: tag,
				assets: [
					{ name: 'otro.txt', browser_download_url: 'https://ejemplo.test/otro.txt' },
					{ name: 'app-release.apk', browser_download_url: APK, size: 2456789 },
				],
				...datos,
			}),
		});
}

async function ponerRespuesta(manejador) {
	await pagina.unroute(URL_API);
	await pagina.route(URL_API, manejador);
}

let navegaciones = 0;
async function abrir(hash = '#0.12.0') {
	navegaciones += 1;
	await pagina.goto(BASE + `?n=${navegaciones}` + hash);
	await pagina.waitForFunction(() => {
		const texto = document.querySelector('#resultado')?.textContent ?? '';
		return !texto.includes('Buscando');
	});
}

async function resultado() {
	return (await pagina.locator('#resultado').textContent())?.trim() ?? '';
}

async function detalle() {
	return (await pagina.locator('#detalle').textContent())?.trim() ?? '';
}

async function foco() {
	return pagina.evaluate(() => document.activeElement?.id || document.activeElement?.tagName.toLowerCase() || '');
}

async function violaciones() {
	await pagina.addScriptTag({ content: AXE });
	return pagina.evaluate(async () => {
		const informe = await window.axe.run(document, {
			runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
		});
		return informe.violations.map((v) => `${v.id} en ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
	});
}

async function desborde() {
	return pagina.evaluate(() =>
		document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

try {
	await ponerRespuesta(contestar('v0.14.0'));
	await abrir();
	if ((await resultado()) === 'Actualización disponible: versión 0.14.0.' &&
		(await detalle()) === 'Versión instalada: 0.12.0.')
		ok('con versión nueva dice cuál hay y cuál tienes');
	else fallo(`con versión nueva dijo "${await resultado()}" / "${await detalle()}"`);
	if ((await pagina.locator('#descargar').textContent())?.trim() === 'Descargar la versión 0.14.0' &&
		(await pagina.locator('#descargar').getAttribute('href')) === APK &&
		await pagina.locator('#instalar').isVisible())
		ok('ofrece el instalable con las instrucciones');
	else fallo('no ofrece el instalable con las instrucciones');
	if ((await pagina.locator('#archivo').textContent())?.trim() ===
		'Archivo APK de 2,5 MB. Requiere Android 7.0 o versiones posteriores.')
		ok('el tamaño del APK sale de la respuesta');
	else fallo(`el tamaño dijo "${(await pagina.locator('#archivo').textContent())?.trim()}"`);

	await ponerRespuesta(contestar('v0.12.0'));
	await abrir();
	if ((await resultado()) === 'La app está actualizada.' &&
		(await detalle()) === 'Versión instalada: 0.12.0.')
		ok('con la última instalada lo dice');
	else fallo(`con la última instalada dijo "${await resultado()}" / "${await detalle()}"`);
	if (await pagina.locator('#descarga').isHidden()) ok('sin versión nueva no ofrece descarga');
	else fallo('ofrece descarga aunque ya tengas la última');

	await ponerRespuesta(contestar('v0.14.0'));
	await abrir('');
	if ((await resultado()) === 'Versión más reciente: 0.14.0.')
		ok('sin versión en el fragmento dice cuál es la más reciente');
	else fallo(`sin versión en el fragmento dijo "${await resultado()}"`);

	await ponerRespuesta(contestar('v0.14.0', 404));
	await abrir();
	if ((await resultado()) === 'Todavía no hay versiones disponibles.')
		ok('sin versiones publicadas lo dice');
	else fallo(`sin versiones publicadas dijo "${await resultado()}"`);

	await ponerRespuesta(contestar('v0.14.0', 200, { assets: [] }));
	await abrir();
	if ((await resultado()) === 'Todavía no hay versiones disponibles.' &&
		await pagina.locator('#descarga').isHidden())
		ok('sin APK lo dice y no ofrece descarga');
	else fallo('sin APK no mostró el aviso o ofreció descarga');

	await ponerRespuesta((ruta) => ruta.abort());
	await abrir();
	if (
		(await resultado()) === 'No se pudo buscar actualizaciones. Comprueba la conexión a internet.' &&
		(await pagina.locator('#reintentar').isVisible()) &&
		(await pagina.locator('#todas').getAttribute('href')) ===
			'https://github.com/miguel-cinsfran/tfg-g0792-2026/releases'
	) ok('sin red lo dice y deja el enlace a todas las versiones');
	else fallo('sin red no mostró el aviso y el enlace');
	if ((await foco()) === 'body') ok('la primera carga no mueve el foco');
	else fallo(`la primera carga dejó el foco en "${await foco()}"`);

	let intentos = 0;
	await ponerRespuesta((ruta) => {
		intentos += 1;
		if (intentos === 1) return ruta.abort();
		return contestar('v0.14.0')(ruta);
	});
	await abrir();
	await pagina.locator('#reintentar').click();
	await pagina.waitForFunction(() => (document.querySelector('#resultado')?.textContent ?? '').includes('Actualización disponible'));
	if ((await foco()) === 'descargar') ok('reintento con éxito deja el foco en el enlace de descarga');
	else fallo(`reintento con éxito dejó el foco en "${await foco()}"`);

	intentos = 0;
	await ponerRespuesta((ruta) => {
		intentos += 1;
		if (intentos === 1) return ruta.abort();
		return contestar('v0.12.0')(ruta);
	});
	await abrir();
	await pagina.locator('#reintentar').click();
	await pagina.waitForFunction(() => (document.querySelector('#resultado')?.textContent ?? '').includes('La app está actualizada'));
	if ((await foco()) === 'resultado') ok('reintento sin descarga deja el foco en el resultado');
	else fallo(`reintento sin descarga dejó el foco en "${await foco()}"`);

	await ponerRespuesta((ruta) => ruta.abort());
	await abrir();
	await pagina.locator('#reintentar').click();
	await pagina.waitForFunction(() => document.querySelector('#resultado')?.textContent?.includes('No se pudo'));
	if ((await foco()) === 'reintentar') ok('si vuelve a fallar el foco sigue en el botón');
	else fallo(`al volver a fallar el foco quedó en "${await foco()}"`);

	await ponerRespuesta(contestar('v0.14.0'));
	await abrir();
	const antes = await detalle();
	await pagina.evaluate(() => {
		location.hash = '#0.13.0';
	});
	await pagina.waitForFunction(() => (document.querySelector('#detalle')?.textContent ?? '').includes('0.13.0'), undefined, { timeout: 4000 }).catch(() => {});
	if ((await detalle()) !== antes && (await detalle()).includes('Versión instalada: 0.13.0.'))
		ok('cambiar el fragmento vuelve a consultar sin recargar la página');
	else fallo('cambiar el fragmento no volvió a consultar');

	let peticion = 0;
	await ponerRespuesta(async (ruta) => {
		peticion += 1;
		if (peticion === 1) {
			await new Promise((resolver) => setTimeout(resolver, 900));
			return contestar('v0.14.0')(ruta);
		}
		return contestar('v0.15.0')(ruta);
	});
	navegaciones += 1;
	await pagina.goto(BASE + `?n=${navegaciones}` + '#0.12.0');
	await pagina.evaluate(() => {
		location.hash = '#0.12.1';
	});
	await pagina.waitForFunction(() => (document.querySelector('#resultado')?.textContent ?? '').includes('0.15.0'), undefined, { timeout: 4000 }).catch(() => {});
	await pagina.waitForTimeout(1100);
	if ((await resultado()).includes('0.15.0')) ok('una respuesta vieja no pisa a la última consulta');
	else fallo(`la respuesta vieja pisó a la última: "${await resultado()}"`);

	await ponerRespuesta(contestar('v0.14.0', 200, {
		body: '- <img src=x onerror=alert(1)> Texto visible\n- Segunda novedad',
	}));
	await abrir();
	const items = await pagina.locator('#novedades-lista li').allTextContents();
	const imagenes = await pagina.locator('#novedades-lista img').count();
	if (items[0] === '<img src=x onerror=alert(1)> Texto visible' && imagenes === 0)
		ok('las novedades con HTML salen como texto');
	else fallo(`las novedades con HTML no salieron como texto: "${items[0]}", ${imagenes} imágenes`);
	if ((await pagina.locator('#novedades h2').textContent())?.trim() === 'Novedades de la versión 0.14.0' &&
		items.length === 2)
		ok('el título de novedades nombra la versión publicada');
	else fallo('el título de novedades no nombra la versión publicada');

	await ponerRespuesta(contestar('v0.14.0', 200, {
		body: Array.from({ length: 12 }, (_, i) => `- Novedad ${i + 1}`).join('\n'),
	}));
	await abrir();
	if ((await pagina.locator('#novedades-lista li').count()) === 10)
		ok('las novedades se cortan en diez');
	else fallo('las novedades no se cortan en diez');

	await ponerRespuesta(contestar('v0.12.0', 200, { body: '- Mejora' }));
	await abrir();
	if (await pagina.locator('#novedades').isVisible())
		ok('las novedades también se muestran cuando la app está actualizada');
	else fallo('las novedades no se muestran cuando la app está actualizada');

	await ponerRespuesta(contestar('v0.14.0'));
	await abrir();
	if (await pagina.locator('#novedades').isHidden()) ok('sin cuerpo no aparece la sección de novedades');
	else fallo('aparece la sección de novedades sin cuerpo');

	await ponerRespuesta(contestar('v0.14.0', 200, {
		assets: [{ name: 'app-release.apk', browser_download_url: APK }],
	}));
	await abrir();
	if ((await pagina.locator('#archivo').textContent())?.trim() ===
		'Archivo APK. Requiere Android 7.0 o versiones posteriores.')
		ok('sin tamaño válido el archivo no da cifras');
	else fallo(`sin tamaño válido dijo "${(await pagina.locator('#archivo').textContent())?.trim()}"`);

	const aspectos = [
		['claro', { colorScheme: 'light', contrast: 'no-preference' }],
		['oscuro', { colorScheme: 'dark', contrast: 'no-preference' }],
		['contraste alto', { colorScheme: 'light', contrast: 'more' }],
	];
	for (const [nombre, media] of aspectos) {
		await pagina.emulateMedia(media);
		await ponerRespuesta(contestar('v0.14.0', 200, { body: '- Mejora' }));
		await abrir();
		const hallazgos = await violaciones();
		if (hallazgos.length === 0) ok(`axe sin violaciones A/AA en ${nombre}`);
		else fallo(`axe en ${nombre}: ${hallazgos.join(' | ')}`);
	}

	await pagina.emulateMedia({ colorScheme: 'light', contrast: 'no-preference' });
	await pagina.setViewportSize({ width: 320, height: 720 });
	await ponerRespuesta(contestar('v0.14.0', 200, { body: '- Mejora' }));
	await abrir();
	const estrecho = await desborde();
	if (estrecho <= 0) ok('sin desborde horizontal a 320 px');
	else fallo(`desborde horizontal de ${estrecho} px a 320 px`);
	await pagina.addStyleTag({ content: 'html { font-size: 200%; }' });
	const agrandado = await desborde();
	if (agrandado <= 0) ok('sin desborde horizontal con la letra al 200 %');
	else fallo(`desborde horizontal de ${agrandado} px con la letra al 200 %`);
} finally {
	await navegador.close();
	await new Promise((resolver) => servidor.close(resolver));
}

console.log(`\n${pasos.length} verificaciones OK${process.exitCode ? ' (CON FALLOS)' : ', sin fallos'}`);
