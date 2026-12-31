// Recorrido corto: comprueba los consejos de Kin con toques reales sobre un
// registro ya contestado. Arranca en el resumen, pasa por Inicio y termina en
// la sesión. Cada paso imprime «OK» o «FALLO» y el proceso sale con 1 si algo
// falla; con `npm run e2e` se construye la app y se levanta su vista previa.
import { readdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { diagnosticar } from './diagnostico.mjs';

const BASE = 'http://localhost:4173';

// Copia de un registro completo, con la forma que guarda
// src/lib/onboarding/estado.ts. Se escribe antes de abrir el resumen para que
// acepte la navegación directa.
const ONBOARDING_COMPLETO = {
	bienvenida_vista: true,
	disclaimer_aceptado: true,
	fecha_aceptacion_disclaimer: Date.now(),
	nombre: 'Prueba',
	anio_nacimiento: 1995,
	peso_kg: 70,
	altura_cm: 175,
	objetivo: 'fuerza',
	tiene_anclaje: true,
	zonas_dolor_preexistente: [],
	dias_semana: 3,
	duracion_sesion_min: 30,
	reps_push: 8,
	reps_pull: 5,
	reps_legs: 15,
	segundos_core: 30
};

// Los nombres se comprueban contra los mensajes de la app antes de abrir el
// navegador, igual que en el recorrido de punta a punta: si uno cambió, el
// error nombra la entrada que hay que actualizar.
const TEXTOS = {
	iniciarPrimerEntrenamiento: 'Iniciar mi primer entrenamiento',
	irAInicio: 'Ir a Inicio',
	tituloConsejoInicio: 'Inicio',
	tituloConsejoPrimero: 'Tu primer entrenamiento',
	paginaConsejoInicio: 'Esta es tu pantalla principal',
	paginaConsejoPrimero: '¡Bueno,',
	siguiente: 'Siguiente',
	entendido: 'Entendido',
	entendidoEmpezar: 'Entendido, empezar',
	cerrar: 'Cerrar',
	empezarEntrenamiento: 'Iniciar entrenamiento',
	empezarPrimeraSesion: 'Iniciar primera sesión',
	volverAlInicio: 'Volver al inicio'
};

{
	const carpeta = new URL('../../src/lib/mensajes/', import.meta.url);
	const fuente = readdirSync(carpeta)
		.filter((n) => n.endsWith('.ts') && !n.endsWith('.test.ts'))
		.map((n) => readFileSync(new URL(n, carpeta), 'utf8'))
		.join('\n');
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

const navegador = await chromium.launch();
let pagina;
try {
	const contexto = await navegador.newContext();
	pagina = await contexto.newPage();
	pagina.setDefaultTimeout(8000);
	await pagina.goto(BASE + '/');
	await pagina.evaluate((crudo) => localStorage.setItem('onboarding-estado', crudo),
		JSON.stringify(ONBOARDING_COMPLETO));

	async function visible(texto) {
		return await pagina.getByText(texto, { exact: false }).first().isVisible().catch(() => false);
	}
	async function boton(nombre) {
		return pagina.getByRole('button', { name: nombre, exact: true }).first();
	}
	async function habilitado(nombre) {
		return (await boton(nombre)).isEnabled();
	}
	// La app cuenta como uno dos toques en el mismo lugar en menos de medio segundo.
	async function clickBoton(nombre) {
		await pagina.waitForTimeout(550);
		await (await boton(nombre)).click();
	}
	async function clickBotonEntre(nombres) {
		for (const nombre of nombres) {
			const b = await boton(nombre);
			if (await b.isVisible().catch(() => false)) {
				await pagina.waitForTimeout(550);
				await b.click();
				return;
			}
		}
		fallo(`no apareció ningún botón para empezar: ${nombres.join(' / ')}`);
	}
	async function dialogoAbierto() {
		return (await pagina.getByRole('dialog').count()) > 0;
	}
	async function tituloDialogo() {
		const texto = await pagina.getByRole('dialog').locator('h2').first()
			.textContent({ timeout: 1000 }).catch(() => null);
		return texto?.trim() ?? '';
	}
	async function indicador() {
		const texto = await pagina.locator('[data-indicador]').first()
			.textContent({ timeout: 1000 }).catch(() => null);
		return texto?.trim() ?? '';
	}
	async function esperarDialogo(abierto) {
		await pagina.waitForFunction(
			(v) => (document.querySelector('[role="dialog"]') !== null) === v,
			abierto,
		).catch(() => {});
	}
	async function en(ruta) {
		await pagina.waitForFunction((r) => location.pathname === r, ruta);
	}

	await pagina.goto(BASE + '/onboarding/resumen');
	await pagina.waitForFunction(() =>
		(document.querySelector('h1')?.textContent ?? '').includes('Tu resumen'));

	if (!(await habilitado(TEXTOS.iniciarPrimerEntrenamiento)) ||
		!(await habilitado(TEXTOS.irAInicio)))
		fallo('el resumen no abre con los dos botones habilitados');

	await clickBoton(TEXTOS.iniciarPrimerEntrenamiento);
	await esperarDialogo(true);
	if ((await tituloDialogo()) !== TEXTOS.tituloConsejoPrimero ||
		!(await visible(TEXTOS.paginaConsejoPrimero)))
		fallo('«Iniciar mi primer entrenamiento» no abrió el consejo del primer entrenamiento');
	else ok('el resumen abre el consejo antes de la primera sesión');
	await clickBoton(TEXTOS.cerrar);
	await esperarDialogo(false);
	if (pagina.url().endsWith('/onboarding/resumen') &&
		(await habilitado(TEXTOS.iniciarPrimerEntrenamiento)) &&
		(await habilitado(TEXTOS.irAInicio)))
		ok('cerrar el consejo deja los dos botones y no navega');
	else fallo('cerrar el consejo navegó o dejó un botón deshabilitado');

	await clickBoton(TEXTOS.irAInicio);
	await en('/');
	await esperarDialogo(true);
	if ((await tituloDialogo()) === TEXTOS.tituloConsejoInicio &&
		(await visible(TEXTOS.paginaConsejoInicio)))
		ok('«Ir a Inicio» abre el consejo de Inicio');
	else fallo(`Inicio no mostró su consejo (diálogo: "${await tituloDialogo()}")`);

	if ((await indicador()) !== 'Página 1 de 2') fallo('el consejo de Inicio no arranca en la primera página');
	await clickBoton(TEXTOS.siguiente);
	await pagina.waitForFunction(() =>
		(document.querySelector('[data-indicador]')?.textContent ?? '').includes('Página 2 de 2')).catch(() => {});
	await clickBoton(TEXTOS.entendido);
	await esperarDialogo(false);
	if (!(await dialogoAbierto()) && pagina.url().endsWith('/')) ok('«Entendido» cierra el consejo de Inicio sin navegar');
	else fallo('«Entendido» no cerró el consejo de Inicio');

	await clickBotonEntre([TEXTOS.empezarPrimeraSesion, TEXTOS.empezarEntrenamiento]);
	await esperarDialogo(true);
	if ((await tituloDialogo()) !== TEXTOS.tituloConsejoPrimero) {
		fallo('el botón de Inicio no abrió el consejo del primer entrenamiento');
	} else {
		for (let numero = 1; numero <= 5; numero++) {
			await pagina.waitForFunction(
				(n) => (document.querySelector('[data-indicador]')?.textContent ?? '').includes(`Página ${n} de 5`),
				numero,
			).catch(() => {});
			if ((await indicador()) !== `Página ${numero} de 5`) {
				fallo(`el consejo del primer entrenamiento no mostró la página ${numero} de 5`);
				break;
			}
			if (numero < 5) await clickBoton(TEXTOS.siguiente);
		}
		await clickBoton(TEXTOS.entendidoEmpezar);
		await en('/sesion');
		ok('«Entendido, empezar» abre la sesión');

		await clickBoton(TEXTOS.volverAlInicio);
		await en('/');
		await pagina.waitForTimeout(800);
		if (!(await dialogoAbierto())) ok('volver a Inicio no repite ninguno de los dos consejos');
		else fallo(`al volver a Inicio apareció otro consejo: "${await tituloDialogo()}"`);
	}
} catch (error) {
	if (pagina) await diagnosticar(pagina, 'consejos');
	throw error;
} finally {
	await navegador.close();
}

console.log(`\n${pasos.length} verificaciones OK${process.exitCode ? ' (CON FALLOS)' : ', sin fallos'}`);
