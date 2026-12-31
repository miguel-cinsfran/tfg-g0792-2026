// @vitest-environment node
//
// Invariantes de accesibilidad sobre el código fuente de cada
// +page.svelte, no sobre el DOM rendido. Vigila que el foco aterrice
// donde dice la pantalla (un encabezado) y que la estructura de
// encabezados no rompa la navegación por regiones de los lectores de
// pantalla. Regla normativa: docs/convenciones-ui.md, sección "Foco"
// y "Encabezados".

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUBVISTAS } from '$lib/sesion/fases';
import {
	relativa,
	limpiar,
	sinComentarios,
	parsear,
	maxH1s,
	enumerarCaminos,
	verificarSaltos,
	verificarDestinosDeFoco,
	buscarDisabled,
	tagDelBind,
} from '$lib/../../tests/analisis-plantilla';

const RAIZ_PROYECTO = fileURLToPath(new URL('../../..', import.meta.url));
const RAIZ_RUTAS = join(RAIZ_PROYECTO, 'src', 'routes');
const RAIZ_COMPONENTES = join(RAIZ_PROYECTO, 'src', 'lib', 'components');
const MARCO_CONFIG = join(RAIZ_COMPONENTES, 'PantallaConfig.svelte');
const RE_MARCO_COMPARTIDO =
	/<\s*(PantallaConfig|ElegirAlInstante|ConfirmarBorrado|PantallaPaso|PruebaRepeticiones)\b/;

function usaMarcoCompartido(plantilla: string): boolean {
	return RE_MARCO_COMPARTIDO.test(plantilla);
}

// La puente de onboarding redirige en load antes del primer render: no
// se monta ni toma foco, así que el invariante no le corre.
const EXCLUIDOS: ReadonlySet<string> = new Set<string>([
	'src/routes/onboarding/+page.svelte',
]);

function buscarPaginas(dir: string): string[] {
	const encontrados: string[] = [];
	for (const entrada of readdirSync(dir)) {
		const rutaCompleta = join(dir, entrada);
		if (statSync(rutaCompleta).isDirectory()) {
			encontrados.push(...buscarPaginas(rutaCompleta));
		} else if (entrada === '+page.svelte') {
			encontrados.push(rutaCompleta);
		}
	}
	return encontrados.sort();
}

