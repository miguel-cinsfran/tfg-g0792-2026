// Textos de la configuración.
import type { Nivel } from '$lib/motor/schema';
import type { Unidad } from './formato';
import { formatearDias, formatearTiempo } from './formato';

// La descripción de cada velocidad nombra los segundos y una serie de
// ejemplo de 10 repeticiones, calculada con esos segundos.
function textoDescripcionVelocidad(segundos: number): string {
	return `${segundos} segundos por repetición. Una serie de 10 repeticiones dura ${formatearTiempo(segundos * 10)}.`;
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
			duracionFila: (minutos: number) => `Duración: hasta ${formatearTiempo(minutos * 60)}`,
			duracionCorta: (minutos: number) => `Hasta ${formatearTiempo(minutos * 60)}`,
			tusDatos: 'Datos personales',
			equipo: 'Equipo',
			equipoValor: (tieneAnclaje: boolean) =>
				tieneAnclaje ? 'Con barra o anclaje' : 'Sin barra ni anclaje'
		},
		recordatorios: {
			titulo: 'Recordatorios'
		},
		sonidoYMusica: {
			titulo: 'Sonido y música'
		},
		// Estado visible junto al nombre de los interruptores.
		estado: {
			activado: 'Activado',
			desactivado: 'Desactivado'
		},
		dolor: {
			titulo: 'Dolor',
			// Resumen de la categoría: las zonas declaradas o ninguna.
			// En el índice el nombre de la categoría ya va antes de los dos
			// puntos: aquí solo hace falta el detalle, una sola parada.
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
			recordatorios: 'Días y hora de entrenar',
			sesion: 'Modo, tiempos y pantalla encendida',
			sonido: 'Música, efectos y voces',
			pantalla: 'Aspecto, animaciones y Kin',
			tusDatos: 'Copia de seguridad y borrar todo',
			ayuda: 'Cómo usar la app'
		},
		general: {
			mantenerPantallaEncendida: 'Mantener la pantalla encendida durante el entrenamiento'
		},
		// Anuncio al alternar el interruptor de pantalla encendida.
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
		encabezado: 'Contenido del reporte', nombreApp: 'Kinalan',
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
		// modo, la velocidad de las repeticiones o el tiempo de preparación.
		leyendaModo: 'Modo de la sesión',
		modoManual: 'Manual',
		modoAutomatico: 'Automático',
		descripcionManual: 'Tocas «Finalizar serie» al terminar cada serie, e «Iniciar» en los ejercicios por tiempo.',
		descripcionAutomatico:
			'La sesión avanza sin tocar la pantalla. Cada repetición se indica con un sonido y su número, a la velocidad elegida.',
		// Elegir aplica al instante: el aviso nombra la opción nueva.
		avisoModo: (etiqueta: string) => `Modo: ${etiqueta}`,
		leyendaVelocidad: 'Velocidad de las repeticiones',
		velocidadRapido: 'Rápido',
		velocidadNormal: 'Normal',
		velocidadLento: 'Lento',
		// La descripción se oye al elegir: el aviso solo nombra la opción.
		descripcionVelocidad: textoDescripcionVelocidad,
		avisoVelocidad: (etiqueta: string) => `Velocidad: ${etiqueta}`,
		preparacionTitulo: 'Tiempo de preparación',
		valorPreparacion: textoValorPreparacion,
		avisoPreparacion: textoValorPreparacion,
		menosTiempo: 'Menos tiempo',
		masTiempo: 'Más tiempo',
		menosTiempoEnTope: 'Menos tiempo, ya es el mínimo',
		masTiempoEnTope: 'Más tiempo, ya es el máximo'
	},

	animaciones: {
		titulo: 'Animaciones',
		sistemaEtiqueta: 'Predeterminado del sistema',
		// La descripción dice el estado actual del teléfono, no el de la app.
		sistemaDescripcion: (reduce: boolean) =>
			`Sigue el ajuste del teléfono, que ahora tiene las animaciones ${reduce ? 'quitadas' : 'activadas'}.`,
		activadasEtiqueta: 'Activadas',
		activadasDescripcion:
			'Kin y los indicadores se mueven, aunque el teléfono tenga las animaciones quitadas.',
		desactivadasEtiqueta: 'Desactivadas',
		desactivadasDescripcion:
			'Nada se mueve. Kin muestra la postura que mejor identifica cada ejercicio.',
		// Elegir aplica al instante: el aviso nombra la opción nueva.
		avisoAplicado: (etiqueta: string) => `Animaciones: ${etiqueta}`
	},

	pantalla: {
		mostrarKin: 'Mostrar a Kin',
		avisoMostrarKin: {
			activado: 'Kin se muestra en la app',
			desactivado: 'Kin ya no se muestra en la app'
		}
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
		// La duración elegida es un tope; la descripción dice lo que dura
		// de verdad la próxima sesión con esa opción.
		descripcionDuracion: (minutos: number) =>
			`Tu próxima sesión duraría unos ${minutos} minutos.`,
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
			// su error. Viven aquí para que la ruta no tenga cadenas.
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
		musica: 'Música',
		efectosDeSonido: 'Efectos de sonido',
		vozKin: 'Voz de Kin',
		// Leyenda del grupo de elección de pista.
		musicaDeFondo: 'Música de fondo',
		guitarraAcustica: 'Guitarra acústica',
		electronica: 'Electrónica',
		// Anuncio al alternar: la región live confirma el estado.
		estadoEfectos: { activado: 'Efectos activados', desactivado: 'Efectos desactivados' },
		estadoMusica: { activado: 'Música activada', desactivado: 'Música desactivada' },
		estadoVozKin: { activado: 'Voz de Kin activada', desactivado: 'Voz de Kin desactivada' },
		// Estado visible junto al nombre del interruptor.
		estadoVisibleEfectos: { activado: 'Activados', desactivado: 'Desactivados' },
		estadoVisibleMusica: { activado: 'Activada', desactivado: 'Desactivada' },
		// Estado y volumen de cada fila de la lista; el aria-label junta
		// el título y el detalle en una sola parada del lector.
		detalle: (estado: string, porcentaje: number | null) =>
			porcentaje === null ? estado : `${estado}, ${porcentaje} %`,
		etiquetaFila: (titulo: string, detalle: string) => `${titulo}: ${detalle}`,
		// Nombre del deslizador y valor con el signo de por ciento: el
		// lector los dice juntos al llegar y en cada paso.
		volumenEfectos: {
			grupo: 'Volumen de los efectos',
			valor: (n: number) => `${n} %`
		},
		volumenMusica: {
			grupo: 'Volumen de la música',
			valor: (n: number) => `${n} %`
		},
		volumenVozKin: {
			grupo: 'Volumen de la voz de Kin',
			valor: (n: number) => `${n} %`
		},
		voz: {
			titulo: 'Voz de la sesión',
			descripcion: 'Dice las repeticiones y los avisos de la sesión automática cuando no hay un lector de pantalla activado.',
			estadoActivada: 'Activada',
			estadoDesactivada: 'Desactivada',
			avisoActivada: 'Voz activada',
			avisoDesactivada: 'Voz desactivada',
			velocidad: 'Velocidad de la voz',
			velocidadNormal: 'Normal',
			velocidadRapida: 'Rápida',
			velocidadMuyRapida: 'Muy rápida',
			volumen: 'Volumen de la voz',
			valor: (n: number) => `${n} %`,
			muestra: 'Repetición 1'
		},
		// Tema de sonidos (efectos o tonos) y elección por sonido. Los
		// nombres de familia y de sonido viven aquí: el catálogo
		// (lib/sonido/catalogo.ts) los cita, no los repite.
		temaSonidos: 'Tema de sonidos',
		temaEfectos: 'Efectos',
		temaTonos: 'Tonos',
		elegirSonidos: 'Elegir sonidos',
		// Párrafo cuando los efectos están apagados: dice dónde se encienden.
		sonidosApagados: 'Los efectos están desactivados. Actívalos en Efectos de sonido.',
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

	evaluacion: {
		titulo: 'Evaluación',
		introduccion:
			'De estas pruebas salen tu nivel y la variante de cada ejercicio. Abre una para repetirla o corregir el resultado.',
		efecto:
			'Al guardar, se ajustan tu nivel y los ejercicios que dependen de esta prueba. El cambio se aplica desde la próxima sesión.',
		anotadoNinguna: 'Registrado: ninguna. Toca «Guardar».',
		nombres: {
			PUSH: 'Flexiones',
			PULL: 'Remo en suspensión',
			LEGS: 'Sentadillas',
			CORE: 'Plancha',
		},
		resultado: (cantidad: number, nivel: Nivel, unidad: Unidad = 'repeticiones') =>
			`${cantidad} ${cantidad === 1 ? (unidad === 'segundos' ? 'segundo' : 'repetición') : unidad}, nivel ${nivel}`,
		sinResultado: (nivel: Nivel) => `Sin resultado guardado, nivel ${nivel}`,
		etiquetaFila: (nombrePrueba: string, detalle: string) => `${nombrePrueba}: ${detalle}`,
		filaPlan: (nivel: Nivel) => `Evaluación: nivel ${nivel}`,
		valorPlan: (nivel: Nivel) => `Nivel ${nivel}`,
	},

	borrar: {
		titulo: 'Borrar todo',
		explicacion:
			'Se borran tu perfil, el historial de sesiones y los reportes de dolor. La configuración de la app se conserva.',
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
