// Temas de la ayuda sobre la propia app, separados del manual de entrenamiento.
export const TEMAS_APP = {
	actualizar: {
		titulo: 'Actualizar la app',
		bloques: [
			{
				texto: 'En Configuración, «Buscar actualizaciones» abre en el navegador la página de descarga, que indica si hay una versión nueva.',
			},
			{
				texto: 'Al terminar la descarga, abre el archivo y acepta la instalación. Si Android lo solicita, activa «Permitir desde esta fuente».',
			},
			{
				texto: 'Al actualizar se conservan los datos. No desinstales la versión anterior.',
			},
			{
				texto: 'La app no notifica las versiones nuevas, porque funciona sin conexión.',
			},
		],
	},
	reportar: {
		titulo: 'Reportar un problema',
		bloques: [
			{
				texto: 'En Configuración, «Reportar un problema» reúne la versión de la app, los datos del teléfono y los últimos errores. Puedes agregar una descripción antes de compartir el reporte.',
			},
			{ texto: 'La app no envía el reporte. Tú eliges con quién compartirlo.' },
			{ texto: 'No incluye tu perfil, tus sesiones ni tus zonas con dolor.' },
		],
	},
} as const;
