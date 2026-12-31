import { describe, it, expect } from 'vitest';
import { M } from './ui';

describe('M.progreso - líneas del historial', () => {
	it('lineaTipoDuracion compone el tipo, la duración y la interrupción', () => {
		expect(M.progreso.lineaTipoDuracion('Tren inferior', 24, false)).toBe(
			'Tren inferior, 24 minutos',
		);
		expect(M.progreso.lineaTipoDuracion('tren inferior', 24, true)).toBe(
			'tren inferior, 24 minutos, interrumpida por dolor',
		);
		expect(M.progreso.lineaTipoDuracion('Cuerpo completo', 0, false)).toBe(
			'Cuerpo completo, menos de 1 minuto',
		);
	});

	it('resumenSesionHistorial usa la misma línea detrás de la fecha', () => {
		expect(M.progreso.resumenSesionHistorial('Jueves 18 de diciembre', 'tren inferior', 24, false)).toBe(
			`Jueves 18 de diciembre, ${M.progreso.lineaTipoDuracion('tren inferior', 24, false)}`,
		);
		expect(M.progreso.resumenSesionHistorial('Jueves 18 de diciembre', 'tren inferior', 24, true)).toBe(
			'Jueves 18 de diciembre, tren inferior, 24 minutos, interrumpida por dolor',
		);
	});

	it('serie y cantidadSerie: unidad del catálogo y número solo sin catálogo', () => {
		expect(M.progreso.serie(1, M.progreso.cantidadSerie(12, 'repeticiones'))).toBe(
			'Serie 1: 12 repeticiones',
		);
		expect(M.progreso.serie(2, M.progreso.cantidadSerie(30, 'segundos'))).toBe(
			'Serie 2: 30 segundos',
		);
		expect(M.progreso.cantidadSerie(1, 'repeticiones')).toBe('1 repetición');
		expect(M.progreso.cantidadSerie(1, 'segundos')).toBe('1 segundo');
		expect(M.progreso.cantidadSerie(8, null)).toBe('8');
		expect(M.progreso.serie(3, M.progreso.sinCompletar)).toBe('Serie 3: sin completar');
	});

	it('dolorZonas enumera las zonas en minúscula', () => {
		expect(M.progreso.dolorZonas(['Rodillas', 'Tobillos'])).toBe('Dolor: rodillas y tobillos.');
	});

	it('el texto del identificador ausente nombra el historial', () => {
		expect(M.progreso.tituloNoEncontrado).toBe('Sesión no encontrada');
		expect(M.progreso.textoNoEncontrado).toBe('Esta sesión no está en el historial.');
	});
});

describe('M.progreso.resumenSesionHistorial - duración corta', () => {
	it('menos de un minuto va en minúscula en medio de la frase, sin cero segundos', () => {
		const texto = M.progreso.resumenSesionHistorial('01/01/2026', 'Cuerpo completo', 0, false);
		expect(texto).toBe('01/01/2026, Cuerpo completo, menos de 1 minuto');
		expect(texto).not.toContain('0 segundos');
	});
});

describe('M.inicio - resumen de la próxima sesión', () => {
	it('dice "unos" en vez de la tilde', () => {
		expect(M.inicio.proximaSesionResumen('Cuerpo completo', 5, 30)).toBe(
			'Cuerpo completo, 5 ejercicios, unos 30 minutos'
		);
	});
});

describe('M.sesion.objetivo - camino isometrico', () => {
	// Para isométrico el margen RIR no aplica: se muestra solo
	// "Sostén X segundos" sin la parte del margen.
	it('isometrico: omite el margen y dice "Sostén 30 segundos"', () => {
		const resultado = M.sesion.objetivo(30, 'segundos', 2);
		expect(resultado).toBe('Sostén 30 segundos.');
		expect(resultado).not.toContain('más');
	});

	it('isometrico: formatea como tiempo si supera 60s', () => {
		const resultado = M.sesion.objetivo(90, 'segundos', 2);
		expect(resultado).toBe('Sostén 1 minuto 30 segundos.');
	});
});

