// Comprobaciones de redacción compartidas por redaccion.test.ts y
// progreso-textos.test.ts, para no repetir la misma lógica en dos archivos.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

export type Entrada = { clave: string; valor: string };

const CITAS_AJENAS: Record<string, string> = {
	// Texto del sistema de Android, no de la app.
	'Permitir desde esta fuente': 'etiqueta de Android al instalar desde el navegador',
};

const RE_CITA = /«([^»]+)»/g;

const SUBCADENAS = ['tenés', 'podés', 'querés', 'sabés', 'hacé', 'tocá', 'elegí', 'escribí', 'mirá', 'inválid', 'incorrect', 'clic'];
const PALABRAS = new Set(['sos', 'arriba', 'abajo']);

export function oracionesDe(texto: string): string[] {
	return texto
		.split(/[.:;?!]+/)
		.map((s) => s.trim())
		.filter((s) => s.length > 0);
}

function limiteDe(clave: string): number {
	return clave.startsWith('M.consejos.') || clave.startsWith('M.kin.') ? 40 : 25;
}

export function fallosCitas(entradas: Entrada[], literales: Set<string>): string[] {
	const fallos: string[] = [];
	for (const { clave, valor } of entradas) {
		for (const m of valor.matchAll(RE_CITA)) {
			const cita = m[1];
			if (CITAS_AJENAS[cita] !== undefined) continue;
			if (!literales.has(cita)) fallos.push(`clave ${clave} cita texto que no existe en la app «${cita}»: "${valor}"`);
		}
	}
	return fallos;
}

export function fallosPuntosSuspensivos(entradas: Entrada[]): string[] {
	const fallos: string[] = [];
	for (const { clave, valor } of entradas) {
		if (valor.includes('...')) fallos.push(`clave ${clave} usa "..." en vez de "…": "${valor}"`);
	}
	return fallos;
}

export function fallosVoseo(entradas: Entrada[]): string[] {
	const fallos: string[] = [];
	for (const { clave, valor } of entradas) {
		const bajo = valor.toLowerCase();
		for (const s of SUBCADENAS) {
			if (bajo.includes(s)) fallos.push(`clave ${clave} usa "${s}": "${valor}"`);
		}
		for (const p of bajo.split(/[^a-záéíóúüñ]+/)) {
			if (PALABRAS.has(p)) fallos.push(`clave ${clave} usa "${p}" como palabra entera: "${valor}"`);
		}
	}
	return fallos;
}

export function fallosLongitud(entradas: Entrada[]): string[] {
	const fallos: string[] = [];
	for (const { clave, valor } of entradas) {
		for (const oracion of oracionesDe(valor)) {
			const n = oracion.split(/\s+/).filter((p) => p.length > 0).length;
			if (n > limiteDe(clave)) fallos.push(`clave ${clave} tiene una oración de ${n} palabras: "${oracion}"`);
		}
	}
	return fallos;
}

export function fallosFrasesIncompletas(entradas: Entrada[]): string[] {
	const fallos: string[] = [];
	for (const { clave, valor } of entradas) {
		const primera = valor.replace(/^[¡¿\s]+/, '').charAt(0);
		if (valor.includes('{') || valor.includes('}') || valor.includes('undefined')) {
			fallos.push(`clave ${clave} quedó sin completar: "${valor}"`);
		}
		if (valor.includes('  ') || /,\s*[.!?…]/.test(valor)) {
			fallos.push(`clave ${clave} tiene puntuación o espacios sobrantes: "${valor}"`);
		}
		if (/[a-záéíóúüñ]/.test(primera)) {
			fallos.push(`clave ${clave} no empieza con mayúscula: "${valor}"`);
		}
	}
	return fallos;
}

function* enlistarTs(raiz: string): Generator<string> {
	for (const entrada of readdirSync(raiz)) {
		const completa = join(raiz, entrada);
		if (statSync(completa).isDirectory()) {
			yield* enlistarTs(completa);
		} else if (entrada.endsWith('.ts') && !entrada.endsWith('.test.ts')) {
			yield completa;
		}
	}
}

export function literalesDeCodigo(): Set<string> {
	const lits = new Set<string>();
	const RE = /'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`/g;
	for (const raiz of ['src/lib/mensajes', 'src/lib/errores']) {
		for (const ruta of enlistarTs(raiz)) {
			const src = readFileSync(ruta, 'utf8');
			for (const m of src.matchAll(RE)) {
				for (const g of [m[1], m[2], m[3]]) {
					if (g !== undefined && g.length > 0) lits.add(g);
				}
			}
		}
	}
	return lits;
}
