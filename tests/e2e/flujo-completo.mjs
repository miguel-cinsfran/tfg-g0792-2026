// Recorrido de punta a punta sobre la app construida: registro inicial, tres
// sesiones (con la reanudación tras recargar y el chequeo de la semana
// siguiente), Perfil, Configuración y Ayuda.
//
// Con `npm run e2e` (tests/e2e/correr.mjs) se construye la app, se levanta
// su vista previa en http://localhost:4173 y se corre este archivo. Sin
// eso, `node tests/e2e/flujo-completo.mjs` desde app/ espera que ya haya
// un servidor en ese puerto.
import { readdirSync, readFileSync } from 'node:fs';
import { chromium, _android } from 'playwright-core';
import { diagnosticar } from './diagnostico.mjs';

// Con SMOKE_CDP (p. ej. http://localhost:9222, tras `adb forward` al socket
// webview_devtools_remote_<pid>) el recorrido corre dentro de la WebView del
// teléfono. Hace falta un APK con webContentsDebuggingEnabled, y BORRA los
// datos de la app: respaldar antes.
// Con SMOKE_ANDROID=<paquete> (y SMOKE_ANDROID_SERIE si adb ve más de un
// aparato) entra por la API de Android de Playwright. Desde la versión 1.65,
// connectOverCDP manda una orden de descargas que la WebView rechaza
// (Browser.setDownloadBehavior), por eso no se usa en ese caso.
const ANDROID = process.env.SMOKE_ANDROID ?? '';
const CDP = process.env.SMOKE_CDP ?? (ANDROID ? 'android' : '');
const BASE = CDP ? 'https://localhost' : 'http://localhost:4173';

// Los botones se buscan por el nombre que anuncia el lector de pantalla. Ese
// texto cambia, así que se declara aquí y se comprueba contra los mensajes de
// la app antes de abrir el navegador: si uno cambió, el error lo nombra.
const TEXTOS = {
	empezarEntrenamiento: 'Iniciar entrenamiento',
	temaAyuda: 'Dolor y ejercicios en pausa',
	fraseTemaAyuda: 'Detente ante un dolor agudo.',
	terminarSerie: 'Finalizar serie',
	empezarSostener: 'Iniciar',
	saltarDescanso: 'Omitir descanso',
	corregirCantidad: 'Corregir cantidad',
	aceptarYContinuar: 'Aceptar y continuar',
	casillaAvisoMedico: 'He leído y entiendo el aviso médico.',
	dolorSinMarcar: 'Si no tienes dolor, continúa sin marcar ninguna zona.',
	empezarAContar: 'Iniciar',
	detenerCronometro: 'Detener',
	empezarPrimerEntrenamiento: 'Iniciar mi primer entrenamiento',
	paginaBienvenida1: '¡Te doy la bienvenida a Kinalan!',
	paginaBienvenida2: 'Primero quiero conocerte.',
	siguienteBienvenida: 'Siguiente',
	empezarBienvenida: 'Empezar',
	comoSeHace: 'Cómo se hace',
	volverAlInicio: 'Volver al inicio',
	volverAtras: 'Atrás',
	continuar: 'Continuar',
	avisoRevision: 'Hoy corresponde la revisión semanal.',
	seguirDondeEstabas: 'Reanudar sesión',
	seccionComprobacion: 'Cómo comprobar la postura',
	filaDias: 'Días por semana',
	tusDatos: 'Copia y borrado de datos',
	entrenamiento: 'Entrenamiento',
	datosLocales: 'Los datos se guardan solo en el teléfono',
	actualizarTitulo: 'Buscar actualizaciones',
	reportarTitulo: 'Reportar un problema',
	reportarFila: 'Incluye los últimos errores de la app',
	encabezadoReporte: 'Contenido del reporte',
	autoria: 'Desarrollada por Miguel Ángel Insfrán Caballero',
};