describe('M.sesion.objetivoPartes - las tres partes del objetivo', () => {
	it('repeticiones: rotulo, valor y resto dan el texto de siempre', () => {
		const partes = M.sesion.objetivoPartes(6, 'repeticiones', 2);
		expect(partes).toEqual({
			rotulo: 'Objetivo:',
			valor: '6 repeticiones.',
			resto: 'Finaliza la serie cuando creas que podrías hacer 2 más.',
		});
		expect(`${partes.rotulo} ${partes.valor} ${partes.resto}`).toBe(
			M.sesion.objetivo(6, 'repeticiones', 2),
		);
	});

	it('segundos: Sostén, valor y resto vacio dan el texto de siempre', () => {
		const partes = M.sesion.objetivoPartes(30, 'segundos', 2);
		expect(partes).toEqual({ rotulo: 'Sostén', valor: '30 segundos.', resto: '' });
		expect(M.sesion.objetivo(30, 'segundos', 2)).toBe('Sostén 30 segundos.');
	});
});

describe('M.perfil.resumen - lineas del plan', () => {
	it('diasSemana: Etiqueta valor sin punto', () => {
		expect(M.perfil.resumen.diasSemana(1)).toBe('Días por semana: 1');
	});

	it('diasSemana: plural con el mismo formato', () => {
		expect(M.perfil.resumen.diasSemana(5)).toBe('Días por semana: 5');
	});

	it('duracion: minutos con coma de formato horario', () => {
		expect(M.perfil.resumen.duracion(30)).toBe('Duración: hasta 30 minutos');
	});

	it('duracion: otro valor con el mismo formato', () => {
		expect(M.perfil.resumen.duracion(45)).toBe('Duración: hasta 45 minutos');
	});

	it('equipo: detalle y nombre accesible', () => {
		expect(M.perfil.resumen.equipoDetalle(true)).toBe('Con barra o anclaje');
		expect(M.perfil.resumen.equipo(false)).toBe('Equipo: sin barra ni anclaje');
	});

	it('datosPersonales y dolor: nombre accesible', () => {
		expect(M.perfil.resumen.datosPersonalesFila('Miguel, 24 años')).toBe('Datos personales: Miguel, 24 años');
		expect(M.perfil.resumen.dolorFila('Ninguna zona marcada')).toBe('Dolor: Ninguna zona marcada');
	});
});

describe('M.onboarding.resumen.patronDebil - lenguaje llano', () => {
	it('PUSH se lee empujar y CORE se lee abdomen', () => {
		expect(M.onboarding.resumen.patronDebil('PUSH')).toBe(
			'Empujar (flexiones). Sus ejercicios se eligen según su propia prueba, no según tu nivel general.'
		);
		expect(M.onboarding.resumen.patronDebil('CORE')).toBe(
			'Abdomen (plancha). Sus ejercicios se eligen según su propia prueba, no según tu nivel general.'
		);
	});

	it('PULL se lee tirar', () => {
		expect(M.onboarding.resumen.patronDebil('PULL')).toBe(
			'Tirar (remo). Sus ejercicios se eligen según su propia prueba, no según tu nivel general.'
		);
	});
});

describe('textos llanos de sesion, inicio y biblioteca', () => {
	it('omitir habla de ejercicio y el reemplazo de cargar la zona', () => {
		expect(M.sesion.botonOmitirPatron).toBe('Omitir este ejercicio hoy');
		expect(M.sesion.dolorSinReemplazoTitulo).toBe('No hay otro ejercicio que no involucre esa zona');
	});

	it('patronesSinPool nombra los patrones y la causa (dolor)', () => {
		expect(M.inicio.patronesSinPool('sentadillas')).toBe(
			'Hoy no hay ejercicios de sentadillas compatibles con tus zonas con dolor.'
		);
	});

	it('la bienvenida a las pruebas no dice patron de movimiento ni nucleo', () => {
		const texto = M.onboarding.evaluacion.push.introduccion(4);
		expect(texto).toContain('Faltan cuatro pruebas físicas breves.');
		expect(texto).not.toContain('patrón de movimiento');
		expect(texto).not.toContain('núcleo');
	});

	it('las claves de forma se llaman como lo que son', () => {
		expect(M.componentes.descripcionEjercicio.referenciasPropioceptivas).toBe(
			'Cómo comprobar la postura'
		);
	});
});

