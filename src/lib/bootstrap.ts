import type { Perfil } from '$lib/motor/schema';
import { popularCatalogo } from '$lib/catalogo/cargar';
import { obtenerCatalogo } from '$lib/catalogo/estado';
import { variantesDeMigracion } from '$lib/motor/variante-actual';
import { obtenerPerfil, actualizarPerfil } from '$lib/db/perfil';
import { obtenerEstadosTodos } from '$lib/db/estado';
import { db } from '$lib/db/db';
import { crearError } from '$lib/errores/crear';
import { marcar, medir } from '$lib/perf';

interface ResultadoBootstrap {
	perfil: Perfil | null;
}

let iniciada = false;
let perfilCache: Perfil | null = null;

export async function iniciarApp(): Promise<ResultadoBootstrap> {
	if (iniciada) {
		return { perfil: perfilCache };
	}
	const t0 = marcar();

	const data = import.meta.glob('/static/data/*.json', { eager: true }) as Record<
		string,
		{ default: unknown }
	>;
	const catalogoRaw = data['/static/data/catalogo.json']?.default;

	popularCatalogo(catalogoRaw);

	try {
		await db.perfil.count();
	} catch (e) {
		throw crearError('ERR-BOOT-DEXIE', 'No se pudo abrir la base de datos', e);
	}

	let resultado: Perfil | undefined;
	try {
		resultado = await obtenerPerfil();
	} catch (e) {
		throw crearError('ERR-BOOT-DEXIE', 'No se pudo leer el perfil', e);
	}

	// Un perfil anterior al cambio recibe sus variantes una sola vez, al
	// abrir la app: la usada más recientemente en cada cadena, o la inicial.
	if (resultado && resultado.variantes_actuales === undefined) {
		try {
			const estados = await obtenerEstadosTodos();
			const variantes_actuales = variantesDeMigracion(resultado, estados, obtenerCatalogo());
			resultado = { ...resultado, variantes_actuales };
			await actualizarPerfil({ variantes_actuales });
		} catch (e) {
			throw crearError('ERR-BOOT-DEXIE', 'No se pudieron migrar las variantes', e);
		}
	}

	// Sin perfil: null es la señal de "primera vez" para el caller.
	perfilCache = resultado ?? null;
	iniciada = true;
	medir('bootstrap', t0);
	return { perfil: perfilCache };
}
