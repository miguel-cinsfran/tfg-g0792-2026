// Lo que Kin dice y lo que el lector oye mientras Kin se mueve.

export const kin = {
	saluda: 'Kin saluda',
	anteojos: 'Kin se acomoda los anteojos',
	mirar: 'Kin levanta la mirada',
	estirar: 'Kin se estira',
	respirar: 'Kin respira hondo',
	peso: 'Kin cambia el peso de pierna',
	musculos: 'Kin muestra los músculos',
	dePie: 'Kin, de pie',
	sentado: 'Kin, sentado',
	anunciosGestos: 'Anuncios de los gestos de Kin',
	ariaAnunciosGestos: {
		activado: 'Anuncios de los gestos de Kin: activados',
		desactivado: 'Anuncios de los gestos de Kin: desactivados'
	},
	estadoVisibleAnunciosGestos: {
		activado: 'Activados',
		desactivado: 'Desactivados'
	},
	dialogo: {
		anterior: 'Anterior',
		siguiente: 'Siguiente',
		pagina: (actual: number, total: number) => `Página ${actual} de ${total}`,
		bienvenida: {
			pagina1:
				'¡Te doy la bienvenida a Kinalan! Aquí armo tus entrenamientos con el peso del cuerpo, sin pesas ni máquinas, y te guío con sonidos y voz en cada serie. Kinalan está pensada para usarse con un lector de pantalla, ¡pero también puedes usarla si no tienes problemas de visión!',
			pagina2:
				'Antes de entrenar, necesito conocerte un poco: unas preguntas sobre ti, tu objetivo y tu tiempo, y cuatro pruebas cortas para medir tu nivel. Son unos diez minutos. ¿Empezamos?'
		}
	}
} as const;