describe('M.onboarding.evaluacion.push.introduccion - conteo dinamico', () => {
	it('cuatro pruebas: ultimas cuatro preguntas', () => {
		expect(M.onboarding.evaluacion.push.introduccion(4)).toContain('Faltan cuatro pruebas físicas breves.');
	});

	it('tres pruebas: ultimas tres preguntas', () => {
		expect(M.onboarding.evaluacion.push.introduccion(3)).toContain('Faltan tres pruebas físicas breves.');
	});

	it('una prueba: ultima pregunta en singular', () => {
		const texto = M.onboarding.evaluacion.push.introduccion(1);
		expect(texto).toContain('Falta una prueba física breve.');
		expect(texto).not.toContain('Faltan');
	});
});

describe('M.onboarding.resumen - lineas del alta', () => {
	it('fraseNivel con cuatro pruebas dice por que', () => {
		expect(M.onboarding.resumen.fraseNivel(4)).toBe(
			'Es el resultado más frecuente de tus cuatro pruebas.'
		);
	});

	it('fraseNivel con una prueba va en singular', () => {
		expect(M.onboarding.resumen.fraseNivel(1)).toBe(
			'Corresponde a tu única prueba.'
		);
	});

	it('lineaPrueba nombra grupo, valor y nivel', () => {
		expect(M.onboarding.resumen.lineaPrueba('PUSH', 12, 'principiante')).toBe(
			'Empujar: 12 flexiones, principiante.'
		);
		expect(M.onboarding.resumen.lineaPrueba('CORE', 45, 'intermedio')).toBe(
			'Abdomen: 45 segundos de plancha, intermedio.'
		);
	});

	it('pruebaSalteadaDolor nombra el grupo y la zona', () => {
		expect(M.onboarding.resumen.pruebaSalteadaDolor('PUSH', 'muñecas')).toBe(
			'Empujar: prueba omitida por dolor en muñecas.'
		);
	});

	it('frases de fuera del plan con la causa', () => {
		expect(M.onboarding.resumen.fraseFueraPorAnclaje).toBe(
			'Tu plan no incluye ejercicios de tirar porque requieren una barra o un anclaje.'
		);
		expect(M.onboarding.resumen.fraseFueraPorDolor('muñecas')).toBe(
			'Tu plan no incluye los ejercicios que involucran tus zonas con dolor: muñecas.'
		);
	});

	it('planResumen y primeraSesion componen dias, duracion y nombres', () => {
		expect(M.onboarding.resumen.planResumen(3, '30 minutos')).toBe(
			'3 días por semana, sesiones de hasta 30 minutos.'
		);
		expect(M.onboarding.resumen.primeraSesion('cuerpo completo', 'Flexiones, Sentadillas')).toBe(
			'Primera sesión, cuerpo completo: Flexiones, Sentadillas.'
		);
	});
});

describe('M.perfil.resumen.imcValor - decimal con coma', () => {
	it('23.7 se muestra 23,7', () => {
		expect(M.perfil.resumen.imcValor(23.7)).toBe('23,7');
	});

	it('22.5 se muestra 22,5', () => {
		expect(M.perfil.resumen.imcValor(22.5)).toBe('22,5');
	});
});

describe('M.biblioteca - fuera del plan', () => {
	it('por anclaje dice la causa', () => {
		expect(M.biblioteca.fueraPorAnclaje).toBe('Fuera de tu plan: requiere barra o anclaje');
	});

	it('por dolor nombra las zonas que toca', () => {
		expect(M.biblioteca.fueraPorDolor('muñecas')).toBe('Fuera de tu plan: involucra muñecas');
	});

	it('la pausa pone la relación antes del nivel', () => {
		expect(M.biblioteca.nivelDeEjercicio('principiante', true)).toBe(
			'En pausa por dolor, nivel principiante',
		);
		expect(M.biblioteca.nivelDeEjercicio('principiante', false)).toBe('Nivel principiante');
	});
});

describe('M.sesion - descanso extendido', () => {
	it('lineaDespues nombra ejercicio y serie', () => {
		expect(M.sesion.lineaDespues('Flexiones', 2, 3)).toBe('Después: Flexiones, serie 2 de 3');
	});

	it('lineaDespues sin siguiente dice que terminas', () => {
		expect(M.sesion.lineaDespues(null, 0, 0)).toBe('Después: final de la sesión');
	});

	it('anuncioDescansoExtendido dice el restante con formato', () => {
		expect(M.sesion.anuncioDescansoExtendido(130)).toBe('Descanso: 2 minutos 10 segundos');
		expect(M.sesion.botonSumarDescanso).toBe('+30 segundos');
	});
});