{
	// Los textos viven en varios archivos de mensajes/ (ui.ts arma M con
	// uno por área): se busca en todos.
	const carpeta = new URL('../../src/lib/mensajes/', import.meta.url);
	const fuente = readdirSync(carpeta)
		.filter((n) => n.endsWith('.ts') && !n.endsWith('.test.ts'))
		.map((n) => readFileSync(new URL(n, carpeta), 'utf8'))
		.join('\n');
	// Se busca el texto, no el literal entero entre comillas: algunas
	// entradas son fragmentos de una frase larga que se usan para
	// comprobar visibilidad por subcadena.
	const perdidos = Object.entries(TEXTOS).filter(([, v]) => !fuente.includes(v));
	if (perdidos.length) {
		console.error('FALLO  el recorrido espera textos que ya no están en src/lib/mensajes/:');
		for (const [k, v] of perdidos) console.error(`         ${k}: "${v}"`);
		console.error('       Actualízalos en TEXTOS: cambió el texto de la app.');
		process.exit(1);
	}
}

const pasos = [];
function ok(msg) { pasos.push(`OK  ${msg}`); console.log(`OK  ${msg}`); }
function fallo(msg) { console.error(`FALLO  ${msg}`); process.exitCode = 1; }

async function webviewAndroid() {
	const serie = process.env.SMOKE_ANDROID_SERIE;
	const aparatos = await _android.devices();
	const aparato = serie ? aparatos.find((a) => a.serial() === serie) : aparatos[0];
	const webview = await aparato.webView({ pkg: ANDROID });
	return { cerrar: () => aparato.close(), page: await webview.page() };
}

const android = ANDROID ? await webviewAndroid() : null;
const browser = android
	? { close: android.cerrar }
	: CDP
		? await chromium.connectOverCDP(CDP)
		: await chromium.launch();
const page = android
	? android.page
	: CDP
		? browser.contexts()[0].pages().find((p) => p.url().startsWith(BASE))
		: await browser.newPage();
if (CDP) {
	// Playwright emula prefers-color-scheme: light al conectarse; sin
	// esto la app cree que el teléfono está en claro.
	await page.emulateMedia({ colorScheme: null, reducedMotion: null });
	// Mismo punto de partida que un perfil nuevo del navegador.
	await page.evaluate(async () => {
		localStorage.clear();
		await new Promise((ok) => {
			const r = indexedDB.deleteDatabase('calistenia');
			r.onsuccess = r.onerror = r.onblocked = ok;
		});
	});
}
page.setDefaultTimeout(8000);

// Con lector de pantalla, la pausa entre acciones deja terminar cada frase:
// sin ella, cada acción corta la anterior y la transcripción cambia de una
// corrida a otra.
const PAUSA_MS = Number(process.env.SMOKE_PAUSA_MS ?? 0);
async function pausa() {
	if (PAUSA_MS > 0) await page.waitForTimeout(PAUSA_MS);
}

async function visible(texto) {
	return await page.getByText(texto, { exact: false }).first().isVisible().catch(() => false);
}
// La app cuenta como uno dos toques en el mismo lugar en menos de medio segundo.
let ultimoClic = 0;
async function clickBoton(nombre, exacto = false, timeout) {
	await pausa();
	const falta = 550 - (Date.now() - ultimoClic);
	if (falta > 0) await page.waitForTimeout(falta);
	await tocarBoton(nombre, exacto, timeout);
	ultimoClic = Date.now();
}

