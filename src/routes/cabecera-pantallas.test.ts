import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { M } from '$lib/mensajes/ui';

// Recorrido estructural de las pantallas con cabecera: lee cada
// archivo de ruta como texto (patrón de contraste-tokens.test.ts) y
// fija el contrato de la cabecera unificada. El orden real del DOM lo
// cubre Cabecera.test.ts y PantallaConfig.test.ts; aquí se fija que cada
// pantalla use su marco (Cabecera o PantallaConfig a través de los
// componentes que la envuelven), sin cambios de texto, foco ni encabezados.

type Pantalla = {
	ruta: string;
	// Contenido esperado del h1: el literal o la interpolación {M.x.y}
	// tal cual aparece en el archivo (o en el prop titulo del marco de
	// Configuración). Más de un valor = ramas {#if}/{:else} excluyentes
	// (un solo h1 renderizado).
	titulos: string[];
	// El h1 no lleva bind:this (el foco va a una subvista, como en la
	// sesión, cuyo componente de cierre enfoca su h1).
	sinBinding?: boolean;
	// La rama de cierre queda fuera de la Cabecera: en CIERRE no hay
	// botón de salida a propósito.
	soloPrimeraRamaConCabecera?: boolean;
};

const MARCO_CONFIG = 'src/lib/components/PantallaConfig.svelte';
const COMPONENTES_CON_MARCO = ['ElegirAlInstante', 'ConfirmarBorrado'];
const RE_MARCO_CONFIG = /<\s*(PantallaConfig|ElegirAlInstante|ConfirmarBorrado)\b/;

function esConfig(ruta: string): boolean {
	return ruta === 'config' || ruta.startsWith('config/');
}

const PANTALLAS: Pantalla[] = [
	{ ruta: 'ayuda', titulos: ['{M.ayuda.titulo}'] },
	{
		ruta: 'ayuda/[tema]',
		titulos: ['{tema.titulo}', '{M.ayuda.noEncontradoTitulo}'],
	},
	{
		ruta: 'biblioteca/[id]',
		titulos: ['{ejercicio.nombre}', '{M.biblioteca.tituloNoEncontrado}'],
	},
	{
		ruta: 'biblioteca/movimiento/[patron]',
		titulos: ['{capitalizar(etiquetaPatron(patron))}', '{M.biblioteca.movimientoNoEncontrado}'],
	},
	{
		ruta: 'progreso/[id]',
		titulos: [
			'{M.progreso.titulo}',
			'{M.progreso.tituloNoEncontrado}',
			'{formatearFechaHistorial(sesion.fecha, Date.now())}',
		],
	},
	{
		ruta: 'sesion',
		titulos: ['{tituloFase}', '{M.sesion.titulo}'],
		sinBinding: true,
		soloPrimeraRamaConCabecera: true,
	},
	{
		ruta: 'config/objetivo',
		titulos: [
			'{M.configuracion.objetivo.titulo}',
			'{M.configuracion.objetivo.titulo}',
			'{M.configuracion.objetivo.titulo}',
		],
	},
	{
		ruta: 'config/datos',
		titulos: [
			'{M.configuracion.datos.titulo}',
			'{M.configuracion.datos.titulo}',
			'{M.configuracion.datos.titulo}',
		],
	},
	{
		ruta: 'config/dolor',
		titulos: [
			'{M.configuracion.dolor.titulo}',
			'{M.configuracion.dolor.titulo}',
			'{M.configuracion.dolor.titulo}',
		],
	},
	{ ruta: 'config/borrar', titulos: ['{M.configuracion.borrar.titulo}'] },
	{
		ruta: 'config/borrar/confirmar',
		titulos: ['{M.configuracion.borrarConfirmar.titulo}'],
	},
	{ ruta: 'config/audio', titulos: ['{M.configuracion.audio.titulo}'] },
	{ ruta: 'config/audio/musica', titulos: ['{M.configuracion.audio.musica}'] },
	{ ruta: 'config/audio/efectos', titulos: ['{M.configuracion.audio.efectosDeSonido}'] },
	{ ruta: 'config/audio/kin', titulos: ['{M.configuracion.audio.vozKin}'] },
	{ ruta: 'config/audio/sonidos', titulos: ['{M.configuracion.audio.elegirSonidos}'] },
	{ ruta: 'config/audio/voz', titulos: ['{M.configuracion.audio.voz.titulo}'] },
	{ ruta: 'config/reportar', titulos: ['{M.configuracion.reportar.titulo}'] },
	{
		ruta: 'config/equipamiento',
		titulos: [
			'{M.onboarding.equipamiento.titulo}',
			'{M.onboarding.equipamiento.titulo}',
			'{M.onboarding.equipamiento.titulo}',
		],
	},
	{ ruta: 'config', titulos: [
		'{M.configuracion.indice.titulo}',
		'{M.configuracion.indice.titulo}',
		'{M.configuracion.indice.titulo}',
	] },
	{ ruta: 'config/plan', titulos: [
		'{M.configuracion.indice.plan.titulo}',
		'{M.configuracion.indice.plan.titulo}',
		'{M.configuracion.indice.plan.titulo}',
		'{M.configuracion.indice.plan.titulo}',
	] },
	{ ruta: 'config/sesion', titulos: ['{M.configuracion.indice.sesion.titulo}'] },
	{ ruta: 'config/pantalla', titulos: ['{M.configuracion.indice.pantalla.titulo}'] },
	{ ruta: 'config/tus-datos', titulos: ['{M.configuracion.indice.tusDatos.titulo}'] },
	{ ruta: 'config/aspecto', titulos: ['{M.configuracion.aspecto.titulo}'] },
	{ ruta: 'config/animaciones', titulos: ['{M.configuracion.animaciones.titulo}'] },
	{ ruta: 'config/importar', titulos: ['{M.configuracion.importar.titulo}'] },
	{ ruta: 'config/evaluacion', titulos: ['{M.configuracion.evaluacion.titulo}'] },
	{
		ruta: 'config/evaluacion/[prueba]',
		titulos: ['{prueba?.titulo ?? M.configuracion.evaluacion.titulo}'],
	},
];