describe('M.inicio - boton con sesion guardada', () => {
	it('dice Reanudar sesion, no Empezar entrenamiento', () => {
		expect(M.inicio.botonEmpezarEntrenamientoSesion).toBe('Reanudar sesión');
	});

	it('difiere del boton sin sesion', () => {
		expect(M.inicio.botonEmpezarEntrenamientoSesion).not.toBe(M.inicio.botonEmpezarEntrenamiento);
	});
});

describe('M.modal - cierres del dialogo', () => {
	it('cerrar y volver son strings no vacios y distintos', () => {
		expect(M.modal.cerrar).toBe('Cerrar');
		expect(M.modal.volver).toBe('Volver');
		expect(M.modal.cerrar.length).toBeGreaterThan(0);
		expect(M.modal.volver.length).toBeGreaterThan(0);
		expect(M.modal.cerrar).not.toBe(M.modal.volver);
	});
});

describe('M.sesion.errorPlanVacio - plan vacio', () => {
	it('texto exacto del contrato', () => {
		expect(M.sesion.errorPlanVacio).toBe(
			'No hay ejercicios compatibles con tus zonas con dolor. Revisa las zonas marcadas.',
		);
	});
});

describe('M.configuracion.audio - nombres de las cuatro filas', () => {
	it('Música, Efectos de sonido, Voz de Kin y Voz de la sesión nombran cada parte', () => {
		expect(M.configuracion.audio.musica).toBe('Música');
		expect(M.configuracion.audio.efectosDeSonido).toBe('Efectos de sonido');
		expect(M.configuracion.audio.vozKin).toBe('Voz de Kin');
		expect(M.configuracion.audio.voz.titulo).toBe('Voz de la sesión');
	});
});

describe('M.configuracion.datos.avisoValidacion - validacion de Mis datos', () => {
	// El aviso se escucha también cuando el campo está completo pero el
	// valor es imposible (ej. edad 999): la frase no puede hablar de
	// "campos por completar".
	it('texto exacto del contrato', () => {
		expect(M.configuracion.datos.avisoValidacion).toBe('Revisa los datos: hay campos con errores.');
	});
});

describe('M.ayuda.titulo - nombre de la pantalla de ayuda', () => {
	// "Ayuda" en el h1 y en el título del documento, igual que el botón
	// que lleva hasta ahí.
	it('texto exacto del contrato', () => {
		expect(M.ayuda.titulo).toBe('Ayuda');
	});
});

describe('M.sesion.esfuerzoNinguna - la opción final concuerda con la unidad', () => {
	const ninguna = M.sesion.esfuerzoNinguna as unknown as (unidad: 'segundos' | 'repeticiones') => string;

	it('en segundos se habla de tiempo', () => {
		expect(ninguna('segundos')).toBe('Nada más');
	});

	it('en repeticiones se habla de cantidad', () => {
		expect(ninguna('repeticiones')).toBe('Ninguna más');
	});
});

describe('datos informados con rótulo y valor', () => {
	it('el resumen de Inicio y el cierre de la sesión no se dirigen a la persona', () => {
		expect(M.inicio.progresoResumen(1, 3)).toBe('Días entrenados: 1 de 3.');
		expect(M.sesion.progresoCierre(1, 3)).toBe('Días entrenados esta semana: 1 de 3');
		expect(M.sesion.rachaCierreSemanaCompleta(2)).toBe('Semana completa. Racha: 2 semanas');
		expect(M.configuracion.dolor.sinBloqueados).toBe('No hay ejercicios en pausa');
	});
});

