// Textos de la configuración.
import { formatearDecimal, formatearDias, formatearTiempo } from './formato';

// Valor del ritmo dicho en llano, con coma decimal (2,5).
function textoValorRitmo(segundos: number): string {
	return `${formatearDecimal(segundos)} ${segundos === 1 ? 'segundo' : 'segundos'} por repetición`;
}

// Una serie de ejemplo de 10 repeticiones, calculada con el ritmo.
function textoEjemploRitmo(segundos: number): string {
	return `Una serie de 10 repeticiones dura ${formatearTiempo(Math.round(segundos * 10))}.`;
}

function textoValorPreparacion(segundos: number): string {
	return `${formatearTiempo(segundos)} antes de cada ejercicio nuevo`;
}

export const configuracion = {
	// Guardar y Cancelar viven a nivel de dominio: las cuatro
	// pantallas con formulario los comparten sin repetir el literal.
	guardar: 'Guardar',
	cancelar: 'Cancelar',

	indice: {
		titulo: 'Configuración',
		cargando: 'Cargando…',
		completarRegistro: 'Completar registro',
		// Anuncio al exportar; el mismo texto lo usa config/borrar.
		copiaGuardada: 'Copia guardada',
		// La lista raíz agrupada por sección, en el orden de la
		// pantalla: el título de la sección y sus filas.
		plan: {
			titulo: 'Tu plan',
			objetivo: 'Objetivo',
			objetivoFila: (etiqueta: string) => `Objetivo: ${etiqueta}`,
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
			titulo: 'Sonido y música'
		},
		consejos: {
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
				activado: 'Los consejos aparecen en Inicio',
				desactivado: 'Los consejos no aparecen en Inicio'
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
			desactivado: 'Desactivado',
			enTelefono: 'Activado en el teléfono'
		},
		quitarAnimaciones: {
			titulo: 'Quitar animaciones',
			// El nombre accesible repite nombre y estado en una sola parada.
			estado: { activado: 'Quitar animaciones: activado', desactivado: 'Quitar animaciones: desactivado', enTelefono: 'Quitar animaciones: activado en el teléfono' },
			aviso: { activado: 'Animaciones quitadas', desactivado: 'Animaciones activadas', enTelefono: 'Se cambia en la Configuración del teléfono, en Accesibilidad' }
		},
		tuEvaluacion: {
			volverAHacerEvaluacion: 'Volver a hacer la evaluación'
		},
		dolor: {
			titulo: 'Dolor',
			// Resumen de la categoría: las zonas declaradas o ninguna.
			// En el índice el nombre de la categoría ya va antes de los dos
			// puntos: acá solo hace falta el detalle, una sola parada.
			zonasFila: (detalle: string) =>
				detalle === 'ninguna' ? 'Ninguna zona marcada' : detalle,
			// Segunda línea, solo si hay ejercicios en pausa por dolor
			// reportado en sesión: singular y plural.
			enPausa: (n: number) => (n === 1 ? '1 ejercicio en pausa' : `${n} ejercicios en pausa`)
		},
		tusDatos: {
			titulo: 'Tus datos',
			datosLocales:
				'Los datos se guardan solo en el teléfono. La app funciona sin conexión.',
			exportarTusDatos: 'Exportar tus datos',
			importarDatos: 'Importar datos',
			borrarTodo: 'Borrar todo'
		},
	sesion: {
		titulo: 'Sesión'
	},
		pantalla: {
			titulo: 'Pantalla'
		},
		// Resúmenes de las categorías, en el orden del índice.
		categorias: {
			tuPlan: 'Objetivo, días, duración, equipo y evaluación',
			sesion: 'Modo, tiempos y pantalla encendida',
			sonido: 'Volumen, pistas y efectos',
			pantalla: 'Aspecto, animaciones y consejos',
			tusDatos: 'Copia de seguridad y borrar todo',
			ayuda: 'Cómo usar la app'
		},
		general: {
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
		servicios: {
			reportar: {
				titulo: 'Reportar un problema',
				segundaLinea: 'Incluye los últimos errores de la app'
			},
			actualizar: {
				titulo: 'Buscar actualizaciones',
				segundaLinea: (version: string) => `Versión ${version}`,
				nombreEnlace: (version: string) =>
					`Buscar actualizaciones, versión ${version}, abre el navegador`
			}
		}
	},

	reportar: {
		titulo: 'Reportar un problema',
		explicacion:
			'El reporte incluye la versión de la app, los datos del teléfono y los últimos errores. No incluye tu perfil, tus sesiones ni tus zonas con dolor. Tú eliges con quién compartirlo.',
		campo: 'Descripción del problema (opcional)', botonCompartir: 'Compartir el reporte',
		encabezado: 'Contenido del reporte', nombreApp: 'Calistenia Accesible',
		etiquetaVersion: 'Versión', etiquetaFecha: 'Fecha',
		etiquetaTelefono: 'Teléfono', etiquetaQuePaso: 'Descripción',
		etiquetaErrores: 'Errores', sinErrores: 'No hay errores guardados'
	},

	objetivo: {
		titulo: 'Objetivo',
		cargando: 'Cargando…',
		// Elegir aplica al instante: el aviso nombra el valor nuevo.
		avisoAplicado: (etiqueta: string) => `Objetivo: ${etiqueta}`
	},

	sesion: {
		// Cómo avanza la sesión: un grupo de opción única y, según el
		// modo, el ritmo de las repeticiones o el tiempo de preparación.
		leyendaModo: 'Modo de la sesión',
		modoManual: 'Manual',
		modoAutomatico: 'Automático',
		descripcionManual: 'Tocas «Finalizar serie» al terminar cada serie, e «Iniciar» en los ejercicios por tiempo.',
		descripcionAutomatico:
			'La sesión avanza sin tocar la pantalla. Cada repetición se indica con un sonido y su número, al ritmo elegido.',
		// Elegir aplica al instante: el aviso nombra la opción nueva.
		avisoModo: (etiqueta: string) => `Modo: ${etiqueta}`,
		ritmoTitulo: 'Ritmo de las repeticiones',
		valorRitmo: textoValorRitmo,
		ejemploRitmo: textoEjemploRitmo,
		// Al cambiar se anuncia el valor nuevo con la frase de ejemplo.
		avisoRitmo: (segundos: number) => `${textoValorRitmo(segundos)}. ${textoEjemploRitmo(segundos)}`,
		masLento: 'Más lento',
		masRapido: 'Más rápido',
		masLentoEnTope: 'Más lento, ya es el máximo',
		masRapidoEnTope: 'Más rápido, ya es el mínimo',
		preparacionTitulo: 'Tiempo de preparación',
		valorPreparacion: textoValorPreparacion,
		avisoPreparacion: textoValorPreparacion,
		menosTiempo: 'Menos tiempo',
		masTiempo: 'Más tiempo',
		menosTiempoEnTope: 'Menos tiempo, ya es el mínimo',
		masTiempoEnTope: 'Más tiempo, ya es el máximo'
	},

	aspecto: {
		titulo: 'Aspecto',
		sistemaEtiqueta: 'Predeterminado del sistema',
		sistemaDescripcion: 'Usa el aspecto claro u oscuro del teléfono.',
		claroEtiqueta: 'Claro',
		claroDescripcion: 'Fondo claro y texto oscuro.',
		oscuroEtiqueta: 'Oscuro',
		oscuroDescripcion: 'Fondo oscuro y texto claro. Reduce el brillo de la pantalla.',
		contrasteEtiqueta: 'Alto contraste',
		contrasteDescripcion:
			'Negro, blanco y amarillo, con bordes marcados. Para baja visión.',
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
		cargando: 'Cargando…',
		introduccion:
			'Edita tu nombre, edad, peso y altura. El peso y la altura son opcionales: se usan solo para calcular el índice de masa corporal y no cambian el plan.',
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
		titulo: 'Dolor',
		cargando: 'Cargando…',
		zonasPermanentes: 'Zonas con dolor',
		explicacion:
			'Los ejercicios que involucran estas zonas no se incluyen en tus sesiones. Si una zona mejoró, desmárcala.',
		bloqueadosTitulo: 'Ejercicios en pausa',
		sinBloqueados: 'No hay ejercicios en pausa',
		detalleBloqueado: 'Toca un ejercicio para ver el detalle o reactivarlo.',
		fechaRevision: (fecha: string) => `Fecha de revisión: ${fecha}`,
		// Elegir aplica al instante: el aviso nombra las zonas nuevas.
		avisoAplicado: (detalle: string) => `Zonas con dolor: ${detalle}`,
		ninguna: 'ninguna'
	},

	equipamiento: {
		cargando: 'Cargando…'
	},

	audio: {
		titulo: 'Sonido y música',
		efectosDeSonido: 'Efectos de sonido',
		// Leyenda del grupo de elección de pista; la fila dice "Música".
		musicaDeFondo: 'Música de fondo',
		// Nombre de la fila del interruptor y de la preferencia en la sesión;
		// el título de la pantalla nombra la sección completa.
		musica: 'Música',
		guitarraAcustica: 'Guitarra acústica',
		electronica: 'Electrónica',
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
		// Nombre del deslizador y valor con el signo de por ciento: el
		// lector los dice juntos al llegar y en cada paso.
		volumenEfectos: {
			grupo: 'Volumen de efectos',
			valor: (n: number) => `${n} %`
		},
		volumenMusica: {
			grupo: 'Volumen de música',
			valor: (n: number) => `${n} %`
		},
		// Tema de sonidos (efectos o tonos) y elección por sonido. Los
		// nombres de familia y de sonido viven acá: el catálogo
		// (lib/sonido/catalogo.ts) los cita, no los repite.
		temaSonidos: 'Tema de sonidos',
		temaEfectos: 'Efectos',
		temaTonos: 'Tonos',
		elegirSonidos: 'Elegir sonidos',
		sonidosTitulo: 'Sonidos',
		// Párrafo cuando el interruptor general está apagado: dice dónde
		// se enciende, sin repetir el nombre de la pantalla actual.
		sonidosApagados: 'Los efectos están desactivados. Actívalos en Sonido y música.',
		volverAFabrica: 'Restablecer valores predeterminados',
		fabricaRestablecida: 'Valores predeterminados restablecidos',
		familias: {
			entrenamiento: 'Entrenamiento',
			logros: 'Logros',
			avisos: 'Avisos',
			confirmaciones: 'Confirmaciones',
			navegacion: 'Navegación'
		},
		nombres: {
			inicioSerie: 'Inicio de la serie',
			serieCompletada: 'Serie registrada',
			inicioDescanso: 'Inicio del descanso',
			avisoDescanso: 'Últimos segundos de descanso',
			finDescanso: 'Final del descanso',
			reloj: 'Segundos del reloj',
			mitadTiempo: 'Mitad del ejercicio por tiempo',
			sesionCompletada: 'Sesión completada',
			racha: 'Semana completa',
			logro: 'Subida de nivel',
			ejercicioDesbloqueado: 'Ejercicio reactivado',
			error: 'Error',
			dolorRegistrado: 'Dolor registrado',
			listo: 'Acción completada',
			papelera: 'Datos borrados',
			inicioApp: 'Inicio de la app',
			cambioPestania: 'Cambiar de pestaña',
			navegacionAtras: 'Volver',
			seleccion: 'Toque en un botón u opción',
			repeticion: 'Cada repetición',
			inicioPreparacion: 'Inicio de la preparación',
			cuentaLargada: 'Cuenta regresiva',
			largada: 'Inicio del ejercicio'
		}
	},

	importar: {
		titulo: 'Importar datos',
		explicacion:
			'Se reemplazan todos tus datos (perfil, historial, ejercicios en pausa y reportes de dolor) por los del archivo. Si el archivo no es válido, no se modifica ningún dato.',
		etiquetaBoton: 'Importar y reemplazar tus datos'
	},

	rehacer: {
		titulo: 'Volver a hacer la evaluación',
		explicacion:
			'Se borran tu perfil y tu evaluación, y se abre el registro. El historial de sesiones se conserva.',
		botonContinuar: 'Continuar'
	},

	rehacerConfirmar: {
		titulo: '¿Borrar tu perfil?',
		noSePuedeDeshacer: 'No se puede deshacer.',
		botonConfirmar: 'Sí, borrar tu perfil',
		botonConservar: 'No, conservar tu perfil',
		avisoBorrado: 'Perfil borrado'
	},

	borrar: {
		titulo: 'Borrar todo',
		explicacion:
			'Se borran tu perfil, el historial de sesiones y los reportes de dolor. La configuración de sonido se conserva.',
		sugerenciaExportar: 'Para conservar una copia, exporta tus datos antes de continuar.',
		botonExportarPrimero: 'Exportar primero',
		botonSeguirSinExportar: 'Continuar sin exportar'
	},

	borrarConfirmar: {
		titulo: '¿Borrar todo?',
		explicacion: 'No se puede deshacer. Después se abre el registro.',
		botonConfirmar: 'Sí, borrar todo',
		botonConservar: 'No, conservar tus datos',
		avisoBorrado: 'Datos borrados'
	}
} as const;
