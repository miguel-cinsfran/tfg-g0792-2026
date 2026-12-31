// Temas de la ayuda sobre la propia app, separados del manual de entrenamiento.
export const TEMAS_APP = {
	actualizar: {
		titulo: 'Actualizar la app',
		partes: [
			{
				parrafos: [
					'En Configuración, «Buscar actualizaciones» abre en el navegador la página de descarga, que indica si hay una versión nueva.'
				],
			},
			{
				parrafos: [
					'Al terminar la descarga, abre el archivo y acepta la instalación. Si Android lo solicita, activa «Permitir desde esta fuente».'
				],
			},
			{
				parrafos: ['Al actualizar se conservan los datos. No desinstales la versión anterior.'],
			},
			{
				parrafos: ['La app no notifica las versiones nuevas, porque funciona sin conexión.'],
			},
		],
	},
	reportar: {
		titulo: 'Reportar un problema',
		partes: [
			{
				parrafos: [
					'En Configuración, «Reportar un problema» reúne la versión de la app, los datos del teléfono y los últimos errores. Puedes agregar una descripción antes de compartir el reporte.'
				],
			},
			{
				parrafos: ['La app no envía el reporte. Tú eliges con quién compartirlo.'],
			},
			{
				parrafos: ['No incluye tu perfil, tus sesiones ni tus zonas con dolor.'],
			},
		],
	},
	recordatorios: {
		titulo: 'Recordatorios',
		partes: [
			{
				parrafos: [
					'Se activan en Configuración, Recordatorios. Eliges los días y la hora, y Android te muestra una notificación.'
				],
			},
			{
				subtitulo: 'Cuándo no llegan',
				parrafos: [
					'Si ya entrenaste ese día, si completaste la semana o si tienes una sesión sin terminar, no hay recordatorio.'
				],
			},
			{
				subtitulo: 'La racha',
				parrafos: [
					'Con «Avisar sobre la racha», un recordatorio te dice cuántas sesiones faltan, el día en que ya no puedes omitir ninguna. Llega como máximo una vez por semana. Si la racha se corta, te lo dice el lunes.'
				],
			},
			{
				subtitulo: 'Si dejas de abrir la app',
				parrafos: [
					'A las dos semanas llega un último recordatorio. Los demás vuelven cuando abres la app.'
				],
			},
			{
				subtitulo: 'El sonido',
				parrafos: [
					'Es propio de la app. «Cambiar sonido en Android» abre el ajuste del teléfono donde puedes elegir otro o quitarlo.'
				],
			},
			{
				subtitulo: 'Si llegan tarde',
				parrafos: [
					'Android puede demorarlos unos minutos para ahorrar batería. Si tardan mucho, permite que Kinalan use la batería sin restricciones, en la Configuración del teléfono.'
				],
			},
		],
	},
} as const;