const RE_H1 = /<h1\b([^>]*)>([\s\S]*?)<\/h1>/g;

function ultimaAparicion(archivo: string, patron: string, antesDe: number): number {
	const ms = [...archivo.matchAll(new RegExp(patron, 'g'))];
	const previas = ms.filter((m) => (m.index ?? -1) < antesDe);
	return previas.length > 0 ? (previas[previas.length - 1].index ?? -1) : -1;
}

function resolverM(referencia: string): string {
	// '{M.modulo.clave}' -> camino 'modulo.clave' dentro de M.
	let actual: unknown = M;
	for (const parte of referencia.slice(3, -1).split('.')) {
		actual = (actual as Record<string, unknown>)[parte];
	}
	if (typeof actual !== 'string') {
		throw new Error(`referencia ${referencia} no resuelve a texto en M`);
	}
	return actual;
}

type Retorno = { ruta: string; destino: string; condicional?: boolean };

const RETORNOS: Retorno[] = [
	{ ruta: 'ayuda', destino: '/config', condicional: true },
	{ ruta: 'ayuda/[tema]', destino: '/ayuda' },
	{ ruta: 'biblioteca/[id]', destino: '/biblioteca/movimiento/[patron]' },
	{ ruta: 'biblioteca/movimiento/[patron]', destino: '/biblioteca' },
	{ ruta: 'progreso/[id]', destino: '/progreso' },
	{ ruta: 'sesion', destino: '/' },
	{ ruta: 'config/audio', destino: '/config' },
	{ ruta: 'config/audio/musica', destino: '/config/audio' },
	{ ruta: 'config/audio/efectos', destino: '/config/audio' },
	{ ruta: 'config/audio/kin', destino: '/config/audio' },
	{ ruta: 'config/audio/sonidos', destino: '/config/audio/efectos' },
	{ ruta: 'config/audio/voz', destino: '/config/audio' },
	{ ruta: 'config/reportar', destino: '/config' },
	{ ruta: 'config', destino: '/perfil' },
	{ ruta: 'config/aspecto', destino: '/config/pantalla' },
	{ ruta: 'config/animaciones', destino: '/config/pantalla' },
	{ ruta: 'config/borrar', destino: '/config/tus-datos' },
	{ ruta: 'config/borrar/confirmar', destino: '/config/borrar' },
	{ ruta: 'config/datos', destino: '/config/plan' },
	{ ruta: 'config/dolor', destino: '/config' },
	{ ruta: 'config/equipamiento', destino: '/config/plan' },
	{ ruta: 'config/importar', destino: '/config/tus-datos' },
	{ ruta: 'config/objetivo', destino: '/config/plan' },
	{ ruta: 'config/evaluacion', destino: '/config/plan' },
	{ ruta: 'config/evaluacion/[prueba]', destino: '/config/evaluacion' },
	{ ruta: 'config/plan', destino: '/config' },
	{ ruta: 'config/sesion', destino: '/config' },
	{ ruta: 'config/pantalla', destino: '/config' },
	{ ruta: 'config/tus-datos', destino: '/config' },
];