describe('M.biblioteca - relación del ejercicio con la persona', () => {
	it('la etiqueta breve y el nivel componen la segunda línea de la lista', () => {
		expect(M.biblioteca.etiquetaRelacion.actual).toBe('Variante actual');
		expect(M.biblioteca.etiquetaRelacion.anterior_superada).toBe('Superada');
		expect(M.biblioteca.etiquetaRelacion.siguiente).toBe('Siguiente variante');
		expect(M.biblioteca.etiquetaRelacion.mas_adelante).toBe('Más adelante');
		expect(M.biblioteca.relacionConNivel('Variante actual', 'principiante')).toBe(
			'Variante actual, nivel principiante',
		);
		expect(M.biblioteca.nombreFila('Flexión de rodillas', 'Variante actual, nivel principiante')).toBe(
			'Flexión de rodillas, variante actual, nivel principiante',
		);
	});

	it('el detalle nombra la relación con nombres concretos', () => {
		expect(M.biblioteca.relacionActual('Flexión estándar')).toBe(
			'Es tu variante actual de este movimiento. La app propone pasar a Flexión estándar cuando completas todas las series con margen en dos chequeos semanales seguidos.',
		);
		expect(M.biblioteca.relacionActualExtremo).toBe(
			'Es tu variante actual de este movimiento y la más exigente de la cadena.',
		);
		expect(M.biblioteca.relacionSuperada('Flexión de rodillas')).toBe(
			'Es anterior a tu variante actual, Flexión de rodillas.',
		);
		expect(M.biblioteca.relacionSiguiente('Flexión de rodillas')).toBe(
			'Es la siguiente después de tu variante actual, Flexión de rodillas.',
		);
		expect(M.biblioteca.relacionMasAdelante('Flexión de rodillas')).toBe(
			'Está más adelante en la cadena. Tu variante actual es Flexión de rodillas.',
		);
		expect(M.biblioteca.relacionFueraEquipo).toBe(
			'No está en tu plan porque requiere barra o anclaje.',
		);
		expect(M.biblioteca.relacionFueraDolor('rodillas')).toBe(
			'No está en tu plan porque involucra rodillas, que marcaste con dolor al registrarte.',
		);
	});

	it('bajar nombra la anterior y anuncia la variante actual nueva', () => {
		expect(M.biblioteca.botonBajar('Flexión inclinada en superficie firme')).toBe(
			'Bajar a Flexión inclinada en superficie firme',
		);
		expect(M.biblioteca.tituloBajar).toBe('Bajar de variante');
		expect(
			M.biblioteca.confirmarBajar(
				'Flexión inclinada en superficie firme',
				'Flexión de rodillas',
			),
		).toBe(
			'Desde la próxima sesión, Flexión inclinada en superficie firme reemplaza a Flexión de rodillas.',
		);
		expect(M.biblioteca.anuncioBajar('Flexión inclinada en superficie firme')).toBe(
			'Variante actual: Flexión inclinada en superficie firme.',
		);
		expect(M.biblioteca.tituloCadena).toBe('Variantes de este movimiento');
		expect(M.biblioteca.esteEjercicio).toBe('este ejercicio');
	});

	it('pausa y reactivación dicen el dato sin repetir dolor', () => {
		expect(M.biblioteca.bloqueadoPorDolor('rodillas')).toBe('En pausa por dolor en rodillas.');
		expect(M.biblioteca.bloqueadoPorDolor(null)).toBe('En pausa por dolor.');
		expect(M.biblioteca.fraseRevision('14 de enero')).toBe(
			'El 14 de enero la app pregunta si la zona mejoró.',
		);
		expect(M.biblioteca.anuncioReactivado('Plancha abdominal')).toBe(
			'Ejercicio reactivado: Plancha abdominal',
		);
	});
});

describe('M.sesion - cierre con el destino nombrado', () => {
	it('las preguntas de variante nombran el destino y mantienen la primera frase', () => {
		expect(
			M.sesion.sugerenciaProgresionPregunta('Flexión estándar', 'Flexión en pica'),
		).toBe('Flexión estándar resultó fácil. ¿Pasar a Flexión en pica desde la próxima sesión?');
		expect(
			M.sesion.sugerenciaRegresionPregunta('Flexión estándar', 'Flexión de rodillas'),
		).toBe('Flexión estándar resultó difícil. ¿Pasar a Flexión de rodillas desde la próxima sesión?');
	});

	it('seguir nombra la variante, no el nivel', () => {
		expect(M.sesion.sugerenciaProgresionBotonNo).toBe('Seguir con esta variante');
	});
});
