// Estado de los consejos de Kin en el dispositivo: si están activados y
// cuáles ya se mostraron. Sin respuesta en el registro, la fábrica depende
// de si hay perfil: con perfil los consejos arrancan apagados.

import {
	guardarInterruptor,
	guardarTexto,
	leerInterruptor,
	leerTexto
} from '$lib/preferencias/guardadas';

const CLAVE_ACTIVADOS = 'consejos-de-kin';
const CLAVE_VISTOS = 'consejos-vistos';
const CLAVES_VIEJAS = ['consejos-mostrados', 'consejos-arranques'];

export type IdConsejo =
	| 'inicio'
	| 'ejercicios'
	| 'progreso'
	| 'perfil'
	| 'configuracion'
	| 'primer-entrenamiento';

function olvidarClavesViejas(): void {
	try {
		for (const clave of CLAVES_VIEJAS) localStorage.removeItem(clave);
	} catch {
		// Sin persistencia no hay claves viejas que borrar.
	}
}

function vistos(): IdConsejo[] {
	olvidarClavesViejas();
	const crudo = leerTexto(CLAVE_VISTOS);
	if (crudo === null) return [];
	try {
		const datos: unknown = JSON.parse(crudo);
		return Array.isArray(datos) ? (datos.filter((d) => typeof d === 'string') as IdConsejo[]) : [];
	} catch {
		return [];
	}
}

export function activados(hayPerfil = false): boolean {
	olvidarClavesViejas();
	return leerInterruptor(CLAVE_ACTIVADOS, !hayPerfil);
}

export function activar(encendidos: boolean): void {
	guardarInterruptor(CLAVE_ACTIVADOS, encendidos);
}

export function tocaMostrar(id: IdConsejo, hayPerfil = false): boolean {
	return activados(hayPerfil) && !vistos().includes(id);
}

export function marcarVisto(id: IdConsejo): void {
	const actuales = vistos();
	if (actuales.includes(id)) return;
	guardarTexto(CLAVE_VISTOS, JSON.stringify([...actuales, id]));
}

export function olvidarVistos(): void {
	guardarTexto(CLAVE_VISTOS, JSON.stringify([]));
}
