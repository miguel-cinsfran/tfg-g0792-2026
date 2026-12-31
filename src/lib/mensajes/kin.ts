// Lo que Kin dice y lo que el lector oye mientras Kin se mueve.

import type { Gesto } from '$lib/figuras/gestos-kin';

export const kin = {
	gestos: {
		toques: 'Kin da dos toques con el bastón',
		explorar: 'Kin recorre el piso con el bastón',
		paso: 'Kin da un paso con el bastón por delante',
		apoyar: 'Kin descansa las dos manos en el bastón',
		anteojos: 'Kin se acomoda los lentes',
		estirar: 'Kin estira los brazos hacia el techo',
		respirar: 'Kin respira hondo con una mano en el pecho',
		saludar: 'Kin saluda con una sonrisa',
		musculos: 'Kin muestra los músculos con orgullo',
		musculo: 'Kin dobla un brazo y muestra el músculo',
		vincha: 'Kin se acomoda la vincha',
		rodilla: 'Kin levanta una rodilla',
		puntas: 'Kin se pone en puntas de pie',
		sentadilla: 'Kin hace media sentadilla',
		ritmo: 'Kin sigue el ritmo',
		cintura: 'Kin posa con la mano en la cintura',
		golpe: 'Kin lanza dos golpes al aire',
		saltitos: 'Kin da dos saltitos de alegría',
		oreja: 'Kin escucha con una mano en la oreja',
		marcha: 'Kin marcha en el lugar',
		pies: 'Kin se estira hasta los pies',
		rodillas: 'Kin se abraza las rodillas',
		frente: 'Kin se seca la frente',
		dobla: 'Kin dobla una rodilla',
		'mover-pies': 'Kin mueve los pies',
		atras: 'Kin se echa hacia atrás',
		recorrer: 'Kin lee tu ficha en braille',
		pensar: 'Kin piensa con la mano en el mentón',
		rascar: 'Kin se rasca la cabeza',
		asentir: 'Kin dice que sí con la cabeza',
		mostrar: 'Kin te muestra la ficha',
		senalar: 'Kin da golpecitos en la ficha con el dedo',
		lejos: 'Kin se lleva una mano a la oreja y escucha a lo lejos',
		tantear: 'Kin prueba el escalón con el pie',
		abajo: 'Kin se inclina hacia los escalones',
		contar: 'Kin cuenta los días de la semana con los dedos',
		festejar: 'Kin festeja',
		girar: 'Kin se da vuelta de un lado al otro',
		tambalear: 'Kin se tambalea',
		suspirar: 'Kin suspira',
		buscar: 'Kin se agacha y busca en el piso',
		patear: 'Kin patea una piedrita',
		animarse: 'Kin levanta los brazos y sonríe',
		saltar: 'Kin salta la cuerda',
		'en-un-pie': 'Kin salta la cuerda en un pie',
		balancear: 'Kin se balancea con la cuerda',
		hombros: 'Kin sube y baja los hombros'
	} satisfies Record<Gesto, string>,
	demuestra: 'Kin deja el bastón y muestra el movimiento',
	dePie: 'Kin, de pie',
	sentado: 'Kin, sentado',
	triste: 'Kin, de pie, con la cabeza baja',
	festeja: 'Kin festeja con los brazos en alto',
	ariaCierre: 'Kin, con los brazos en alto',
	sonidos: {
		cuandoSeOye: 'Cuándo se oye',
		nombres: {
			inicio: 'Mientras se mueve',
			dobleToque: 'Al tocar a Kin',
			descanso: 'A la mitad del descanso',
			celebraSerie: 'Al terminar una serie',
			celebraSesion: 'Al completar la sesión',
			feliz: 'Cuando se ríe'
		}
	},
	anunciosGestos: 'Anuncios de los gestos de Kin',
	opcionesAnunciosGestos: {
		todos: {
			etiqueta: 'Todos',
			descripcion: 'El lector dice cada movimiento. Puede interrumpir lo que estás leyendo.'
		},
		algunos: {
			etiqueta: 'Algunos',
			descripcion: 'El lector dice un movimiento cada 30 segundos como mucho.'
		},
		ninguno: {
			etiqueta: 'Ninguno',
			descripcion: 'El lector no dice qué hace Kin.'
		}
	},
	dialogo: {
		anterior: 'Anterior',
		siguiente: 'Siguiente',
		pagina: (actual: number, total: number) => `Página ${actual} de ${total}`,
		bienvenida: {
			pagina1:
				'¡Te doy la bienvenida a Kinalan! Yo construyo tus entrenamientos con el peso del cuerpo, sin máquinas, y te guío con sonidos y voz. La app está pensada para usarse con un lector de pantalla, ¡y si no usas uno, también funciona!',
			pagina2:
				'Primero quiero conocerte. Te hago unas preguntas y después cuatro pruebas cortas para saber tu nivel. Son unos diez minutos. ¿Empezamos?'
		}
	}
} as const;
