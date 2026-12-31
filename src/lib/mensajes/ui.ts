// Mensajes de la interfaz en la carpeta mensajes/: aquí se edita lo que el
// lector pronuncia y los textos clave de la sesión, sin bucear en los
// componentes. Las entradas con parámetros son funciones que devuelven
// el texto final.
//
// Reglas: español neutro, sin siglas técnicas de cara al usuario (la
// palabra "RIR" está prohibida), números en cifras. Los mensajes de
// ERROR viven aparte, en lib/errores/mensajes.

import type { CategoriaImc } from '$lib/salud/imc';
import type { Nivel } from '$lib/motor/schema';
import type { Unidad } from './formato';
import { GRUPOS_AYUDA, TEMAS_AYUDA } from './ayuda';
import { configuracion } from './configuracion';
import { consejos } from './consejos';
import { kin } from './kin';
import { conNombre } from '$lib/ui/texto';
import { inicioSemana } from '$lib/motor/racha';
import { motivos } from './motivos';
import {
	enlistar,
	formatearCantidad,
	formatearDias,
	formatearDuracionSesion,
	formatearSemanas,
	formatearTiempo
} from './formato';
import { onboarding } from './onboarding';
import { recordatorios } from './recordatorios';
import { sesion } from './sesion';

export {
	formatearCantidad,
	formatearDuracionSesion,
	formatearSemanas,
	formatearTiempo
};
export type { Unidad } from './formato';
export type { GrupoAyuda, ParteAyuda, TemaAyuda } from './ayuda';

// Record y no cadena de ternarios: si mañana el cálculo del IMC gana una
// categoría, el compilador exige el texto en vez de devolver "normal".
const CATEGORIA_IMC: Record<CategoriaImc, string> = {
	bajo_peso: 'bajo peso',
	normal: 'normal',
	sobrepeso: 'sobrepeso',
	obesidad: 'obesidad',
};

/** Decimal con coma para lo visible (IMC). Intl con locale 'es' usa la
coma como separador (MDN: Intl.NumberFormat). */
const FORMATO_DECIMAL_ES = new Intl.NumberFormat('es', {
	minimumFractionDigits: 1,
	maximumFractionDigits: 1,
});

function lineaTipoDuracion(tipo: string, minutos: number, canceladaPorDolor: boolean): string {
	return `${tipo}, ${formatearDuracionSesion(minutos)}${canceladaPorDolor ? ', interrumpida por dolor' : ''}`;
}

const textoEquipo = (tieneAnclaje: boolean): string =>
	tieneAnclaje ? 'Con barra o anclaje' : 'Sin barra ni anclaje';

const diasEntrenados = (hechas: number, meta: number): string => hechas > meta ? `Días entrenados: ${hechas}.` : `Días entrenados: ${hechas} de ${meta}.`;

function nombreDeSemana(inicio: number, ahora: number): string {
	const semanaActual = inicioSemana(ahora);
	if (inicio === semanaActual) return 'Esta semana';
	const pasada = new Date(semanaActual);
	pasada.setDate(pasada.getDate() - 7);
	if (inicio === pasada.getTime()) return 'Semana pasada';
	const fecha = new Date(inicio);
	const diaYMes = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' }).format(fecha);
	return `Semana del ${diaYMes}${fecha.getFullYear() === new Date(ahora).getFullYear() ? '' : ` de ${fecha.getFullYear()}`}`;
}

const tituloDeSemana = (nombre: string, dias: number, meta: number, completa: boolean): string => completa ? `${nombre}, completa` : `${nombre}, ${dias} de ${meta} ${meta === 1 ? 'día' : 'días'}`;

