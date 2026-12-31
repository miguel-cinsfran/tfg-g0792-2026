// Últimos errores guardados en el teléfono para armar el reporte. No se
// guarda el mensaje: puede traer datos de la persona, y la pila lo repite
// al comienzo, a veces en varias líneas.
import paquete from '../../../package.json' with { type: 'json' };

export const CLAVE_REGISTRO = 'calistenia-errores';

const MAX_ERRORES = 20;
const VENTANA_DUPLICADO_MS = 5000;
const MAX_LINEAS_PILA = 6;

export interface ErrorGuardado {
	fecha: string;
	version: string;
	codigo: string;
	ruta: string;
	nombre: string;
	pila: string[];
}

function patronDeRuta(ruta: string): string {
	if (/^\/biblioteca\/movimiento\/[^/]+/.test(ruta)) return '/biblioteca/movimiento/[patron]';
	return ruta
		.replace(/^\/biblioteca\/[^/]+/, '/biblioteca/[id]')
		.replace(/^\/progreso\/[^/]+/, '/progreso/[id]')
		.replace(/^\/ayuda\/[^/]+/, '/ayuda/[tema]');
}

export function codigoDe(e: unknown, respaldo?: string): string {
	if (typeof e === 'object' && e !== null && 'code' in e) {
		const code = (e as { code?: unknown }).code;
		if (typeof code === 'string' && code.startsWith('ERR-')) return code;
	}
	if (respaldo !== undefined && respaldo.startsWith('ERR-')) return respaldo;
	return 'ERR-INESPERADO';
}

// La causa puede traer el nombre y la pila que distinguen el fallo. Se
// recorre hasta la última distinta y se corta si la cadena se cierra.
function causaRaiz(e: unknown): unknown {
	let actual = e;
	const vistos = new Set<object>();
	while (typeof actual === 'object' && actual !== null && 'causa' in actual) {
		if (vistos.has(actual)) break;
		vistos.add(actual);
		const siguiente = (actual as { causa?: unknown }).causa;
		if (typeof siguiente !== 'object' || siguiente === null || vistos.has(siguiente)) break;
		actual = siguiente;
	}
	return actual;
}

function nombreDe(e: unknown): string {
	const raiz = causaRaiz(e);
	if (raiz instanceof Error && raiz.name !== '') return raiz.name;
	if (typeof raiz === 'object' && raiz !== null && 'name' in raiz) {
		const nombre = (raiz as { name?: unknown }).name;
		if (typeof nombre === 'string' && nombre !== '') return nombre;
	}
	return 'Error';
}

function lineasDePila(e: unknown): string[] {
	const raiz = causaRaiz(e);
	if (!(raiz instanceof Error) || typeof raiz.stack !== 'string') return [];
	// Quitar antes el prefijo del mensaje evita que una línea del mensaje
	// que empiece con «at » se tome por una línea real.
	const prefijo = raiz.name !== '' ? `${raiz.name}: ${raiz.message}` : raiz.message;
	let pila = raiz.stack;
	if (prefijo !== '' && pila.startsWith(prefijo)) {
		pila = pila.slice(prefijo.length).replace(/^\r?\n/, '');
	}
	return pila
		.split('\n')
		.map((linea) => linea.trim())
		.filter((linea) => linea.startsWith('at '))
		.slice(0, MAX_LINEAS_PILA);
}

function esEntrada(datos: unknown): datos is ErrorGuardado {
	if (typeof datos !== 'object' || datos === null) return false;
	const e = datos as Record<string, unknown>;
	return (
		typeof e.fecha === 'string' &&
		typeof e.version === 'string' &&
		typeof e.codigo === 'string' &&
		typeof e.ruta === 'string' &&
		typeof e.nombre === 'string' &&
		Array.isArray(e.pila) &&
		e.pila.every((linea) => typeof linea === 'string')
	);
}

export function leerErrores(): ErrorGuardado[] {
	try {
		const crudo = localStorage.getItem(CLAVE_REGISTRO);
		if (crudo === null) return [];
		const datos: unknown = JSON.parse(crudo);
		return Array.isArray(datos) ? datos.filter(esEntrada) : [];
	} catch {
		return [];
	}
}

export function guardarError(e: unknown, ahora: number = Date.now(), codigo?: string): void {
	try {
		const ruta = typeof window === 'undefined' ? '/' : patronDeRuta(window.location.pathname);
		const codigoGuardado = codigo !== undefined && codigo.startsWith('ERR-')
			? codigo
			: codigoDe(e);
		const nombre = nombreDe(e);
		const pila = lineasDePila(e);
		const existentes = leerErrores();

		for (let i = existentes.length - 1; i >= 0; i--) {
			const anterior = existentes[i];
			// Las entradas están en orden: al salir de la ventana, las
			// anteriores ya no pueden repetir este error.
			if (ahora - Date.parse(anterior.fecha) >= VENTANA_DUPLICADO_MS) break;
			if (
				anterior.codigo === codigoGuardado &&
				anterior.nombre === nombre &&
				anterior.ruta === ruta &&
				anterior.pila[0] === pila[0]
			) {
				return;
			}
		}

		const entrada: ErrorGuardado = {
			fecha: new Date(ahora).toISOString(),
			version: paquete.version,
			codigo: codigoGuardado,
			ruta,
			nombre,
			pila,
		};
		localStorage.setItem(
			CLAVE_REGISTRO,
			JSON.stringify([...existentes, entrada].slice(-MAX_ERRORES)),
		);
	} catch {
		// Sin almacenamiento no hay reporte con errores, pero la app sigue.
	}
}

export function borrarErrores(): void {
	try {
		localStorage.removeItem(CLAVE_REGISTRO);
	} catch {
		// Nada que borrar si el almacenamiento no responde.
	}
}
