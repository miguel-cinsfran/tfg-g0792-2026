// Lógica de la página de actualizaciones, sin dependencias y sin red.
// Todo lo que viene de fuera se valida aquí antes de que la página lo muestre.
const SOLO_NUMEROS = /^\d+\.\d+\.\d+$/;
const PREFIJO_GITHUB = 'https://github.com/';
const MAX_NOVEDADES = 10;

export const TEXTO = {
	cargando: 'Buscando actualizaciones.',
	sinVersion: 'Todavía no hay versiones disponibles.',
	sinRed: 'No se pudo buscar actualizaciones. Comprueba la conexión a internet.',
	descargar: (version) => `Descargar la versión ${version}`,
	archivo: (megabytes) => megabytes === null
		? 'Archivo APK. Requiere Android 7.0 o versiones posteriores.'
		: `Archivo APK de ${megabytes} MB. Requiere Android 7.0 o versiones posteriores.`,
	actualizada: 'La app está actualizada.',
	instalada: (version) => `Versión instalada: ${version}.`,
	disponible: (version) => `Actualización disponible: versión ${version}.`,
	masReciente: (version) => `Versión más reciente: ${version}.`,
	novedades: (version) => `Novedades de la versión ${version}`,
};

export function versionDeHash(hash) {
	if (typeof hash !== 'string' || !hash.startsWith('#')) return null;
	const valor = hash.slice(1);
	return SOLO_NUMEROS.test(valor) ? valor : null;
}

export function compararVersiones(a, b) {
	const izquierda = a.split('.').map(Number);
	const derecha = b.split('.').map(Number);
	for (let i = 0; i < 3; i += 1) {
		if (izquierda[i] !== derecha[i]) return izquierda[i] < derecha[i] ? -1 : 1;
	}
	return 0;
}

export function versionDeTag(tag) {
	if (typeof tag !== 'string') return null;
	const valor = tag.startsWith('v') ? tag.slice(1) : tag;
	return SOLO_NUMEROS.test(valor) ? valor : null;
}

function recursoApk(datos) {
	const recursos = datos?.assets;
	if (!Array.isArray(recursos)) return null;
	for (const recurso of recursos) {
		const url = recurso?.browser_download_url;
		if (typeof url === 'string' && url.startsWith(PREFIJO_GITHUB) && url.endsWith('.apk')) {
			return recurso;
		}
	}
	return null;
}

export function urlDeDescarga(datos) {
	return recursoApk(datos)?.browser_download_url ?? null;
}

export function tamanoDeMB(recurso) {
	const size = recurso?.size;
	if (typeof size !== 'number' || !Number.isFinite(size) || size <= 0) return null;
	return (size / 1000000).toFixed(1).replace('.', ',');
}

export function novedadesDe(body) {
	if (typeof body !== 'string') return [];
	return body.split('\n')
		.map((linea) => linea.replace(/\r$/, ''))
		.filter((linea) => linea.startsWith('- '))
		.slice(0, MAX_NOVEDADES)
		.map((linea) => linea.slice(2).trim());
}

export function estadoDe(instalada, datos, codigo) {
	if (codigo === 404) {
		return { mensaje: TEXTO.sinVersion, detalle: null, descarga: null, novedades: [], publicada: null, error: false };
	}
	if (codigo !== 200 || datos === null || typeof datos !== 'object') {
		return { mensaje: TEXTO.sinRed, detalle: null, descarga: null, novedades: [], publicada: null, error: true };
	}
	const nueva = versionDeTag(datos.tag_name);
	if (nueva === null) {
		return { mensaje: TEXTO.sinRed, detalle: null, descarga: null, novedades: [], publicada: null, error: true };
	}
	const recurso = recursoApk(datos);
	if (recurso === null) {
		return { mensaje: TEXTO.sinVersion, detalle: null, descarga: null, novedades: [], publicada: null, error: false };
	}
	const descarga = {
		version: nueva,
		url: recurso.browser_download_url,
		tamano: tamanoDeMB(recurso),
	};
	const novedades = novedadesDe(datos.body);
	if (instalada === null) {
		return { mensaje: TEXTO.masReciente(nueva), detalle: null, descarga, novedades, publicada: nueva, error: false };
	}
	if (compararVersiones(instalada, nueva) >= 0) {
		return {
			mensaje: TEXTO.actualizada,
			detalle: TEXTO.instalada(instalada),
			descarga: null,
			novedades,
			publicada: nueva,
			error: false,
		};
	}
	return {
		mensaje: TEXTO.disponible(nueva),
		detalle: TEXTO.instalada(instalada),
		descarga,
		novedades,
		publicada: nueva,
		error: false,
	};
}