async function tocarBoton(nombre, exacto, timeout) {
	const boton = page.getByRole('button', { name: nombre, exact: exacto }).first();
	// En el teléfono, Playwright deja el botón pegado arriba, bajo la
	// franja opaca de la barra de estado, y el clic lo recibe la franja.
	// Y el teclado en pantalla, abierto por el último fill, se come la
	// mitad del alto: se cierra antes, como haría la persona.
	if (CDP) {
		await page.evaluate(() => document.activeElement?.blur());
		await page.waitForTimeout(400);
		await boton.evaluate((b) => b.scrollIntoView({ block: 'center' })).catch(() => {});
		// Por CDP, el clic de Playwright sobre la barra fija del pie a veces
		// no llega nunca aunque un toque real funciona (comprobado con adb
		// input tap). Ahí se cae a un clic directo y se avisa: que nada tape
		// el botón lo comprueba el recorrido en navegador.
		try {
			await boton.click({ timeout: 4000 });
		} catch {
			console.log(`AVISO  clic directo en "${nombre}" (el de Playwright no llegó por CDP)`);
			await boton.evaluate((b) => b.click());
		}
		return;
	}
	await boton.click({ timeout });
}
async function cerrarDialogo() {
	for (const nombre of ['Volver', 'Cerrar']) {
		const b = page.getByRole('button', { name: nombre, exact: true }).first();
		if (await b.isVisible().catch(() => false)) {
			await clickBoton(nombre, true);
			return;
		}
	}
	await pausa();
	await page.keyboard.press('Escape');
}
async function h1() {
	return (await page.locator('h1').first().textContent())?.trim() ?? '';
}

// El modo automático corre la sesión en tiempo real; aquí se avanza a mano.
await page.addInitScript(() => localStorage.setItem('modo-sesion', 'manual'));

