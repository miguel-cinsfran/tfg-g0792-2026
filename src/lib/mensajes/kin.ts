// Lo que Kin dice y lo que el lector oye mientras Kin se mueve.

import type { Gesto } from '$lib/figuras/gestos-kin';

export const kin = {
	prefijo: 'Kin: ',
	gestos: {
		anteojos: 'Kin se acomoda los lentes',
		mirar: 'Kin levanta la mirada',
		estirar: 'Kin se estira',
		respirar: 'Kin respira hondo',
		peso: 'Kin cambia el peso de pierna',
		saludar: 'Kin saluda',
		musculos: 'Kin muestra los músculos',
		vincha: 'Kin se acomoda la vincha',
		rodilla: 'Kin levanta una rodilla',
		puntas: 'Kin se pone en puntas de pie',
		sentadilla: 'Kin hace media sentadilla',
		ritmo: 'Kin lleva el ritmo con la cabeza',
		cintura: 'Kin pone las manos en la cintura',
		golpe: 'Kin lanza dos golpes al aire',
		saltitos: 'Kin da dos saltitos',
		oreja: 'Kin se lleva una mano a la oreja',
		marcha: 'Kin marcha en el lugar',
		pies: 'Kin se estira hasta los pies',
		rodillas: 'Kin se abraza las rodillas',
		frente: 'Kin se seca la frente',
		dobla: 'Kin dobla una rodilla',
		'mover-pies': 'Kin mueve los pies',
		atras: 'Kin se echa hacia atrás',
		recorrer: 'Kin repasa tu ficha de principio a fin',
		pensar: 'Kin se queda pensando',
		rascar: 'Kin se rasca la cabeza',
		asentir: 'Kin asiente',
		acercar: 'Kin se acerca la ficha',
		acomodar: 'Kin se acomoda',
		lejos: 'Kin mira a lo lejos',
		tantear: 'Kin tantea las baldosas con el pie',
		abajo: 'Kin mira las baldosas',
		festejar: 'Kin festeja',
		girar: 'Kin mira para un lado y para el otro',
		tambalear: 'Kin se tambalea',
		suspirar: 'Kin suspira',
		buscar: 'Kin busca por el piso',
		patear: 'Kin patea una piedrita',
		animarse: 'Kin levanta los brazos y se anima',
		saltar: 'Kin salta la cuerda',
		'en-un-pie': 'Kin salta la cuerda en un pie',
		balancear: 'Kin se balancea',
		hombros: 'Kin mueve los hombros'
	} satisfies Record<Gesto, string>,
	dePie: 'Kin, de pie',
	sentado: 'Kin, sentado',
	festeja: 'Kin festeja con los brazos en alto',
	ariaCierre: 'Kin, con los brazos en alto',
	sonidos: {
		cuandoSeOye: 'Cuándo se oye',
		nombres: {
			inicio: 'Mientras se mueve',
			dobleToque: 'Al tocar a Kin en Inicio',
			descanso: 'A la mitad del descanso',
			celebraSerie: 'Al terminar una serie',
			celebraSesion: 'Al completar la sesión',
			feliz: 'Cuando se ríe'
		}
	},
	anunciosGestos: 'Anuncios de los gestos de Kin',
	avisoAnunciosGestos: {
		activado: 'Anuncios de los gestos activados',
		desactivado: 'Anuncios de los gestos desactivados'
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