describe('cabecera unificada en las pantallas con cabecera', () => {
	for (const pantalla of PANTALLAS) {
		it(`${pantalla.ruta} usa la cabecera unificada sin cambiar texto, foco ni encabezados`, () => {
			const archivo = readFileSync(`src/routes/${pantalla.ruta}/+page.svelte`, 'utf-8');

			if (esConfig(pantalla.ruta)) {
				expect(archivo, 'usa el marco compartido de Configuración').toMatch(RE_MARCO_CONFIG);
				expect(archivo, 'no dibuja su propia Cabecera').not.toMatch(/<\s*Cabecera\b/);
				expect(archivo, 'no repite el h1').not.toMatch(RE_H1);
				expect(archivo, 'el título es el mismo de siempre').toContain(
					`titulo=${pantalla.titulos[0]}`
				);
				for (const titulo of pantalla.titulos) {
					if (titulo.startsWith('{M.')) {
						expect(resolverM(titulo).length, `referencia ${titulo} resuelve a texto`).toBeGreaterThan(0);
					}
				}
				return;
			}

			// El componente compartido está presente (patrón de barra).
			expect(archivo).toMatch(/<\s*Cabecera\b/);

			// Contenido y cantidad de h1: el texto no cambio y las ramas
			// excluyentes declaran el mismo h1 (uno solo renderizado).
			const h1s = [...archivo.matchAll(RE_H1)];
			expect(h1s.map((m) => m[2].trim())).toEqual(pantalla.titulos);

			for (let i = 1; i < h1s.length; i += 1) {
				expect(
					archivo.slice(h1s[i - 1].index ?? 0, h1s[i].index ?? 0),
				).toMatch(/{:else/);
			}

			for (const [indice, h1] of h1s.entries()) {
				const apertura = h1[1];
				expect(apertura).toMatch(/tabindex="-1"/);
				if (!pantalla.sinBinding) {
					expect(apertura).toMatch(/bind:this=\{heading\}/);
				}
				// El h1 vive dentro de la Cabecera: la flecha queda antes
				// en el orden del archivo (y del DOM, ver Cabecera.test.ts).
				const enCabecera =
					!pantalla.soloPrimeraRamaConCabecera || indice === 0;
				if (enCabecera) {
					const pos = h1.index ?? 0;
					expect(
						ultimaAparicion(archivo, '<\\s*Cabecera\\b', pos),
					).toBeGreaterThan(ultimaAparicion(archivo, '<\\/Cabecera>', pos));
				}
			}

			// El foco a la pantalla sigue vivo aunque el h1 no se bindee:
			// el componente del cierre enfoca su h1 y la página lo monta.
			if (pantalla.sinBinding) {
				const componente = readFileSync('src/lib/components/CierreSesion.svelte', 'utf-8');
				expect(componente).toMatch(/bind:this=\{refCierre\}/);
				expect(archivo).toMatch(/<\s*CierreSesion\b/);
			}

			// Las referencias a mensajes resuelven a texto visible.
			for (const titulo of pantalla.titulos) {
				if (titulo.startsWith('{M.')) {
					expect(resolverM(titulo).length).toBeGreaterThan(0);
				}
			}
		});
	}
});

describe('marco compartido de las pantallas de Configuración y del registro', () => {
	it('PantallaConfig pone Cabecera, h1 enfocable, foco inicial y título de la ventana', () => {
		const marco = readFileSync(MARCO_CONFIG, 'utf-8');
		expect(marco).toMatch(/<\s*Cabecera\b/);
		expect(marco).toMatch(/<h1\b[^>]*tabindex="-1"[^>]*bind:this=\{heading\}/);
		expect(marco).toMatch(/enfocarPrincipal\(heading\)/);
		expect(marco).toMatch(/<svelte:head><title>\{titulo\}<\/title><\/svelte:head>/);
		expect(marco).toMatch(/goto\(volverA\)/);
		expect(marco).toMatch(/alVolver\(\)/);
	});

	it('PantallaPaso delega la cabecera y el foco en PantallaConfig', () => {
		const marco = readFileSync('src/routes/onboarding/PantallaPaso.svelte', 'utf-8');
		expect(marco).toMatch(/<\s*PantallaConfig\b/);
		expect(marco).toMatch(/alVolver=\{atras\}/);
		expect(marco).toMatch(/\{idTitulo\}/);
	});

	for (const nombre of COMPONENTES_CON_MARCO) {
		it(`${nombre} arma su pantalla con PantallaConfig`, () => {
			const codigo = readFileSync(`src/lib/components/${nombre}.svelte`, 'utf-8');
			expect(codigo).toMatch(/<\s*PantallaConfig\b/);
			expect(codigo).toMatch(/\{titulo\}/);
			expect(codigo).toMatch(/\{volverA\}/);
		});
	}
});

function etiquetaDeApertura(archivo: string, nombre: string): string | null {
	const inicio = archivo.search(new RegExp(`<\\s*${nombre}\\b`));
	if (inicio === -1) return null;
	let llaves = 0;
	let comilla: string | null = null;
	for (let i = inicio; i < archivo.length; i += 1) {
		const caracter = archivo[i];
		if (comilla !== null) {
			if (caracter === comilla) comilla = null;
			continue;
		}
		if (caracter === '"' || caracter === "'" || caracter === '`') {
			comilla = caracter;
		} else if (caracter === '{') {
			llaves += 1;
		} else if (caracter === '}') {
			llaves -= 1;
		} else if (caracter === '>' && llaves === 0) {
			return archivo.slice(inicio, i + 1);
		}
	}
	return null;
}

function listarPaginasConIdTitulo(raiz: string): string[] {
	const encontradas: string[] = [];
	for (const entrada of readdirSync(raiz)) {
		const completa = join(raiz, entrada);
		if (statSync(completa).isDirectory()) {
			encontradas.push(...listarPaginasConIdTitulo(completa));
		} else if (
			entrada === '+page.svelte' &&
			readFileSync(completa, 'utf-8').includes('const idTitulo =')
		) {
			encontradas.push(completa.slice('src/routes/'.length, -'/+page.svelte'.length));
		}
	}
	return encontradas.sort();
}

const PANTALLAS_CON_GRUPO = listarPaginasConIdTitulo('src/routes');

describe('etiquetadoPor nombra un encabezado presente', () => {
	it('el recorrido encuentra las pantallas que declaran idTitulo', () => {
		expect(PANTALLAS_CON_GRUPO).toEqual([
			'config/animaciones',
			'config/aspecto',
			'config/dolor',
			'config/objetivo',
			'onboarding/dolor-preexistente',
			'onboarding/objetivo',
		]);
	});

	for (const ruta of PANTALLAS_CON_GRUPO) {
		it(`${ruta} apunta al encabezado que da nombre al grupo`, () => {
			const archivo = readFileSync(`src/routes/${ruta}/+page.svelte`, 'utf-8');
			const id = archivo.match(/const idTitulo = '([^']+)'/)?.[1];
			expect(id, 'declara el id del encabezado').toBeDefined();
			expect(readFileSync(MARCO_CONFIG, 'utf-8'), 'el marco da id al h1').toMatch(/<h1 id=\{idTitulo\}/);
			if (!esConfig(ruta)) {
				expect(readFileSync('src/routes/onboarding/PantallaPaso.svelte', 'utf-8'), 'PantallaPaso pasa el id al marco').toMatch(/\{idTitulo\}/);
			}
			const enPagina = new RegExp(`<h[12] id="${id}"`).test(archivo);
			const nombresMarco = esConfig(ruta)
				? ['PantallaConfig', 'ElegirAlInstante', 'ConfirmarBorrado']
				: ['PantallaPaso'];
			const etiquetas = nombresMarco
				.map((nombre) => etiquetaDeApertura(archivo, nombre))
				.filter((etiqueta): etiqueta is string => etiqueta !== null);
			expect(etiquetas.length, 'la pantalla usa el marco compartido').toBeGreaterThan(0);
			const llegaAlMarco = etiquetas.some((etiqueta) =>
				new RegExp(
					`(\\{idTitulo\\}|\\bidTitulo\\s*=\\s*(?:\\{['"]${id}['"]\\}|['"]${id}['"]))`
				).test(etiqueta)
			);
			expect(
				llegaAlMarco || enPagina,
				'el id pertenece a un encabezado de la pantalla o llega a la etiqueta del marco'
			).toBe(true);
		});
	}
});

