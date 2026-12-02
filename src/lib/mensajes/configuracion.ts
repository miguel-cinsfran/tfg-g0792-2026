// Textos de la configuración.
import { formatearDias, formatearTiempo } from './formato';

export const configuracion = {
	// Guardar y Cancelar viven a nivel de dominio: las cuatro
	// pantallas con formulario los comparten sin repetir el literal.
	guardar: 'Guardar',
	cancelar: 'Cancelar',

	indice: {
		titulo: 'Configuración',
		cargando: 'Cargando...',
		completarRegistro: 'Completar el registro',
		// Anuncio al exportar; el mismo texto lo usa config/borrar.
		copiaGuardada: 'Copia guardada',
		// La lista raíz agrupada por sección, en el orden de la
		// pantalla: el título de la sección y sus filas.
		plan: {
			titulo: 'Tu plan',
			objetivo: 'Objetivo',
			diasPorSemana: 'Días por semana',
			diasFila: (n: number) => `Días por semana: ${n}`,
			duracion: 'Duración',
			duracionFila: (minutos: number) => `Duración: ${formatearTiempo(minutos * 60)}`,
			duracionCorta: (minutos: number) => formatearTiempo(minutos * 60),
			tusDatos: 'Datos personales',
			equipo: 'Equipo',
			equipoValor: (tieneAnclaje: boolean) =>
				tieneAnclaje ? 'Con barra o anclaje' : 'Sin barra ni anclaje'
		},
		sonidoYMusica: {
			titulo: 'Sonido y música',
			efectosYMusica: 'Efectos y música'
		},
		consejos: {
			titulo: 'Consejos',
			mostrar: 'Mostrar consejos',
			anunciar: 'Anunciar el consejo al entrar',
			// aria-label: el lector anuncia etiqueta y estado en un solo gesto.
			mostrarEstado: {
				activado: 'Mostrar consejos: activado',
				desactivado: 'Mostrar consejos: desactivado'
			},
			anunciarEstado: {
				activado: 'Anunciar el consejo al entrar: activado',
				desactivado: 'Anunciar el consejo al entrar: desactivado'
			},
			// Aviso al togglear, patrón de "La pantalla permanece encendida".
			mostrarAviso: {
				activado: 'Los consejos aparecen en la portada',
				desactivado: 'Los consejos dejan de aparecer'
			},
			anunciarAviso: {
				activado: 'El consejo se anuncia al entrar',
				desactivado: 'El consejo ya no se anuncia'
			}
		},
		// Estado visible de las filas con interruptor: los toggles de
		// consejos y pantalla encendida muestran 'Activado'/'Desactivado'.
		estado: {
			activado: 'Activado',
			desactivado: 'Desactivado'
		},
		tuEvaluacion: {
			titulo: 'Tu evaluación',
			volverAHacerEvaluacion: 'Volver a hacer la evaluación'
		},
		dolor: {
			titulo: 'Dolor',
			zonasConDolor: 'Zonas con dolor',
			// Primera línea de la fila: las zonas declaradas o ninguna.
			zonasFila: (detalle: string) => `Zonas con dolor: ${detalle}`,
			// Segunda línea, solo si hay ejercicios en pausa por dolor
			// reportado en sesión: singular y plural.
			enPausa: (n: number) => (n === 1 ? '1 ejercicio en pausa' : `${n} ejercicios en pausa`)
		},
		tusDatos: {
			titulo: 'Copia de seguridad',
			exportarTusDatos: 'Exportar tus datos',
			importarDatos: 'Importar datos',
			borrarTodo: 'Borrar todo'
		},
		general: {
			titulo: 'General',
			mantenerPantallaEncendida: 'Mantener la pantalla encendida durante el entrenamiento'
		},
		// El aria-label del interruptor repite el nombre con el
		// estado: el lector anuncia ambos en un solo gesto.
		pantallaEncendida: {
			activado: 'Mantener la pantalla encendida durante el entrenamiento: activado',
			desactivado: 'Mantener la pantalla encendida durante el entrenamiento: desactivado'
		},
		// Anuncio al alternar; la región live dice lo mismo que la fila.
		pantallaEncendidaAviso: {
			activado: 'La pantalla permanece encendida',
			desactivado: 'La pantalla puede apagarse'
		},
		informacion: {
			titulo: 'Información',
			acercaDe: 'Acerca de'
		}
	},

	acerca: {
		titulo: 'Acerca de',
		version: (version: string) => `Versión ${version}`,
		hechaPor: 'Hecha por Miguel Ángel Insfrán Caballero',
		datosLocales:
			'Tus datos no salen del teléfono: la aplicación funciona sin conexión y no envía nada a ningún servidor.'
	},

	objetivo: {
		titulo: 'Objetivo',
		cargando: 'Cargando...',
		eligeTuObjetivo: 'Elige tu objetivo',
		// Elegir aplica al instante: el aviso nombra el valor nuevo.
		avisoAplicado: (etiqueta: string) => `Objetivo: ${etiqueta}`
	},

	aspecto: {
		titulo: 'Aspecto',
		leyenda: 'Elige cómo se ve la aplicación',
		sistemaEtiqueta: 'Según el teléfono',
		sistemaDescripcion: 'Claro u oscuro, igual que el resto del teléfono.',
		claroEtiqueta: 'Claro',
		claroDescripcion: 'Fondo claro y texto oscuro.',
		oscuroEtiqueta: 'Oscuro',
		oscuroDescripcion: 'Fondo oscuro y texto claro. Puede molestar menos si la luz te incomoda.',
		contrasteEtiqueta: 'Alto contraste',
		contrasteDescripcion:
			'Negro, blanco y amarillo, con bordes marcados. Pensado para baja visión.',
		// Elegir aplica al instante: el aviso nombra la opción nueva.
		avisoAplicado: (etiqueta: string) => `Aspecto: ${etiqueta}`
	},

	disponibilidad: {
		eligeLosDias: 'Elige los días',
		duracionSesion: 'Duración de la sesión',
		opcionDias: (n: number) => `${formatearDias(n)} por semana`,
		opcionDuracion: (minutos: number) => `${formatearTiempo(minutos * 60)} por sesión`,
		// Elegir aplica al instante y cierra la ventana: el aviso
		// nombra el valor nuevo, igual que la fila.
		avisoDias: (n: number) => `Días por semana: ${n}`,
		avisoDuracion: (minutos: number) => `Duración: ${formatearTiempo(minutos * 60)}`
	},

	datos: {
		titulo: 'Datos personales',
		cargando: 'Cargando...',
		introduccion:
			'Edita tu nombre, edad, peso y altura. El peso y la altura son opcionales y solo sirven para mostrarte el índice de masa corporal; el plan de entrenamiento no cambia.',
		sobreTi: 'Sobre ti',
		medidas: 'Medidas',
		// Etiquetas de los campos del formulario.
		campos: {
			nombre: 'Nombre',
			edad: 'Edad',
			peso: 'Peso',
			altura: 'Altura',
			// Ids técnicos de aria-describedby: la unidad del campo y
			// su error. Viven acá para que la ruta no tenga cadenas.
			unidadPeso: 'unidad-datos-peso',
			unidadAltura: 'unidad-datos-altura',
			errorNombre: 'error-datos-nombre',
			errorEdad: 'error-datos-edad',
			errorPeso: 'error-datos-peso',
			errorAltura: 'error-datos-altura'
		},
		avisoValidacion: 'Revisa los datos: hay campos con errores.',
		avisoGuardado: 'Datos guardados'
	},

	dolor: {
		titulo: 'Zonas con dolor',
		cargando: 'Cargando...',
		zonasPermanentes: 'Zonas con dolor permanente',
		leyendaZonas: 'Marca las zonas con dolor permanente',
		explicacion:
			'Los ejercicios que exigen estas zonas no entran en tus sesiones. Si una zona mejoró, desmárcala.',
		bloqueadosTitulo: 'Ejercicios bloqueados por dolor',
		sinBloqueados: 'No tienes ejercicios bloqueados.',
		detalleBloqueado: 'Toca un ejercicio para ver el detalle o reactivarlo antes de tiempo.',
		fechaRevision: (fecha: string) => `Se te pregunta el ${fecha}`,
		// Elegir aplica al instante: el aviso nombra las zonas nuevas.
		avisoAplicado: (detalle: string) => `Zonas con dolor: ${detalle}`,
		ninguna: 'ninguna'
	},

	equipamiento: {
		cargando: 'Cargando...'
	},

	audio: {
		titulo: 'Efectos y música',
		efectos: 'Efectos',
		efectosDeSonido: 'Efectos de sonido',
		musicaDeFondo: 'Música de fondo',
		// Título del h2 de la sección de música; la fila dice "Música de fondo".
		musica: 'Música',
		// Anuncio al togglear: la región live confirma el estado.
		estadoEfectos: {
			activado: 'Efectos activados',
			desactivado: 'Efectos desactivados'
		},
		estadoMusica: {
			activado: 'Música activada',
			desactivado: 'Música desactivada'
		},
		// aria-label del interruptor: nombre y estado en un solo gesto.
		ariaEstadoEfectos: {
			activado: 'Efectos: activados',
			desactivado: 'Efectos: desactivados'
		},
		ariaEstadoMusica: {
			activado: 'Música: activada',
			desactivado: 'Música: desactivada'
		},
		// Estado visible junto al nombre del interruptor.
		estadoVisibleEfectos: {
			activado: 'Activados',
			desactivado: 'Desactivados'
		},
			estadoVisibleMusica: {
				activado: 'Activada',
				desactivado: 'Desactivada'
			},
		// Etiquetas del ContadorReps de cada volumen.
		volumenEfectos: {
			grupo: 'Volumen de efectos',
			menos: 'Bajar volumen de efectos',
			mas: 'Subir volumen de efectos'
		},
		volumenMusica: {
			grupo: 'Volumen de música',
			menos: 'Bajar volumen de música',
			mas: 'Subir volumen de música'
		},
		// Tema de sonidos (efectos o tonos) y elección por sonido. Los
		// nombres de familia y de sonido viven acá: el catálogo
		// (lib/sonido/catalogo.ts) los cita, no los repite.
		temaSonidos: 'Tema de sonidos',
		temaEfectos: 'Efectos',
		temaTonos: 'Tonos',
		elegirSonidos: 'Elegir qué sonidos suenan',
		sonidosTitulo: 'Qué sonidos suenan',
		// Párrafo cuando el interruptor general está apagado: dice dónde
		// se enciende, sin repetir el nombre de la pantalla actual.
		sonidosApagados: 'Los efectos están apagados. Se encienden en Efectos y música.',
		volverAFabrica: 'Volver a los de fábrica',
		fabricaRestablecida: 'Sonidos de fábrica restablecidos',
		familias: {
			entrenamiento: 'Entrenamiento',
			logros: 'Logros',
			avisos: 'Avisos',
			confirmaciones: 'Confirmaciones',
			navegacion: 'Navegación'
		},
		nombres: {
			inicioSerie: 'Empieza una serie',
			serieCompletada: 'Serie registrada',
			inicioDescanso: 'Empieza el descanso',
			avisoDescanso: 'Faltan pocos segundos de descanso',
			finDescanso: 'Termina el descanso',
			reloj: 'Reloj que marca los segundos',
			mitadTiempo: 'Mitad de un ejercicio por tiempo',
			sesionCompletada: 'Sesión completada',
			racha: 'Semana completa',
			logro: 'Subes de nivel',
			ejercicioDesbloqueado: 'Un ejercicio vuelve después del dolor',
			error: 'Algo salió mal',
			dolorRegistrado: 'Dolor registrado',
			listo: 'Lo que pediste está hecho',
			papelera: 'Datos borrados',
			inicioApp: 'Abrir la aplicación',
			cambioPestania: 'Cambiar de pestaña',
			navegacionAtras: 'Volver',
			seleccion: 'Tocar un botón u opción'
		}
	},

	importar: {
		titulo: 'Importar datos',
		explicacion:
			'Esto reemplaza todos tus datos (perfil, historial, estado de ejercicios y eventos de dolor) por los del archivo. El archivo se valida antes: si no es una exportación válida, no se modifica nada.',
		etiquetaBoton: 'Importar y reemplazar tus datos'
	},

	rehacer: {
		titulo: 'Volver a hacer la evaluación',
		explicacion:
			'Borra tu perfil y tu evaluación y te lleva de nuevo al registro. Tu historial de sesiones se conserva.',
		botonContinuar: 'Continuar'
	},

	rehacerConfirmar: {
		titulo: 'Volver a hacer la evaluación',
		estasSeguro: '¿Estás seguro?',
		noSePuedeDeshacer: 'Esto no se puede deshacer.',
		botonConfirmar: 'Sí, borrar tu perfil y rehacer la evaluación',
		botonConservar: 'No, conservar tu perfil',
		avisoBorrado: 'Perfil borrado'
	},

	borrar: {
		titulo: 'Borrar todo',
		avisoBorrar: 'Se borrarán todos tus datos',
		explicacion:
			'Vas a perder tu perfil, tu historial de sesiones, el estado de tus ejercicios y el historial de dolor. La preferencia de sonido no cambia.',
		sugerenciaExportar: 'Si quieres conservar una copia, exporta tus datos antes de seguir.',
		botonExportarPrimero: 'Exportar primero',
		botonSeguirSinExportar: 'Seguir sin exportar'
	},

	borrarConfirmar: {
		titulo: 'Borrar todo',
		estasSeguro: '¿Estás seguro?',
		explicacion: 'No se puede deshacer. Borra todo y te lleva al registro inicial.',
		botonConfirmar: 'Sí, borrar todo y empezar de cero',
		botonConservar: 'No, conservar tus datos',
		avisoBorrado: 'Todos tus datos se borraron'
	}
} as const;
