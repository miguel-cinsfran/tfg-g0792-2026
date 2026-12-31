// Guarda contra piezas huérfanas: componentes sin importar y claves de mensajes sin renderizar.
// Verifica efectos (que algo quedó sin usar) no formas.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { M } from '$lib/mensajes/ui';

// Delegados: rinden parte de una pantalla pero viven fuera de su
// +page.svelte, así sus claves cuentan como usadas en esa pantalla.
const DELEGADOS: ReadonlySet<string> = new Set<string>([
	'src/routes/onboarding/evaluacion/PruebaRepeticiones.svelte',
	'src/routes/perfil/DisponibilidadDelPlan.svelte',
]);

// Las pantallas importan módulos de src/lib que también eligen textos de M.
const MODULOS_LIB_IMPORTADOS: ReadonlySet<string> = new Set<string>([
	'src/lib/onboarding/validacion-datos.ts',
	'src/lib/kin/escenas-de-pestanas.ts',
	'src/lib/recordatorios/planificar.ts',
	'src/lib/recordatorios/texto-del-aviso.ts',
	'src/lib/recordatorios/avisos-android.ts',
	'src/lib/catalogo/linea-de-movimiento.ts',
]);

function* listarSvelteComponentes(raiz: string): Generator<string> {
	for (const entrada of readdirSync(raiz)) {
		const completa = join(raiz, entrada);
		const stat = statSync(completa);
		if (stat.isDirectory()) {
			yield* listarSvelteComponentes(completa);
		} else if (entrada.endsWith('.svelte') && !entrada.endsWith('Test.svelte')) {
			yield completa;
		}
	}
}

function* listarArchivosSrc(raiz: string): Generator<string> {
	for (const entrada of readdirSync(raiz)) {
		const completa = join(raiz, entrada);
		const stat = statSync(completa);
		if (stat.isDirectory()) {
			yield* listarArchivosSrc(completa);
		} else if ((completa.endsWith('.svelte') || completa.endsWith('.ts')) && !completa.includes('.test.')) {
			// Las pruebas quedan fuera a propósito: un componente que solo
			// importa su propia prueba está huérfano igual, y contarlas
			// hacía que la guarda lo diera por usado.
			yield completa;
		}
	}
}

function colectarClaves(obj: unknown, prefijo: string, out: Map<string, unknown>): void {
	if (typeof obj === 'string' || typeof obj === 'function') {
		out.set(prefijo, obj);
		return;
	}
	if (Array.isArray(obj)) {
		if (obj.length > 0 && typeof obj[0] === 'string') out.set(prefijo, obj);
		return;
	}
	if (obj !== null && typeof obj === 'object') {
		for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
			colectarClaves(v, `${prefijo}.${k}`, out);
		}
	}
}

describe('guarda de huérfanos', () => {
	it('ningún componente de src/lib/components queda sin importar en src', () => {
		const componentes = [...listarSvelteComponentes('src/lib/components')];
		const archivosSrc = [...listarArchivosSrc('src')];
		const huerfanos: string[] = [];
		for (const comp of componentes) {
			const base = comp.split('/').pop()!.replace('.svelte', '');
			const usado = archivosSrc.some((ruta) => {
				if (ruta === comp) return false;
				const contenido = readFileSync(ruta, 'utf-8');
				return contenido.includes(`${base}.svelte`) || new RegExp(`import\\s+.*\\b${base}\\b`).test(contenido);
			});
			const usadoAmplio = usado || archivosSrc.some((ruta) => {
				if (ruta === comp) return false;
				return readFileSync(ruta, 'utf-8').includes(comp.replace('src/', ''));
			});
			if (!usadoAmplio) huerfanos.push(comp);
		}
		expect(huerfanos, `componentes huérfanos: ${huerfanos.join(', ')}`).toEqual([]);
	});

	it('ninguna clave de M queda sin renderizar en una pantalla', () => {
		const mapa = new Map<string, unknown>();
		colectarClaves(M, 'M', mapa);
		const pantallas = [...listarArchivosSrc('src/routes').filter((p) => p.endsWith('+page.svelte') || p.endsWith('+layout.svelte') || p.endsWith('+error.svelte')), ...DELEGADOS];
		// src/lib/sesion cuenta también: la cuenta hablada usa claves de M
		// sin ser un componente.
		const componentes = [...listarArchivosSrc('src/lib/components'), ...listarArchivosSrc('src/lib/sesion'), ...MODULOS_LIB_IMPORTADOS];
		const huerfanas: string[] = [];
		for (const [clave, valor] of mapa.entries()) {
			const usadaEnPantalla = pantallas.some((ruta) => readFileSync(ruta, 'utf-8').includes(clave));
			const usadaEnComponente = componentes.some((ruta) => readFileSync(ruta, 'utf-8').includes(clave));
			if (usadaEnPantalla || usadaEnComponente) continue;
			// Caso nivel: acceso dinámico via M.onboarding.resumen.nivel[clave]
			if (clave.startsWith('M.onboarding.resumen.nivel.')) {
				const padre = 'M.onboarding.resumen.nivel';
				const padreUsado = pantallas.some((r) => readFileSync(r, 'utf-8').includes(padre)) || componentes.some((r) => readFileSync(r, 'utf-8').includes(padre));
				if (padreUsado) continue;
			}
			// Caso ayuda: acceso dinámico via M.ayuda.temas[id] desde el
			// índice y la pantalla de tema, que recorren grupos y temas
			if (clave.startsWith('M.ayuda.temas.')) {
				const padre = 'M.ayuda.temas';
				const padreUsado = pantallas.some((r) => readFileSync(r, 'utf-8').includes(padre)) || componentes.some((r) => readFileSync(r, 'utf-8').includes(padre));
				if (padreUsado) continue;
			}
			// Caso motivos: acceso dinámico via M.motivos.frases[id] desde
			// el componente, que recorre los motivos del ejercicio.
			if (clave.startsWith('M.motivos.frases.')) {
				const padre = 'M.motivos.frases';
				const padreUsado = pantallas.some((r) => readFileSync(r, 'utf-8').includes(padre)) || componentes.some((r) => readFileSync(r, 'utf-8').includes(padre));
				if (padreUsado) continue;
			}
			// Caso reporte: las etiquetas del texto salen de reporte.ts,
			// que arma el pre que la pantalla renderiza desde el padre.
			if (clave.startsWith('M.configuracion.reportar.')) {
				const padre = 'M.configuracion.reportar';
				const padreUsado = pantallas.some((r) => readFileSync(r, 'utf-8').includes(padre));
				if (padreUsado) continue;
			}
			// Caso gestos: acceso dinámico via M.kin.gestos[gesto] desde los
			// componentes, que recorren las fichas de los gestos de Kin.
			if (clave.startsWith('M.kin.gestos.')) {
				const padre = 'M.kin.gestos';
				const padreUsado = pantallas.some((r) => readFileSync(r, 'utf-8').includes(padre)) || componentes.some((r) => readFileSync(r, 'utf-8').includes(padre));
				if (padreUsado) continue;
			}
			if (typeof valor === 'string' && pantallas.some((r) => readFileSync(r, 'utf-8').includes(valor))) continue;
			huerfanas.push(clave);
		}
		expect(huerfanas, `claves huérfanas: ${huerfanas.join(', ')}`).toEqual([]);
	});
});