function buscarComponentesConFoco(dir: string): string[] {
	const encontrados: string[] = [];
	for (const entrada of readdirSync(dir)) {
		const rutaCompleta = join(dir, entrada);
		if (statSync(rutaCompleta).isDirectory()) {
			encontrados.push(...buscarComponentesConFoco(rutaCompleta));
		} else if (entrada.endsWith('.svelte') && !entrada.endsWith('Test.svelte')) {
			const fuente = readFileSync(rutaCompleta, 'utf-8');
			if (/\benfocarPrincipal\(/.test(sinComentarios(fuente))) {
				encontrados.push(rutaCompleta);
			}
		}
	}
	return encontrados.sort();
}

describe('invariantes de foco y encabezados en rutas', () => {
	const archivos = buscarPaginas(RAIZ_RUTAS).filter(
		(ruta) => !EXCLUIDOS.has(relativa(ruta, RAIZ_PROYECTO))
	);

	if (archivos.length === 0) {
		it.skip('no se encontraron archivos de ruta para verificar', () => {});
		return;
	}

	for (const ruta of archivos) {
		const rel = relativa(ruta, RAIZ_PROYECTO);
		const fuente = readFileSync(ruta, 'utf-8');
		const plantilla = limpiar(fuente);
		const nodos = parsear(plantilla, 0, plantilla.length);

		describe(rel, () => {
			it('declara exactamente un h1 simultaneo (ramas excluyentes cuentan una sola)', () => {
				const max = maxH1s(nodos);
				const delegado = usaMarcoCompartido(plantilla);
				const esperado = delegado ? 0 : 1;
				expect(
					max,
					`se esperaban ${esperado} h1 simultaneos, hay ${max}; revisar si hay h1s en ramas NO excluyentes del mismo archivo`
				).toBe(esperado);
				if (delegado) {
					const marco = readFileSync(MARCO_CONFIG, 'utf-8');
					const plantillaMarco = limpiar(marco);
					expect(maxH1s(parsear(plantillaMarco, 0, plantillaMarco.length))).toBe(1);
				}
			});

			it('no salta niveles de encabezado en ningun camino de render', () => {
				const errores: string[] = [];
				for (const camino of enumerarCaminos(nodos, [])) {
					for (const e of verificarSaltos(camino)) errores.push(e);
				}
				expect(errores, errores.join('\n')).toEqual([]);
			});

			it('enfocarPrincipal recibe un identificador ligado por bind:this a un h1 o h2', () => {
				const errores = verificarDestinosDeFoco(fuente);
				expect(errores, errores.join('\n')).toEqual([]);
			});

			it('exige al menos una llamada a enfocarPrincipal al entrar', () => {
				if (usaMarcoCompartido(plantilla)) {
					const marco = readFileSync(MARCO_CONFIG, 'utf-8');
					expect(
						/\benfocarPrincipal\(/.test(sinComentarios(marco)),
						`Falta enfocarPrincipal en el marco compartido ${MARCO_CONFIG}`
					).toBe(true);
					return;
				}
				expect(
					/\benfocarPrincipal\(/.test(sinComentarios(fuente)),
					`Falta enfocarPrincipal en ${rel}`
				).toBe(true);
			});

			it('enfocarPrincipal se llama en cada fase si la ruta tiene maquina de fases', () => {
				if (!importaMaquinaDeFases(fuente)) return;
				const errores = verificarLlamadasPorFase(fuente, rel);
				expect(errores, errores.join('\n')).toEqual([]);
			});

			it('no usa el atributo disabled en controles (aria-disabled si esta permitido)', () => {
				const errores = buscarDisabled(fuente);
				expect(errores, errores.join('\n')).toEqual([]);
			});
		});
	}
});

// El globo de DialogoKin enfoca el habla de Kin, un párrafo y no un encabezado.
const HABLA_DE_KIN_NO_ENCABEZADO: ReadonlySet<string> = new Set<string>([
	'src/lib/components/DialogoKin.svelte',
]);

describe('destinos de foco en componentes con enfocarPrincipal', () => {
	const archivos = buscarComponentesConFoco(RAIZ_COMPONENTES);

	if (archivos.length === 0) {
		it.skip('no se encontraron componentes con enfocarPrincipal', () => {});
		return;
	}

	for (const ruta of archivos) {
		const rel = relativa(ruta, RAIZ_PROYECTO);
		if (HABLA_DE_KIN_NO_ENCABEZADO.has(rel)) continue;
		it(`${rel} enfoca un h1 o h2 ligado por bind:this`, () => {
			const fuente = readFileSync(ruta, 'utf-8');
			const errores = verificarDestinosDeFoco(fuente);
			expect(errores, errores.join('\n')).toEqual([]);
		});
	}
});

// Detecta si la ruta importa la máquina pura de fases. Si la
// importa, el invariante pasa a exigir una llamada a
// `enfocarPrincipal` por cada fase (no una sola que cubre todas).
function importaMaquinaDeFases(fuente: string): boolean {
	return /from\s+['"]\$lib\/sesion\/fases['"]/.test(fuente);
}

// Fases cuyo foco delega la página en un componente propio: el ref y la
// llamada a enfocarPrincipal viven junto al marcado que enfocan, y la
// página solo monta el componente en la rama de la fase.
const FASES_DELEGADAS: ReadonlyArray<{ fase: string; componente: string; ref: string }> = [
	{ fase: 'CIERRE', componente: 'src/lib/components/CierreSesion.svelte', ref: 'refCierre' },
	{ fase: 'DOLOR_SUSTITUTO', componente: 'src/lib/components/DolorSesion.svelte', ref: 'refDolorSustituto' },
	{ fase: 'DOLOR_POOL', componente: 'src/lib/components/DolorSesion.svelte', ref: 'refDolorPool' },
	{ fase: 'POST_SERIE', componente: 'src/lib/components/PostSerieSesion.svelte', ref: 'refPostSerieTitulo' },
];

// Para cada fase de la máquina, busca la condición que la nombra
// cerrada por `)` y seguida (con espacio opcional) por la llamada a
// `enfocarPrincipal`. El `)` que cierra la condición del if es lo
// que evita que la regex se trague la llamada de la siguiente rama
// del `else if` (con una ventana de N chars eso pasaba).
function verificarLlamadasPorFase(fuente: string, rel: string): string[] {
	const errores: string[] = [];
	for (const fase of SUBVISTAS) {
		const re = new RegExp(
			`subvista\\s*===\\s*'${fase}'\\)\\s*enfocarPrincipal\\(`,
			'g'
		);
		if (re.test(fuente)) continue;
		const delegada = FASES_DELEGADAS.find((d) => d.fase === fase);
		if (!delegada) {
			errores.push(`Falta enfocarPrincipal para la fase ${fase} en ${rel}`);
			continue;
		}
		const nombre = delegada.componente.split('/').pop()?.replace(/\.svelte$/, '') ?? '';
		if (!new RegExp(`<${nombre}\\b`).test(fuente)) {
			errores.push(`Falta <${nombre} en ${rel} para la fase ${fase}`);
			continue;
		}
		const fuenteComponente = readFileSync(join(RAIZ_PROYECTO, delegada.componente), 'utf-8');
		const sinComentario = sinComentarios(fuenteComponente);
		if (!sinComentario.includes(`enfocarPrincipal(${delegada.ref})`)) {
			errores.push(`Falta enfocarPrincipal(${delegada.ref}) en ${delegada.componente}`);
			continue;
		}
		const etiqueta = tagDelBind(limpiar(fuenteComponente), delegada.ref);
		if (etiqueta !== 'h1' && etiqueta !== 'h2') {
			errores.push(
				`enfocarPrincipal(${delegada.ref}) no esta ligado a un h1 o h2 en ${delegada.componente}`
			);
		}
	}
	return errores;
}