export const M = {
	sesion,

	motivos,

	ayuda: {
		titulo: 'Ayuda',
		globo: (nombre: string): string =>
			`¿Tienes alguna duda${conNombre(nombre)}? Aquí está explicado cómo funciona todo. Mis consejos están al final.`,
		muestras: {
			caja: 'Escuchar la caja',
			bombo: 'Escuchar el bombo'
		},
		escucharDosRepeticiones: 'Escuchar dos repeticiones',
		autoria: 'Desarrollada por Miguel Ángel Insfrán Caballero',
		noEncontradoTitulo: 'Tema no encontrado',
		noEncontradoTexto:
			'Este tema no existe. Elige otro en la Ayuda.',
		grupos: GRUPOS_AYUDA,
		temas: TEMAS_AYUDA,
		interruptorConsejos: {
			nombre: 'Mostrar los consejos',
			aviso: {
				activado: 'Consejos activados',
				desactivado: 'Consejos desactivados'
			},
			visible: {
				activado: 'Activados',
				desactivado: 'Desactivados'
			}
		},
		botonVolverConsejos: 'Volver a ver los consejos',
		avisoVolverConsejos: 'Los consejos de Kin volverán a aparecer',
	},

	modal: {
		// Dos salidas del diálogo con nombres accesibles DISTINTOS: el
		// cierre del encabezado y el "Volver" del pie por defecto. Con
		// el mismo nombre, TalkBack no los distinguiría.
		cerrar: 'Cerrar',
		volver: 'Volver',
	},

	biblioteca: {
		titulo: 'Ejercicios',
		// La relación se dice con la misma etiqueta en la lista, en el
		// párrafo del detalle y en cada fila de la cadena.
		etiquetaRelacion: {
			actual: 'Variante actual',
			anterior_superada: 'Superada',
			siguiente: 'Siguiente variante',
			mas_adelante: 'Más adelante',
		},
		relacionConNivel: (relacion: string, nivel: string) =>
			`${relacion}, nivel ${nivel}`,
		relacionActual: (siguiente: string) =>
			`Es tu variante actual de este movimiento. La app propone pasar a ${siguiente} cuando completas todas las series con margen en dos chequeos semanales seguidos.`,
		relacionActualExtremo:
			'Es tu variante actual de este movimiento y la más exigente de la cadena.',
		relacionSuperada: (actual: string) => `Es anterior a tu variante actual, ${actual}.`,
		relacionSiguiente: (actual: string) =>
			`Es la siguiente después de tu variante actual, ${actual}.`,
		relacionMasAdelante: (actual: string) =>
			`Está más adelante en la cadena. Tu variante actual es ${actual}.`,
		relacionFueraEquipo: 'No está en tu plan porque requiere barra o anclaje.',
		relacionFueraDolor: (zonas: string) =>
			`No está en tu plan porque involucra ${zonas}, que marcaste con dolor al registrarte.`,
		relacionFueraEleccion: 'No está en tu plan porque dejaste fuera este movimiento.',
		tituloBajar: 'Bajar de variante',
		botonBajar: (destino: string) => `Bajar a ${destino}`,
		confirmarBajar: (destino: string, actual: string) =>
			`Desde la próxima sesión, ${destino} reemplaza a ${actual}.`,
		botonConfirmarBajar: 'Bajar',
		anuncioBajar: (destino: string) => `Variante actual: ${destino}.`,
		botonUsarVariante: 'Usar en mi plan',
		tituloCambiarVariante: 'Cambiar de variante',
		confirmarUsarVariante: (destino: string, actual: string, exigente: boolean) =>
			exigente
				? `Desde la próxima sesión, ${destino} reemplaza a ${actual}. Es más exigente. Si no completas las series, puedes volver a ${actual}.`
				: `Desde la próxima sesión, ${destino} reemplaza a ${actual}.`,
		botonConfirmarCambiar: 'Cambiar',
		botonDejarFuera: 'No incluir este movimiento',
		tituloDejarFuera: 'No incluir este movimiento',
		confirmarDejarFuera: (actual: string) =>
			`Desde la próxima sesión, tu plan no incluye ${actual} ni sus variantes. Con menos movimientos, alguna parte del cuerpo se trabaja menos.`,
		botonConfirmarDejarFuera: 'No incluir',
		anuncioDejarFuera: 'Movimiento fuera de tu plan.',
		tituloMaximoFuera: 'Ya hay dos movimientos fuera',
		cuerpoMaximoFuera: (a: string, b: string) =>
			`${a} y ${b} no están en tu plan. Para dejar fuera este, vuelve a incluir uno de ellos.`,
		tituloSinEjercicios: 'No se puede dejar fuera',
		cuerpoSinEjercicios: 'Sin este movimiento, una de tus sesiones no tendría ejercicios.',
		botonIncluir: 'Volver a incluir este movimiento',
		anuncioIncluir: 'Movimiento incluido en tu plan.',
		tituloCadena: 'Variantes de este movimiento',
		esteEjercicio: 'este ejercicio',
		nivelDeEjercicio: (nivel: string, enPausa: boolean) =>
			enPausa ? `En pausa por dolor, nivel ${nivel}` : `Nivel ${nivel}`,
		// El nombre accesible repite lo visible; solo baja la inicial,
		// porque va detrás de una coma.
		nombreFila: (nombre: string, visible: string) =>
			`${nombre}, ${visible.charAt(0).toLowerCase()}${visible.slice(1)}`,
		// Segunda línea cuando el perfil deja el ejercicio fuera: la
		// causa visible y leible por el lector.
		fueraPorAnclaje: 'Fuera de tu plan: requiere barra o anclaje',
		fueraPorDolor: (zonas: string) => `Fuera de tu plan: involucra ${zonas}`,
		fueraPorEleccion: 'Fuera de tu plan por decisión tuya',
		varianteDeMovimiento: (nombres: string[]) => nombres.length === 1 ? `Variante actual: ${nombres[0]}` : `Variantes actuales: ${enlistar(nombres)}`,
		movimientoEnPausa: (nombre: string) => `En pausa por dolor: ${nombre}`, cantidadDeEjercicios: (n: number) => `${n} ejercicios`,
		ordenDeVariantes: 'De la más fácil a la más exigente.', tituloDeCadena: (primera: string, ultima: string) => `De ${primera} a ${ultima}`,
		movimientoNoEncontrado: 'Movimiento no encontrado', textoMovimientoNoEncontrado: 'Este movimiento no está en el catálogo.',
		// Las frases compuestas viven enteras aquí: el lector las recorre
		// de corrido, y partidas nadie puede revisar cómo suenan.
		lineaNivel: (patron: string, nivel: Nivel) => `${patron}, nivel ${nivel}`,
		bloqueadoPorDolor: (zonas: string | null) =>
			zonas ? `En pausa por dolor en ${zonas.toLowerCase()}.` : 'En pausa por dolor.',
		fraseRevision: (fecha: string) => `El ${fecha} la app pregunta si la zona mejoró.`,
		anuncioReactivado: (nombre: string) => `Ejercicio reactivado: ${nombre}`,
		// Reactivación de un ejercicio bloqueado por dolor.
		botonReactivar: 'Reactivar ahora',
		tituloReactivar: 'Reactivar ejercicio',
		confirmarReactivar: 'El ejercicio vuelve a incluirse en tus sesiones.',
		botonRehabilitar: 'Sí, reactivar',
		cancelar: 'Cancelar',
		// Respaldo del título cuando el id no está en el catálogo.
		tituloRespaldo: 'Ejercicio',
		tituloNoEncontrado: 'Ejercicio no encontrado',
		textoNoEncontrado: 'Este ejercicio no está en el catálogo.',
	},

	progreso: {
		titulo: 'Progreso',
		cargando: 'Cargando…',
		semanaTitulo: 'Esta semana', diasEntrenados, semanaCompleta: 'Semana completa.', diasDeMeta: (hechas: number, meta: number) => hechas > meta ? 'días' : meta === 1 ? 'de 1 día' : `de ${meta} días`,
		faltanDias: (n: number) => `${n === 1 ? 'Falta 1 día' : `Faltan ${n} días`} para completar la semana.`,
		semanaPerdida: 'Esta semana ya no se completa. El lunes empieza otra.',
		rachaTitulo: 'Racha', diaRepetido: 'Dos sesiones en el mismo día cuentan como un solo día.',
		rachaSemanas: (n: number) => n === 0 ? '0 semanas' : n === 1 ? '1 semana' : `${n} semanas seguidas`,
		rachaExplicacion: (meta: number) => `Cada semana en la que entrenas al menos ${formatearDias(meta)} suma una. Si una semana no llegas, la racha vuelve a cero.`,
		mejorRacha: (n: number) => `Mejor racha: ${formatearSemanas(n)}`,
		completaste: (n: number) => `Sesiones completadas: ${n}`,
		historialTitulo: 'Historial de sesiones',
		nombreSemana: nombreDeSemana, tituloSemana: tituloDeSemana,
		tituloFilaConHora: (fecha: string, hora: string) => `${fecha}, ${hora}`,
		botonSemanasAnteriores: 'Ver semanas anteriores', reportesDolorTitulo: 'Reportes de dolor',
		botonIniciarPrimeraSesion: 'Iniciar primera sesión',
		sinSesiones: 'Todavía no hay sesiones.',
		// Un reporte se lee entero en una parada. Sin zonas no hay dos
		// puntos ni texto de respaldo.
		reporteDolor: (fecha: string, nombre: string, zonas: string[], enPausa: boolean) => {
			const detalle = zonas.length > 0 ? `: ${enlistar(zonas)}` : '';
			return `${fecha}, ${nombre}${detalle}. ${enPausa ? 'En pausa.' : 'Reactivado.'}`;
		},
		// La duración pasa por formatearDuracionSesion para que una sesión
		// corta no se lea "0 segundos", y el verbo de la cancelación es el
		// mismo que usan el anuncio y el encabezado del cierre de sesión.
		lineaTipoDuracion,
		resumenSesionHistorial: (
			fecha: string,
			tipo: string,
			minutos: number,
			canceladaPorDolor: boolean
		) => `${fecha}, ${lineaTipoDuracion(tipo, minutos, canceladaPorDolor)}`,
		// Reemplazo cuando un ejercicio del historial dejó de estar en el
		// catálogo: el id técnico ('ej-001-...') se deletrea sin sentido
		// en lector de pantalla.
		ejercicioNoDisponible: 'Ejercicio no disponible',
		// La unidad llega de medido_en; null es un ejercicio que ya no
		// está en el catálogo, al que no se le puede atribuir unidad.
		cantidadSerie: (n: number, unidad: Unidad | null) =>
			unidad === null ? String(n) : formatearCantidad(n, unidad),
		serie: (numero: number, cantidad: string) => `Serie ${numero}: ${cantidad}`,
		sinCompletar: 'sin completar',
		dolorZonas: (zonas: string[]) => `Dolor: ${enlistar(zonas.map((z) => z.toLowerCase()))}.`,
		tituloNoEncontrado: 'Sesión no encontrada',
		textoNoEncontrado: 'Esta sesión no está en el historial.',
	},

	inicio: {
		titulo: 'Tu entrenamiento',
		cargando: 'Cargando…',
		botonEmpezarEntrenamiento: 'Iniciar entrenamiento',
		// Con una sesión guardada, el botón dice a dónde lleva: reanudar.
		botonEmpezarEntrenamientoSesion: 'Reanudar sesión',
		botonCompletarRegistro: 'Completar registro',
		// Card del ejercicio en pausa por dolor.
		ejercicioEnPausaTitulo: '¿El dolor continúa?',
		enPausa: (zona: string, ejercicio: string, dias: number | null) =>
			dias === null
				? `Reportaste dolor en ${zona} con ${ejercicio}.`
				: `Hace ${dias} ${dias === 1 ? 'día' : 'días'} reportaste dolor en ${zona} con ${ejercicio}.`,
		zonaSinDetalle: 'alguna zona',
		botonSinDolor: 'Sin dolor',
		botonSigueMolestando: 'El dolor continúa',
		botonLoDecidoMasTarde: 'Más tarde',
		atencionTitulo: 'Atención',
		atencionTexto: 'Si el dolor continúa, consulta a un médico antes de volver a entrenar.',
		proximaSesionTitulo: 'Tu próxima sesión', minutos: (n: number) => n === 1 ? 'minuto' : 'minutos', ejercicios: (n: number) => n === 1 ? 'ejercicio' : 'ejercicios',
		proximaSesionResumen: (tipo: string, ejercicios: number, minutos: number) =>
			`${tipo}, ${ejercicios} ${ejercicios === 1 ? 'ejercicio' : 'ejercicios'}, unos ${formatearTiempo(minutos * 60)}`,
		nombreBotonKin: (texto: string) => `Kin: ${texto}`,
		patronesSinPool: (patrones: string) =>
			`Hoy no hay ejercicios de ${patrones} compatibles con tus zonas con dolor.`,
		progresoTitulo: 'Esta semana',
		progresoResumen: diasEntrenados,
		racha: (n: number) => `Racha: ${formatearSemanas(n)}`,
		anuncioEjercicioHabilitado: 'Ejercicio reactivado',
		anuncioRevisionReprogramada:
			'La pausa se extendió 28 días. Si el dolor continúa, consulta a un médico.',
	},

	onboarding,

	kin,

	consejos,

	configuracion,

	recordatorios,

	perfil: {
		titulo: 'Perfil',
		cargando: 'Cargando…',
		// Sin perfil la pantalla se reduce al botón de registro.
		sinPerfil: 'Completar registro',

		resumen: {
			datosPersonales: 'Datos personales', datosPersonalesDetalle: (nombre: string, edad: number) => `${nombre}, ${edad} años`,
			datosPersonalesFila: (detalle: string) => `Datos personales: ${detalle}`, objetivoFila: (etiqueta: string) => `Objetivo: ${etiqueta}`,
			diasPorSemana: 'Días por semana', diasSemana: (n: number) => `Días por semana: ${n}`,
			duracionTitulo: 'Duración', duracion: (minutos: number) => `Duración: hasta ${formatearTiempo(minutos * 60)}`,
			duracionCorta: (minutos: number) => `Hasta ${formatearTiempo(minutos * 60)}`, equipoTitulo: 'Equipo',
			equipoDetalle: textoEquipo, equipo: (tieneAnclaje: boolean) => `Equipo: ${textoEquipo(tieneAnclaje).toLowerCase()}`,
			dolorFila: (detalle: string) => `Dolor: ${detalle}`, fueraDeTuPlan: 'Fuera de tu plan',
			imcTitulo: 'Índice de masa corporal',
			imcValor: (valor: number) => FORMATO_DECIMAL_ES.format(valor),
			categoriaImc: (categoria: CategoriaImc) => CATEGORIA_IMC[categoria],
			imcFaltaPeso: 'No disponible. Ingresa tu peso para ver el IMC.',
			imcFaltaAltura: 'No disponible. Ingresa tu altura para ver el IMC.',
			imcFaltaAmbos: 'No disponible. Ingresa tu peso y tu altura para ver el IMC.',
			imcSalvedad: 'Es un indicador general y no mide la grasa corporal.',
			fueraPorDolor: 'Tu plan no incluye los ejercicios que involucran tus zonas con dolor.',
			dejasteFuera: (nombres: string[]) => `Dejaste fuera de tu plan: ${enlistar(nombres)}.`,
			botonConfiguracion: 'Configuración'
		}
	},

	navegacion: {
		// Pestañas de la barra inferior y su nombre accesible.
		inicio: 'Inicio',
		ejercicios: 'Ejercicios',
		progreso: 'Progreso',
		perfil: 'Perfil',
		// Sufijo del aria-label de la pestaña activa: "Inicio seleccionada".
		seleccionada: ' seleccionada',
		navegacionPrincipal: 'Navegación principal',
		pestania: 'pestaña',
		// Aviso del doble atrás y pantalla de error fatal del layout.
		avisoSalir: 'Toca Atrás otra vez para salir',
		botonReintentar: 'Reintentar',
		tituloError: 'Error',
		tituloNoEncontrada: 'Esta pantalla no existe',
		tituloErrorRuta: 'Se produjo un error',
		textoErrorRuta: 'Vuelve a Inicio e inténtalo de nuevo.',
		botonVolverAlInicio: 'Volver al inicio'
	},

	componentes: {
		cronometro: {
			empezar: 'Iniciar',
			detener: 'Detener',
			// Cuenta atrás previa al conteo: 5 s para ponerse en posición.
			cancelar: 'Cancelar',
			ya: 'Ya',
			cuentaAtras: (n: number) => `Ponte en posición: ${n}`,
			// El tiempo ya viene formateado (formatearTiempo en el
			// componente): aquí vive solo el prefijo del anuncio.
			tiempo: (tiempo: string) => `Tiempo: ${tiempo}`
		},
		temporizador: {
			descanso: 'Descanso',
			// Singular con una sola unidad: el tiempo llega formateado y empieza con "1 ".
			faltan: (tiempo: string) => `${tiempo.startsWith('1 ') ? 'Falta' : 'Faltan'} ${tiempo}`,
			menosDe: (tiempo: string) => `menos de ${tiempo}`
		},
		contadorReps: {
			grupoRepeticiones: 'Repeticiones',
			grupoSegundos: 'Segundos',
			grupoPorcentaje: 'Porcentaje',
			restarSegundo: 'Restar un segundo',
			sumarSegundo: 'Sumar un segundo',
			restarCincoPorCiento: 'Restar cinco por ciento',
			sumarCincoPorCiento: 'Sumar cinco por ciento',
			quitarRepeticion: 'Quitar una repetición',
			agregarRepeticion: 'Agregar una repetición',
			anuncioPorCiento: (n: number) => `${n} por ciento`,
			anuncioCantidad: (valor: number, unidad: string) => `${valor} ${unidad}`
		},
		importarRespaldo: {
			etiquetaBoton: 'Importar y reemplazar tus datos',
			eligeArchivo: 'Elige el archivo de la copia de seguridad.',
			datosImportados: 'Datos importados',
			etiquetaArchivo: 'Copia de seguridad (.json)'
		},
		botonVolver: {
			atras: 'Atrás'
		},
		barraAccion: {
			accionesPantalla: 'Acciones de la pantalla'
		},
		descripcionEjercicio: {
			posicionInicial: 'Posición inicial',
			ejecucion: 'Ejecución',
			referenciasPropioceptivas: 'Cómo comprobar la postura',
			erroresComunes: 'Errores comunes'
		},
		progresoOnboarding: {
			pasoDe: (paso: number, total: number) => `Paso ${paso} de ${total}`
		}
	}
} as const;