try {
// ---------- Onboarding (orden flexible: se decide por el h1) ----------
await page.goto(BASE + '/');
for (let i = 0; i < 20; i++) {
	await page.waitForTimeout(400);
	const titulo = await h1();
	if (page.url().includes('/onboarding/bienvenida')) {
		if (!(await visible(TEXTOS.paginaBienvenida1))) fallo('la bienvenida no muestra la primera página');
		await clickBoton(TEXTOS.siguienteBienvenida, true);
		await page.waitForTimeout(300);
		if (!(await visible(TEXTOS.paginaBienvenida2))) fallo('la bienvenida no muestra la segunda página');
		await clickBoton(TEXTOS.empezarBienvenida, true);
		await page.waitForTimeout(500);
		ok('bienvenida leída en dos páginas, de «Siguiente» a «Empezar»');
		continue;
	}
	if (titulo.includes('Antes de empezar') || titulo.includes('Aviso médico')) {
		await pausa();
		await page.getByRole('checkbox', { name: TEXTOS.casillaAvisoMedico, exact: true }).first().check();
		await clickBoton(TEXTOS.aceptarYContinuar);
	} else if (titulo.includes('Tus datos')) {
		await pausa();
		await page.fill('#nombre', 'Prueba');
		await pausa();
		await page.fill('#edad', '30');
		await pausa();
		await page.fill('#peso', '70');
		await pausa();
		await page.fill('#altura', '175');
		await clickBoton('Continuar');
	} else if (titulo.includes('Tu objetivo')) {
		// Los grupos de opciones son componentes: se elige por rol, no por el
		// id de cada opción.
		// Se elige por nombre y no por posición: el plan que se comprueba más
		// abajo (5 ejercicios) depende de fuerza + 3 días + 45 minutos.
		await pausa();
		await page.getByRole('radio', { name: /Fuerza|Levantar más peso/ }).first().check();
		await clickBoton('Continuar');
	} else if (titulo.includes('disponibilidad')) {
		await pausa();
		await page.locator('#grupo-dias').getByRole('radio', { name: /3 días/ }).first().check();
		await pausa();
		await page.locator('#grupo-duracion').getByRole('radio', { name: /45 min/ }).first().check();
		await clickBoton('Continuar');
	} else if (titulo.includes('dolor previo') || titulo.includes('Zonas con dolor')) {
		// Sin casilla «Ninguna»: Continuar queda activo y el texto guía dice qué hacer.
		if (await visible(TEXTOS.dolorSinMarcar)) ok('onboarding de dolor sin fricción (texto guía, sin «Ninguna»)');
		else fallo('falta el texto guía en el onboarding de dolor');
		await clickBoton('Continuar');
	} else if (titulo.includes('Equipamiento') || titulo.includes('Equipo disponible')) {
		await pausa();
		await page.locator('#grupo-equipamiento input[type="radio"]').first().check();
		await clickBoton('Continuar');
	} else if (titulo.includes('Evaluación')) {
		// Encabezados de la evaluación: cada movimiento explica sus errores comunes.
		if (!(await visible('Errores comunes'))) fallo(`sin encabezado "Errores comunes" en ${titulo}`);
		if (titulo.includes('plancha')) {
			// Cuenta atrás de 5 s para ponerse en posición, y después 3
			// segundos reales de conteo.
			await clickBoton(TEXTOS.empezarAContar);
			await page.waitForTimeout(5000 + 3200);
			await clickBoton(TEXTOS.detenerCronometro);
			const valor = await page.inputValue('#segundos-input');
			if (Number(valor) >= 3) ok(`cronómetro de plancha vuelca ${valor} segundos al campo`);
			else fallo(`cronómetro no volcó segundos (campo: "${valor}")`);
		} else {
			await pausa();
			await page.fill('#reps-input', '12');
		}
		await clickBoton('Continuar');
	} else if (titulo.includes('resumen') || titulo.includes('Tu resumen')) {
		// Los consejos se apagan en el alta: el recorrido no abre diálogos.
		await pausa();
		await page.locator('#consejos-de-kin').getByRole('radio', { name: 'No' }).first().check();
		// El botón se busca por su nombre: el encabezado tiene una flecha de
		// volver que también es un botón, y no es la que abre la sesión.
		await clickBoton(TEXTOS.empezarPrimerEntrenamiento);
		await page.waitForTimeout(800);
		if (page.url().includes('/sesion')) break;
	} else if (titulo.includes('Calistenia') || (await visible(TEXTOS.empezarEntrenamiento))) {
		break;
	}
}
if (page.url().includes('/sesion')) ok('onboarding completo: el resumen abre la primera sesión');
else fallo(`el resumen no abrió la sesión (h1: "${await h1()}")`);

// ---------- Sesión 1: la primera de la vida, sin chequeo ----------
if (await visible(TEXTOS.avisoRevision))
	fallo('la primera sesión de la vida no debía ser de chequeo (recién evaluado)');
else ok('primera sesión de la vida sin aviso de chequeo');

// La sesión abre directamente en el primer ejercicio: el calentamiento solo
// ocupa tiempo del presupuesto del motor. Lo que se comprueba es que la
// descripción del movimiento esté bajo demanda.
if (await visible(TEXTOS.comoSeHace)) ok('descripción del movimiento bajo demanda');
else fallo('falta el botón de descripción del movimiento');
await clickBoton(TEXTOS.comoSeHace);
await page.waitForTimeout(300);
if (await visible(TEXTOS.seccionComprobacion)) ok('el modal del movimiento abre con secciones');
else fallo('el modal del movimiento no muestra sus secciones');
// El diálogo tiene dos salidas con nombres distintos, a propósito, para que
// el lector las distinga: «Cerrar» en el encabezado y «Volver» en el pie.
// No todos los diálogos traen el pie, así que se usa la que esté.
await cerrarDialogo();
await page.waitForTimeout(500);
if (await visible('Ejercicio 1 de')) ok('avance global visible (Ejercicio 1 de N)');
else fallo('falta el avance global en la pantalla de ejercicio');
// Con fuerza y 45 minutos, el presupuesto de tiempo recorta el cuerpo
// completo de 6 a 5 ejercicios (sale el de prioridad baja; estimación
// 2380 s <= 2700 s). El tamaño exacto del plan no se comprueba aquí: depende
// del nivel que salga de la evaluación, y este recorrido carga respuestas de
// relleno. El recorte por presupuesto tiene sus pruebas en generador.test.ts,
// con entradas controladas. Aquí importa que el plan exista y se pueda recorrer.
{
	const real = (await page.locator('body').textContent())?.match(/Ejercicio 1 de (\d+)/)?.[1] ?? '?';
	if (real !== '?' && Number(real) > 0) ok(`plan generado y navegable (${real} ejercicios)`);
	else fallo('no se pudo leer el avance global del plan');
}
if (await visible('Finaliza la serie cuando creas que podrías hacer')) ok('objetivo en lenguaje natural, sin sigla RIR');
const conRIR = await visible('RIR');
if (conRIR) fallo('la sigla RIR sigue visible en la pantalla de ejercicio');

// ---------- Una serie, y recarga a mitad de sesión ----------
async function resolverPantalla() {
	// devuelve true si la sesión terminó
	// Durante la preparación de una serie por repeticiones no hay botón de
	// avance: se espera a que termine la cuenta o a que aparezca otra acción.
	for (let esperado = 0; esperado < 20_000 && await visible('Preparación'); esperado += 500) {
		if (await visible('Sesión completada')) break;
		if (await page.getByRole('button', { name: TEXTOS.terminarSerie }).first().isVisible().catch(() => false)) break;
		if (await page.getByRole('button', { name: TEXTOS.empezarSostener }).first().isVisible().catch(() => false)) break;
		if (await visible('Registrado:')) break;
		if (await page.getByRole('button', { name: TEXTOS.saltarDescanso }).first().isVisible().catch(() => false)) break;
		await page.waitForTimeout(500);
	}
	if (await visible('Sesión completada')) return true;
	if (await page.getByRole('button', { name: TEXTOS.terminarSerie }).first().isVisible().catch(() => false)) {
		// La fase puede cambiar sola entre mirar y tocar: si el botón ya no
		// está, se devuelve false y el bucle vuelve a mirar.
		try {
			await clickBoton(TEXTOS.terminarSerie, false, 1000);
		} catch {
			return false;
		}
	} else if (await page.getByRole('button', { name: TEXTOS.empezarSostener }).first().isVisible().catch(() => false)) {
		// En el sostener de la sesión el final es automático: solo hay
		// «Iniciar». El «Detener» es del cronómetro de la evaluación, que es
		// otra pantalla. Se espera a que el temporizador termine solo.
		try {
			await clickBoton(TEXTOS.empezarSostener, false, 1000);
		} catch {
			return false;
		}
		await page.waitForTimeout(2000);
	} else if (await visible('Registrado:')) {
		// Post-serie de confirmación, no formulario.
		const pregunta = page.locator('input[name^="esfuerzo-"][value="1"]');
		if (await pregunta.isVisible().catch(() => false)) { await pausa(); await pregunta.check(); }
		try {
			await clickBoton('Continuar', false, 1000);
		} catch {
			return false;
		}
	} else if (await page.getByRole('button', { name: TEXTOS.saltarDescanso }).first().isVisible().catch(() => false)) {
		try {
			await clickBoton(TEXTOS.saltarDescanso, false, 1000);
		} catch {
			return false;
		}
	}
	await page.waitForTimeout(250);
	return false;
}

// completar la primera serie entera
await resolverPantalla();
// La confirmación de esfuerzo solo aparece en la última serie de un ejercicio
// dentro de una sesión de chequeo. Esta sesión no lo es, así que no se
// alcanza; la confirmación se comprueba en la tercera sesión.
if (await visible('Registrado:'))
	fallo('apareció la post-serie en una sesión que no es de revisión');
else ok('sin post-serie en una sesión que no es de revisión');
await resolverPantalla(); // continuar (o pregunta)
// Recargar a mitad de sesión y volver a Inicio: el botón ofrece reanudar
// y abre directo el ejercicio en curso, sin pantalla intermedia.
await page.reload();
await page.waitForTimeout(900);
await page.goto(BASE + '/');
await page.waitForTimeout(1500);
if (await visible(TEXTOS.seguirDondeEstabas)) {
	ok('tras recargar, Inicio ofrece reanudar la sesión');
	await clickBoton(TEXTOS.seguirDondeEstabas);
	await page.waitForTimeout(500);
	if (await visible('Ejercicio')) ok('reanuda directo en el ejercicio en curso');
	else fallo('reanudar no abrió el ejercicio en curso');
} else {
	fallo('tras recargar Inicio NO ofreció reanudar (respaldo de sesión)');
}

// ---------- Completar la sesión entera ----------
let esfuerzosVistos = 0;
for (let i = 0; i < 400; i++) {
	if (await visible('habrías podido')) esfuerzosVistos++;
	if (await resolverPantalla()) break;
}
if (await visible('Sesión completada')) ok('sesión completa cerrada');
else fallo('la sesión no llegó al cierre en 400 pasos');
if (esfuerzosVistos > 0) fallo(`apareció la pregunta de esfuerzo en ${esfuerzosVistos} pantallas (la sesión 1 no es de chequeo)`);
else ok('sin pregunta de esfuerzo en toda la sesión (no es de chequeo)');
// En la pantalla de cierre la única acción es «Continuar»: no hay flecha de
// volver ni «Volver al inicio», para que no haya dos controles con el mismo
// destino.
await clickBoton(TEXTOS.continuar);
await page.waitForTimeout(900);

// ---------- Sesión 2: misma semana, sin chequeo ni respaldo ----------
await clickBoton(TEXTOS.empezarEntrenamiento);
await page.waitForTimeout(900);
if (await visible('Tienes una sesión sin terminar')) fallo('ofrece reanudar una sesión ya cerrada');
if (await visible('Ejercicio 1 de')) ok('segunda sesión genera plan nuevo');
if (await visible(TEXTOS.avisoRevision)) fallo('la segunda sesión de la semana no debía ser de chequeo');
else ok('segunda sesión sin pregunta de chequeo (misma semana)');

// ---------- Perfil, Configuración y Ayuda ----------
// Un enlace directo a /config redirige a Inicio; se entra por la pestaña,
// como lo haría el usuario.
await page.goto(BASE + '/');
await page.waitForTimeout(1200);
// Las pestañas no son role=tab: ese rol sobre un enlace rompe la lectura en
// TalkBack, así que son botones con aria-label y aria-roledescription. Se las
// busca por su nombre accesible.
await clickBoton('Perfil');
await page.waitForTimeout(800);
if ((await h1()) === 'Perfil') ok('la pestaña Perfil abre la pantalla Perfil');
else fallo(`/config no muestra h1 Perfil (h1: "${await h1()}")`);
const filasPerfil = await page.locator('.grupo-filas > button.fila-configuracion').evaluateAll(
	(nodos) => nodos.map((n) => n.getAttribute('aria-label')),
);
if (
	filasPerfil.length === 7 &&
	filasPerfil[0]?.startsWith('Datos personales:') &&
	filasPerfil[2]?.startsWith('Objetivo:') &&
	filasPerfil[3] === 'Días por semana: 3' &&
	filasPerfil[4] === 'Duración: hasta 45 minutos' &&
	filasPerfil[5]?.startsWith('Equipo:') &&
	filasPerfil[6]?.startsWith('Dolor:')
) ok('Perfil muestra las siete filas en orden con sus valores');
else fallo(`Perfil no muestra las siete filas (${filasPerfil.join(' | ')})`);
await clickBoton('Configuración');
await page.waitForTimeout(500);
// Configuración reúne solo los ajustes de la app.
const categorias = await page.locator('button.fila-configuracion, a.fila-configuracion').evaluateAll(
	(nodos) => nodos.map((n) => n.getAttribute('aria-label') ?? n.textContent?.trim()),
);
if (
	categorias.length === 8 &&
	categorias.some((c) => c?.startsWith(TEXTOS.entrenamiento)) &&
	categorias.some((c) => c?.startsWith(TEXTOS.tusDatos)) &&
	!categorias.some((c) => c?.includes('Tu plan')) &&
	!categorias.some((c) => c?.startsWith('Dolor:'))
) ok('Configuración muestra sus ocho categorías');
else fallo(`Configuración no muestra las categorías (h1: "${await h1()}")`);
await clickBoton(TEXTOS.entrenamiento);
await page.waitForTimeout(600);
if ((await h1()) === TEXTOS.entrenamiento && await visible('Modo de la sesión'))
	ok('Entrenamiento muestra el modo y los tiempos');
else fallo(`Entrenamiento no muestra sus filas (h1: "${await h1()}")`);
await clickBoton(TEXTOS.volverAtras);
await page.waitForTimeout(600);
// «Copia y borrado de datos» dice que los datos no salen del teléfono.
await clickBoton(TEXTOS.tusDatos);
await page.waitForTimeout(600);
if ((await h1()) === TEXTOS.tusDatos && (await visible(TEXTOS.datosLocales)))
	ok('Copia y borrado de datos dice que los datos no salen del teléfono');
else fallo(`Copia y borrado de datos no explica la privacidad (h1: "${await h1()}")`);
await clickBoton(TEXTOS.volverAtras);
await page.waitForTimeout(600);

// «Buscar actualizaciones» es un enlace con la versión detrás de #. El
// recorrido solo inspecciona el enlace: no sale a la red.
const enlaceActualizar = page.getByRole('link', { name: TEXTOS.actualizarTitulo });
if (
	(await enlaceActualizar.count()) === 1 &&
	/#\d+\.\d+\.\d+$/.test((await enlaceActualizar.getAttribute('href')) ?? '')
) ok('Configuración abre la página de actualizaciones con la versión en el enlace');
else fallo('el enlace de actualizaciones no lleva la versión instalada');

// «Reportar un problema» se busca ahora en Configuración y vuelve a ella.
await clickBoton(TEXTOS.reportarFila);
await page.waitForTimeout(700);
const focoReportar = await page.evaluate(() => document.activeElement?.tagName === 'H1');
if ((await h1()) === TEXTOS.reportarTitulo && focoReportar)
	ok('la pantalla de reporte abre con el foco en el título');
else fallo(`el reporte no abrió con el foco en el título (h1: "${await h1()}")`);
if (await visible(TEXTOS.encabezadoReporte) && await visible('Kinalan'))
	ok('el reporte muestra el texto completo antes de compartir');
else fallo('el reporte no muestra el texto completo');
await clickBoton(TEXTOS.volverAtras);
await page.waitForTimeout(600);
const focoConfiguracion = await page.evaluate(() => document.activeElement?.tagName === 'H1');
if ((await h1()) === 'Configuración' && focoConfiguracion)
	ok('Atrás vuelve de reporte a Configuración con el foco en el título');
else fallo(`Atrás desde reporte no volvió a Configuración (h1: "${await h1()}")`);
if (!(await visible('Acerca de'))) ok('«Acerca de» ya no está en Configuración');
else fallo('«Acerca de» sigue en Configuración');
// La ayuda se abre desde la última fila de Configuración, como lo
// haría el usuario, y no por URL. Así se prueba también la vuelta: tiene que
// regresar a Configuración y no a Perfil.
await clickBoton('Ayuda');
await page.waitForTimeout(700);
if ((await h1()).includes('Ayuda')) ok('Configuración abre la ayuda desde su última fila');
else fallo(`la ayuda no abrió desde Configuración (h1: "${await h1()}")`);
const h2Duplicado = await page.locator('h2', { hasText: 'Ayuda' }).count();
if (h2Duplicado === 0) ok('/ayuda sin encabezado duplicado (h1 único)');
else fallo('/ayuda duplica el título en un h2');
if (await visible(TEXTOS.autoria)) ok('la Ayuda termina con la autoría');
else fallo('la Ayuda no muestra la autoría al pie');
// La ayuda es un índice de temas y cada tema abre su propia pantalla:
// se abre uno, se mira que el foco caiga en su título y que el texto
// esté, y se vuelve por el índice.
const fuenteAyuda = readFileSync(new URL('../../src/lib/mensajes/ayuda.ts', import.meta.url), 'utf8');
const listaGrupos = fuenteAyuda.slice(fuenteAyuda.indexOf('GRUPOS_AYUDA'));
const temasDelIndice = [...listaGrupos.matchAll(/temas:\s*\[([^\]]*)\]/g)]
	.flatMap((m) => [...m[1].matchAll(/'([^']+)'/g)].map((coincidencia) => coincidencia[1]));
const filasAyuda = await page.locator('main button.fila-configuracion[data-tema]').count();
if (filasAyuda === temasDelIndice.length) ok(`la ayuda lista los ${temasDelIndice.length} temas`);
else fallo(`la ayuda lista ${filasAyuda} temas, no ${temasDelIndice.length}`);
await clickBoton(TEXTOS.temaAyuda);
await page.waitForTimeout(700);
const focoEnTitulo = await page.evaluate(() => document.activeElement?.tagName === 'H1');
if ((await h1()) === TEXTOS.temaAyuda && focoEnTitulo) ok('un tema de la ayuda abre con el foco en su título');
else fallo(`el tema de la ayuda no abrió bien (h1: "${await h1()}", foco en h1: ${focoEnTitulo})`);
if (await visible(TEXTOS.fraseTemaAyuda)) ok('el tema muestra su texto');
else fallo('el tema de la ayuda no muestra su texto');
await clickBoton(TEXTOS.volverAtras);
await page.waitForTimeout(700);
if ((await h1()) === 'Ayuda') ok('volver desde un tema regresa al índice de la ayuda');
else fallo(`volver desde el tema no regresa a la ayuda (h1: "${await h1()}")`);
await clickBoton(TEXTOS.volverAtras);
await page.waitForTimeout(700);
if ((await h1()) === 'Configuración') ok('volver desde la ayuda regresa a Configuración, no a Perfil');
else fallo(`volver desde la ayuda no regresa a Configuración (h1: "${await h1()}")`);

// ---------- Sesión 3: semana siguiente, vuelve el chequeo ----------
// El reloj de la página se adelanta 8 días (setFixedTime congela Date pero
// deja correr los temporizadores). El respaldo de la sesión 2 sin terminar
// expira solo (más de 12 h) y la semana nueva no tiene sesiones reales, pero
// el historial sí: el chequeo debe volver a dispararse.
await page.clock.setFixedTime(Date.now() + 8 * 24 * 60 * 60 * 1000);
await page.goto(BASE + '/');
await page.waitForTimeout(1200);
await clickBoton(TEXTOS.empezarEntrenamiento);
await page.waitForFunction(
	() => !(document.querySelector('h1')?.textContent ?? '').includes('Tu entrenamiento'),
	undefined,
	{ timeout: 30000 },
);
if (ANDROID) {
	// En Android el aviso va directo al lector y no pasa por el documento:
	// en la página no se puede leer. Lo comprueba el recorrido hablado
	// entre las frases que dijo TalkBack.
	console.log(`SE OYE  ${TEXTOS.avisoRevision}`);
} else {
	const avisoVisto = await page.getByText(TEXTOS.avisoRevision, { exact: false }).first()
		.waitFor({ state: 'visible', timeout: 30000 }).then(() => true).catch(() => false);
	if (avisoVisto) ok('semana nueva con historial real: vuelve el aviso de chequeo');
	else fallo('en la semana nueva NO apareció el aviso de chequeo');
}
// La sesión abre directamente en el primer ejercicio.
await page.waitForTimeout(500);
// La pregunta de esfuerzo sale solo en la última serie de cada ejercicio:
// se avanza por las series hasta verla (con dos series por ejercicio llega
// en la post-serie de la segunda).
let esfuerzoChequeo = false;
for (let i = 0; i < 60; i++) {
	if (await visible('habrías podido')) { esfuerzoChequeo = true; break; }
	if (await resolverPantalla()) break;
}
if (esfuerzoChequeo) ok('la sesión de chequeo pregunta el esfuerzo en la última serie del ejercicio');
else fallo('la sesión de chequeo no preguntó el esfuerzo');
} catch (error) {
	await diagnosticar(page, 'flujo-completo');
	throw error;
} finally {
	await browser.close();
}
// La conexión de Android deja vivo el canal con adb y node no termina solo.
if (android) process.exit(process.exitCode ?? 0);
console.log(`\n${pasos.length} verificaciones OK${process.exitCode ? ' (CON FALLOS)' : ', sin fallos'}`);