function listarSvelte(raiz: string): string[] {
	const encontrados: string[] = [];
	for (const entrada of readdirSync(raiz)) {
		const completa = join(raiz, entrada);
		if (statSync(completa).isDirectory()) {
			encontrados.push(...listarSvelte(completa));
		} else if (entrada.endsWith('.svelte')) {
			encontrados.push(completa);
		}
	}
	return encontrados;
}

describe('sin desplegables nativos', () => {
	it('ningún componente ni pantalla usa <details> o <summary>, y app.css no los estiliza', () => {
		const conDesplegable = listarSvelte('src').filter((ruta) =>
			/<\s*\/?\s*(details|summary)\b/i.test(readFileSync(ruta, 'utf-8'))
		);
		expect(conDesplegable, `desplegables en: ${conDesplegable.join(', ')}`).toEqual([]);
		expect(readFileSync('src/app.css', 'utf-8'), 'app.css no lleva reglas de details ni summary').not.toMatch(
			/\b(details|summary)\b/
		);
	});
});

describe('destino de retorno declarado por pantalla', () => {
	for (const retorno of RETORNOS) {
		it(`${retorno.ruta} vuelve a ${retorno.destino}`, () => {
			const archivo = readFileSync(`src/routes/${retorno.ruta}/+page.svelte`, 'utf-8');
			if (esConfig(retorno.ruta)) {
				const conRuta = archivo.includes(`volverA="${retorno.destino}"`);
				const conFuncion =
					/alVolver=/.test(archivo) &&
					new RegExp(`goto\\(resolve\\('${retorno.destino}'\\)\\)`).test(archivo);
				expect(
					conRuta || conFuncion,
					`${retorno.ruta} debe volver a ${retorno.destino}`,
				).toBe(true);
			} else if (retorno.condicional) {
				// Caso Ayuda: ?de=config -> /config, resto history.back()
				expect(archivo, `${retorno.ruta} debe distinguir ?de=config`).toMatch(/searchParams\.get\('de'\)\s*===\s*'config'/);
				expect(archivo, `${retorno.ruta} debe ir a ${retorno.destino}`).toMatch(new RegExp(`goto\\(resolve\\('${retorno.destino}'\\)\\)`));
				expect(archivo, `${retorno.ruta} debe usar history.back()`).toMatch(/history\.back\(\)/);
			} else if (retorno.destino === '/biblioteca' || retorno.destino === '/progreso' || retorno.destino === '/biblioteca/movimiento/[patron]') {
				// El detalle usa history.back() con origen o goto a su lista
				expect(archivo, `${retorno.ruta} debe usar history.back()`).toMatch(/history\.back\(\)/);
				expect(archivo, `${retorno.ruta} debe poder ir a ${retorno.destino}`).toContain(`resolve('${retorno.destino}'`);
			} else {
				expect(archivo, `${retorno.ruta} debe volver a ${retorno.destino}`).toMatch(new RegExp(`goto\\(resolve\\('${retorno.destino}'\\)\\)`));
			}
		});
	}
});
