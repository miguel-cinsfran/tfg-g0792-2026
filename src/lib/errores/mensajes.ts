// mensajesPara: traduce un código ERR-* a mensaje para el usuario.
// Fallback: incluye el code para que pueda reportarlo.

const mensajes: Record<string, string> = {
	'ERR-BOOT-CATALOGO':
		'No se pudo cargar el catálogo de ejercicios. Cierra la app y vuelve a abrirla. Si el error continúa, instala de nuevo la última versión.',
	'ERR-BOOT-DEXIE':
		'La base de datos local no responde. Cierra la app y vuelve a abrirla.',
	'ERR-BOOT-CONSTANTES':
		'No se pudieron cargar las reglas de entrenamiento. Cierra la app y vuelve a abrirla. Si el error continúa, instala de nuevo la última versión.',
	'ERR-DB-WRITE':
		'No se pudieron guardar los datos. Inténtalo de nuevo.',
	'ERR-DB-READ':
		'No se pudieron leer los datos. Inténtalo de nuevo.',
	'ERR-IMPORT-INVALID':
		'El archivo no tiene el formato esperado. Elige otro archivo.',
	'ERR-IMPORT-VERSION':
		'El archivo es de una versión anterior de la app. Exporta una copia nueva.',
	'ERR-IMPORT-NO-BACKUP':
		'El archivo no es una copia de seguridad de la app. Elige el archivo creado con «Exportar tus datos».',
	'ERR-IMPORT-TAMANO':
		'El archivo es demasiado grande para ser una copia de seguridad de la app. Elige el archivo creado con «Exportar tus datos».',
	'ERR-INESPERADO':
		'Se produjo un error. Si la app no responde, vuelve a Inicio.',
};

// Códigos de fallback que las rutas usan al traducir un error: la
// constante es la fuente única, no el string repetido en cada ruta.
export const CODIGO_LECTURA_FALLIDA = 'ERR-DB-READ';
export const CODIGO_ESCRITURA_FALLIDA = 'ERR-DB-WRITE';

export function mensajePara(code: string): string {
	return mensajes[code] ?? `Se produjo un error inesperado. Código: ${code}`;
}
