import { formatearDiaSemana, formatearSemanas } from './formato';
import { conNombre } from '$lib/ui/texto';

function cuerpoRachaKin(faltan: number, dias: number, ultimoDia: boolean, nombre: string | null): string {
	const cuenta = `${ultimoDia ? 'Nos falta 1 sesión y hoy es el último día' : `Nos faltan ${faltan} sesiones y hay ${dias} días, contando hoy`}. ¡Llegamos${conNombre(nombre)}!`;
	return cuenta;
}

function cuerpoRachaSinKin(faltan: number, dias: number, ultimoDia: boolean): string {
	return ultimoDia
		? 'Te falta 1 sesión y hoy es el último día.'
		: `Te faltan ${faltan} sesiones y hay ${dias} días, contando hoy.`;
}

export const recordatorios = {
	pantalla: {
		interruptor: 'Recordatorios',
		desactivados:
			'La app te recuerda entrenar los días y a la hora que elijas. Si ya entrenaste ese día, no te avisa.',
		avisoActivados: 'Recordatorios activados',
		avisoDesactivados: 'Recordatorios desactivados',
		sinPermiso: 'Android no permite que Kinalan muestre notificaciones.',
		botonPermitir: 'Permitir en Android',
		leyendaDias: 'Días',
		dias: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'] as const,
		rotuloHora: 'Hora',
		avisoHora: (hora: string) => `Hora: ${hora}`,
		proximo: (cuando: Date, hora: string) =>
			`Próximo recordatorio: ${formatearDiaSemana(cuando.getTime())} ${new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' }).format(cuando)}, ${hora}.`,
		sinProximo: 'Marca al menos un día para recibir recordatorios.',
		interruptorRacha: 'Avisar sobre la racha',
		avisoRachaActivado: 'Aviso de racha activado',
		avisoRachaDesactivado: 'Aviso de racha desactivado',
		botonPrueba: 'Probar recordatorio',
		avisoPrueba: 'El recordatorio de prueba llega en 3 segundos',
		botonSonido: 'Cambiar sonido en Android',
		notaFinal: 'Android puede demorarlo unos minutos para ahorrar batería.',
	},

	notificaciones: {
		canal: {
			nombre: 'Recordatorios',
			descripcion: 'Los días de entrenamiento y la racha',
		},
		dia: {
			titulo: 'Hoy toca entrenar',
			cuerposKin: [
				(nombre: string | null) => `Ya tengo la vincha puesta${conNombre(nombre)}. ¿Vamos?`,
				(nombre: string | null, minutos: number) =>
					`Te guardé la sesión de hoy${conNombre(nombre)}. Son hasta ${minutos} minutos.`,
				(nombre: string | null) =>
					`Llevo un rato saltando la cuerda${conNombre(nombre)}. ¿Me acompañas?`,
			],
			cuerpoSinKin: (minutos: number) => `Tu sesión está lista. Dura hasta ${minutos} minutos.`,
		},
		racha: {
			titulo: (semanas: number) => `Racha de ${formatearSemanas(semanas)}`,
			cuerpoKin: cuerpoRachaKin,
			cuerpoSinKin: cuerpoRachaSinKin,
		},
		perdida: {
			titulo: (semanas: number) => `Se cortó tu racha de ${formatearSemanas(semanas)}`,
			cuerpoKin: (nombre: string | null) =>
				`La semana pasada no llegamos${conNombre(nombre)}. Hoy empieza otra. ¿Vamos por una racha nueva?`,
			cuerpoSinKin: 'La semana pasada no completaste tus sesiones. Hoy puedes empezar una racha nueva.',
		},
		ultimo: {
			titulo: 'Cuando quieras volver',
			cuerpoKin: (nombre: string | null) =>
				`Hace dos semanas que no nos vemos${conNombre(nombre)}. Cuando vuelvas, empezamos suave. No te aviso más hasta que abras la app.`,
			cuerpoSinKin:
				'Hace dos semanas que no abres la app. Cuando vuelvas, la cantidad es menor. No hay más recordatorios hasta que la abras.',
		},
		prueba: {
			titulo: 'Así llega un recordatorio',
			cuerpo: 'Este es el sonido que oirás los días que elegiste.',
		},
	},
} as const;
