import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { M } from '$lib/mensajes/ui';

// Recorrido estructural de las 27 pantallas con cabecera: lee cada
// archivo de ruta como texto (patrón de contraste-tokens.test.ts) y
// fija el contrato de la cabecera unificada. El orden real del DOM lo
// cubre Cabecera.test.ts; acá se fija que la pantalla usa el componente
// con el h1 dentro, sin cambios de texto, foco ni encabezados.

type Pantalla = {
	ruta: string;
	// Contenido esperado del h1: el literal o la interpolación {M.x.y}
	// tal cual aparece en el archivo. Más de un valor = ramas
	// {#if}/{:else} excluyentes (un solo h1 renderizado).
	titulos: string[];
	// El h1 no lleva bind:this (el foco va a una subvista, como en la
	// sesión, cuyo componente de cierre enfoca su h1).
	sinBinding?: boolean;
	// La rama de cierre queda fuera de la Cabecera: en CIERRE no hay
	// botón de salida a propósito.
	soloPrimeraRamaConCabecera?: boolean;
};

const PANTALLAS: Pantalla[] = [
	{ ruta: 'onboarding/objetivo', titulos: ['{M.onboarding.objetivo.titulo}'] },
	{ ruta: 'onboarding/dolor-preexistente', titulos: ['{M.onboarding.dolor.titulo}'] },
	{ ruta: 'onboarding/datos', titulos: ['{M.onboarding.datos.titulo}'] },
	{ ruta: 'onboarding/disponibilidad', titulos: ['{M.onboarding.disponibilidad.titulo}'] },
	{ ruta: 'onboarding/equipamiento', titulos: ['{M.onboarding.equipamiento.titulo}'] },
	{ ruta: 'onboarding/evaluacion/pull', titulos: ['{M.onboarding.evaluacion.pull.titulo}'] },
	{ ruta: 'onboarding/evaluacion/legs', titulos: ['{M.onboarding.evaluacion.legs.titulo}'] },
	{ ruta: 'onboarding/evaluacion/push', titulos: ['{M.onboarding.evaluacion.push.titulo}'] },
	{ ruta: 'onboarding/evaluacion/core', titulos: ['{M.onboarding.evaluacion.core.titulo}'] },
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
	{ ruta: 'config/importar', titulos: ['{M.configuracion.importar.titulo}'] },
	{ ruta: 'config/rehacer', titulos: ['{M.configuracion.rehacer.titulo}'] },
	{
		ruta: 'config/rehacer/confirmar',
		titulos: ['{M.configuracion.rehacerConfirmar.titulo}'],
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
	{ ruta: 'biblioteca/[id]', destino: '/biblioteca' },
	{ ruta: 'progreso/[id]', destino: '/progreso' },
	{ ruta: 'sesion', destino: '/' },
	{ ruta: 'config/audio', destino: '/config' },
	{ ruta: 'config/reportar', destino: '/config' },
	{ ruta: 'config', destino: '/perfil' },
	{ ruta: 'config/aspecto', destino: '/config/pantalla' },
	{ ruta: 'config/borrar', destino: '/config/tus-datos' },
	{ ruta: 'config/borrar/confirmar', destino: '/config/borrar' },
	{ ruta: 'config/datos', destino: '/config/plan' },
	{ ruta: 'config/dolor', destino: '/config' },
	{ ruta: 'config/equipamiento', destino: '/config/plan' },
	{ ruta: 'config/importar', destino: '/config/tus-datos' },
	{ ruta: 'config/objetivo', destino: '/config/plan' },
	{ ruta: 'config/rehacer', destino: '/config/plan' },
	{ ruta: 'config/rehacer/confirmar', destino: '/config/rehacer' },
	{ ruta: 'config/plan', destino: '/config' },
	{ ruta: 'config/sesion', destino: '/config' },
	{ ruta: 'config/pantalla', destino: '/config' },
	{ ruta: 'config/tus-datos', destino: '/config' },
];

describe('cabecera unificada en las pantallas con cabecera', () => {
	for (const pantalla of PANTALLAS) {
		it(`${pantalla.ruta} usa la cabecera unificada sin cambiar texto, foco ni encabezados`, () => {
			const archivo = readFileSync(`src/routes/${pantalla.ruta}/+page.svelte`, 'utf-8');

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

			// Las referencias a mensajes resuelven a texto visible.
			for (const titulo of pantalla.titulos) {
				if (titulo.startsWith('{M.')) {
					expect(resolverM(titulo).length).toBeGreaterThan(0);
				}
			}

			// El foco a la pantalla sigue vivo aunque el h1 no se bindee:
			// el componente del cierre enfoca su h1 y la página lo monta.
			if (pantalla.sinBinding) {
				const componente = readFileSync('src/lib/components/CierreSesion.svelte', 'utf-8');
				expect(componente).toMatch(/bind:this=\{refCierre\}/);
				expect(archivo).toMatch(/<\s*CierreSesion\b/);
			}
		});
	}
});

describe('etiquetadoPor nombra un encabezado presente', () => {
	const PANTALLAS_CON_GRUPO = [
		'config/aspecto',
		'config/objetivo',
		'config/dolor',
		'onboarding/objetivo',
		'onboarding/dolor-preexistente',
	];

	for (const ruta of PANTALLAS_CON_GRUPO) {
		it(`${ruta} apunta al encabezado que da nombre al grupo`, () => {
			const archivo = readFileSync(`src/routes/${ruta}/+page.svelte`, 'utf-8');
			const id = archivo.match(/const idTitulo = '([^']+)'/)?.[1];
			expect(id, 'declara el id del encabezado').toBeDefined();
			expect(archivo, 'el id pertenece a un encabezado de la pantalla').toMatch(
				new RegExp(`<h[12] id="${id}"`),
			);
		});
	}
});

describe('destino de retorno declarado por pantalla', () => {
	for (const retorno of RETORNOS) {
		it(`${retorno.ruta} vuelve a ${retorno.destino}`, () => {
			const archivo = readFileSync(`src/routes/${retorno.ruta}/+page.svelte`, 'utf-8');
			if (retorno.condicional) {
				// Caso Ayuda: ?de=config -> /config, resto history.back()
				expect(archivo, `${retorno.ruta} debe distinguir ?de=config`).toMatch(/searchParams\.get\('de'\)\s*===\s*'config'/);
				expect(archivo, `${retorno.ruta} debe ir a ${retorno.destino}`).toMatch(new RegExp(`goto\\(resolve\\('${retorno.destino}'\\)\\)`));
				expect(archivo, `${retorno.ruta} debe usar history.back()`).toMatch(/history\.back\(\)/);
			} else if (retorno.destino === '/biblioteca' || retorno.destino === '/progreso') {
				// El detalle usa history.back() con origen o goto a la lista
				expect(archivo, `${retorno.ruta} debe usar history.back()`).toMatch(/history\.back\(\)/);
				expect(archivo, `${retorno.ruta} debe poder ir a ${retorno.destino}`).toMatch(new RegExp(`goto\\(resolve\\('${retorno.destino}'\\)\\)`));
			} else {
				expect(archivo, `${retorno.ruta} debe volver a ${retorno.destino}`).toMatch(new RegExp(`goto\\(resolve\\('${retorno.destino}'\\)\\)`));
			}
		});
	}
});
