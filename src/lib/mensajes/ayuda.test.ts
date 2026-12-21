import { describe, it, expect } from 'vitest';
import { GRUPOS_AYUDA, TEMAS_AYUDA, TOTAL_TEMAS } from './ayuda';

const GRUPOS_ESPERADOS = [
	{ id: 'entrenar', titulo: 'Entrenamiento', temas: ['sesion', 'como-se-hace', 'salir'] },
	{ id: 'dolor', titulo: 'Dolor y seguridad', temas: ['dolor', 'zonas', 'tecnica'] },
	{ id: 'plan', titulo: 'Tu plan y tu progreso', temas: ['plan', 'cambiar', 'revision', 'progreso'] },
	{ id: 'app', titulo: 'App y datos', temas: ['avisos', 'pantalla', 'datos', 'actualizar', 'reportar'] },
] as const;

const BLOQUES_ESPERADOS: Record<string, readonly string[]> = {
	sesion: [
		'En Inicio, «Iniciar entrenamiento» abre la sesión del día. Cada ejercicio indica el nombre, la serie y la cantidad.',
		'En el modo manual, haces la serie y tocas «Finalizar serie». En los ejercicios por tiempo, tocas «Iniciar»: después de una cuenta regresiva de 5 segundos, la app mide el tiempo.',
		'En el modo automático no es necesario tocar la pantalla. La app da un tiempo de preparación, dice el número de cada repetición e inicia el descanso y la serie siguiente.',
		'«Pausar» detiene la sesión. Al reanudar, hay 5 segundos de preparación.',
		'El descanso termina automáticamente. «+30 segundos» lo extiende y «Omitir descanso» lo finaliza.',
		'La app registra la cantidad indicada. Si hiciste otra, toca «Corregir cantidad» durante el descanso.',
		'El modo, la velocidad de las repeticiones y el tiempo de preparación se cambian en Configuración, Sesión.',
	],
	'como-se-hace': [
		'Durante la sesión, «Cómo se hace» abre la descripción: posición inicial, ejecución, referencias para comprobar la postura y errores comunes. La cuenta se detiene mientras la descripción está abierta.',
		'La descripción toma como referencia el cuerpo y el contacto con el suelo o la pared. No depende de la vista.',
		'Al final se indica por qué se eligió el ejercicio y cómo se calculó la cantidad.',
		'La pestaña Ejercicios incluye la descripción de todos. Si uno no está en tu plan, se indica el motivo.',
	],
	salir: [
		'«Volver al inicio» sale de la sesión sin finalizarla. En Inicio, el botón cambia a «Reanudar sesión», y la serie en curso se inicia de nuevo.',
		'La sesión se guarda automáticamente. Si Android cierra la app, puedes reanudarla durante 12 horas.',
		'«Finalizar sesión» la cierra y guarda las series completadas. Si no completaste ninguna, la sesión no se guarda.',
	],
	dolor: [
		'Detente ante un dolor agudo.',
		'«Reportar dolor» está disponible en cada ejercicio y en el descanso. Marca las zonas con dolor y confirma.',
		'El ejercicio se pone en pausa durante 28 días.',
		'Si otro ejercicio del mismo grupo no involucra esas zonas, la app lo propone. Si no hay ninguno, puedes omitir el ejercicio, revisar tus zonas con dolor o interrumpir la sesión.',
	],
	zonas: [
		'En Configuración, Dolor, marca las zonas con dolor. Los ejercicios que las involucran no se incluyen en tu plan.',
		'Los ejercicios en pausa son los que reportaste con dolor. A los 28 días, Inicio pregunta si el dolor continúa.',
		'«Sin dolor» reactiva el ejercicio, con una cantidad menor en las dos primeras sesiones. «El dolor continúa» extiende la pausa 28 días. «Más tarde» pospone la pregunta.',
		'Para reactivarlo antes, abre el ejercicio en la pestaña Ejercicios y toca «Reactivar ahora».',
	],
	tecnica: [
		'La app no comprueba la técnica: no usa la cámara ni sensores de movimiento.',
		'La técnica, el cambio de variante y la reactivación de un ejercicio en pausa dependen de ti.',
		'La app no reemplaza la consulta médica.',
		'Detén la sesión ante dolor en el pecho, dificultad para respirar, mareo intenso o dolor agudo en una articulación. Si el síntoma continúa, busca atención médica.',
	],
	plan: [
		'El registro incluye una prueba por grupo: empujar (flexiones), tirar (remo), piernas (sentadillas) y abdomen (plancha, en segundos). Los ejercicios de cada grupo dependen del resultado de su prueba.',
		'Si el resultado es cero, el grupo empieza por el ejercicio más fácil. Sin barra ni anclaje, se omite la prueba de tirar y no se incluyen los ejercicios que los requieren.',
		'Con hasta 3 días por semana, cada sesión es de cuerpo completo. Con 4 o 5 días, en nivel intermedio o avanzado, se alternan tren superior y tren inferior.',
		'La duración elegida limita la sesión. Si se supera, primero se reducen las series y después se quitan los ejercicios de menor prioridad.',
		'El plan se crea con reglas fijas: los mismos datos producen siempre las mismas sesiones.',
	],
	cambiar: [
		'En Configuración, Tu plan, puedes cambiar el objetivo, los días, la duración y el equipo. Los cambios se aplican desde la próxima sesión.',
		'Para cambiar a una variante más fácil o más difícil, abre el ejercicio en la pestaña Ejercicios.',
		'«Volver a hacer la evaluación», en Configuración, Tu plan, borra tu perfil y abre el registro. El historial de sesiones se conserva. Requiere dos confirmaciones y no se puede deshacer.',
	],
	revision: [
		'Desde la segunda semana, la primera sesión de cada semana incluye una pregunta al final de cada ejercicio: cuánto más habrías podido hacer.',
		'Si un ejercicio resulta fácil en dos revisiones seguidas, la app propone subir la cantidad o cambiar a una variante más difícil. Si no alcanzas el objetivo, propone bajar.',
		'Los cambios se aplican solo si los confirmas.',
		'Si esa sesión se interrumpe por dolor, la revisión pasa a la siguiente sesión de la semana.',
	],
	progreso: [
		'La racha es la cantidad de semanas completas seguidas. Una semana se completa al entrenar los días elegidos en tu plan. Dos sesiones en el mismo día cuentan como una.',
		'La semana en curso no interrumpe la racha hasta que termina. Las sesiones interrumpidas por dolor no cuentan.',
		'La pestaña Progreso incluye también tu mejor racha, el historial de sesiones con las series de cada ejercicio y los reportes de dolor.',
	],
	avisos: [
		'Los sonidos indican el inicio y el final de cada serie y del descanso, y el final de la sesión. También marcan la cuenta regresiva y las repeticiones del modo automático.',
		'Una vibración larga indica un cambio. Tres vibraciones cortas indican que faltan 3 segundos de descanso.',
		'En Configuración, Sonido y música, los efectos y la música tienen interruptor y volumen propios. La música está desactivada de forma predeterminada.',
	],
	pantalla: [
		'En Configuración, Pantalla, «Aspecto» cambia los colores. «Alto contraste» usa negro, blanco y amarillo, para baja visión.',
		'En Configuración, Pantalla, Animaciones: puedes seguir el ajuste del teléfono, verlas siempre o quitarlas siempre.',
		'El tamaño del texto es el que elegiste en Android. También puedes ampliar la pantalla con dos dedos.',
		'La pantalla permanece encendida durante el entrenamiento. Esta opción está en Configuración, Sesión.',
		'Kin es el personaje de los dibujos de los ejercicios. Lleva vincha deportiva y anteojos oscuros. En Inicio muestra el primer ejercicio de tu próxima sesión, y si ya entrenaste hoy aparece en reposo.',
	],
	datos: [
		'Los datos se guardan solo en el teléfono. La app no usa cuentas ni servidores y no tiene permiso de acceso a internet.',
		'Si desinstalas la app o cambias de teléfono, los datos se pierden, salvo que tengas una copia de seguridad.',
		'En Configuración, Tus datos, «Exportar tus datos» crea la copia y abre las opciones para compartirla.',
		'«Importar datos» reemplaza todos los datos por los del archivo. En una instalación nueva, también puedes recuperar la copia desde la primera pantalla.',
		'«Borrar todo» borra tu perfil y tu historial y abre el registro. Requiere dos confirmaciones y no se puede deshacer.',
	],
	actualizar: [
		'En Configuración, «Buscar actualizaciones» abre en el navegador la página de descarga, que indica si hay una versión nueva.',
		'Al terminar la descarga, abre el archivo y acepta la instalación. Si Android lo solicita, activa «Permitir desde esta fuente».',
		'Al actualizar se conservan los datos. No desinstales la versión anterior.',
		'La app no notifica las versiones nuevas, porque funciona sin conexión.',
	],
	reportar: [
		'En Configuración, «Reportar un problema» reúne la versión de la app, los datos del teléfono y los últimos errores. Puedes agregar una descripción antes de compartir el reporte.',
		'La app no envía el reporte. Tú eliges con quién compartirlo.',
		'No incluye tu perfil, tus sesiones ni tus zonas con dolor.',
	],
};

const TITULOS_ESPERADOS: Record<string, string> = {
	sesion: 'Hacer una sesión',
	'como-se-hace': 'Descripción de los ejercicios',
	salir: 'Salir, reanudar o finalizar',
	dolor: 'Dolor durante la sesión',
	zonas: 'Zonas con dolor y ejercicios en pausa',
	tecnica: 'Limitaciones de la app',
	plan: 'Cómo se crea tu plan',
	cambiar: 'Cambiar tu plan',
	revision: 'Revisión semanal',
	progreso: 'Progreso y racha',
	avisos: 'Sonidos, música y vibraciones',
	pantalla: 'Aspecto y pantalla',
	datos: 'Tus datos y la copia de seguridad',
	actualizar: 'Actualizar la app',
	reportar: 'Reportar un problema',
};

describe('índice de la ayuda', () => {
	it('cuatro grupos y quince temas en el orden en que hacen falta', () => {
		expect(GRUPOS_AYUDA).toEqual([...GRUPOS_ESPERADOS]);
	});

	it('los temas son los mismos que lista el índice, sin ninguno viejo', () => {
		const listados = GRUPOS_AYUDA.flatMap((g) => g.temas);
		expect(Object.keys(TEMAS_AYUDA)).toEqual(listados);
		expect(listados.length).toBe(TOTAL_TEMAS);
		expect(new Set(listados).size).toBe(TOTAL_TEMAS);
	});
});

describe('texto de la ayuda', () => {
	it('cada tema dice su título y sus párrafos, uno por bloque', () => {
		for (const [id, bloques] of Object.entries(BLOQUES_ESPERADOS)) {
			expect(Object.hasOwn(TEMAS_AYUDA, id), `tema ${id}`).toBe(true);
			expect(TEMAS_AYUDA[id].titulo, `título de ${id}`).toBe(TITULOS_ESPERADOS[id]);
			expect(
				TEMAS_AYUDA[id].bloques.map((b) => b.texto),
				`párrafos de ${id}`
			).toEqual([...bloques]);
		}
	});
});

describe('ayuda de actualización y reporte', () => {
	it('explica cómo buscar una versión nueva y que instalar encima conserva los datos', () => {
		expect(TEMAS_AYUDA.actualizar.titulo).toBe('Actualizar la app');
		const texto = TEMAS_AYUDA.actualizar.bloques.map((b) => b.texto).join(' ');
		expect(texto).toContain('En Configuración, «Buscar actualizaciones»');
		expect(texto).toContain('abre en el navegador la página de descarga');
		expect(texto).toContain('indica si hay una versión nueva');
		expect(texto).toContain('abre el archivo y acepta la instalación');
		expect(texto).toContain('Si Android lo solicita');
		expect(texto).toContain('se conservan los datos');
		expect(texto).toContain('No desinstales la versión anterior');
		expect(texto).toContain('no notifica las versiones nuevas');
		const grupo = GRUPOS_AYUDA.find((g) => g.id === 'app');
		expect(grupo?.temas).toEqual(['avisos', 'pantalla', 'datos', 'actualizar', 'reportar']);
	});

	it('explica qué lleva el reporte y que la persona elige a quién enviarlo', () => {
		expect(TEMAS_AYUDA.reportar.titulo).toBe('Reportar un problema');
		const texto = TEMAS_AYUDA.reportar.bloques.map((b) => b.texto).join(' ');
		expect(texto).toContain('En Configuración, «Reportar un problema»');
		expect(texto).toContain('versión de la app');
		expect(texto).toContain('datos del teléfono');
		expect(texto).toContain('últimos errores');
		expect(texto).toContain('Tú eliges con quién compartirlo');
	});
});

describe('datos que antes vivían en temas fundidos', () => {
	it('los modos y su ajuste viven en el tema de la sesión', () => {
		const texto = TEMAS_AYUDA.sesion.bloques.map((b) => b.texto).join(' ');
		expect(texto).toContain('manual');
		expect(texto).toContain('automático');
		expect(texto).toContain('se cambian en Configuración, Sesión.');
	});

	it('la cuenta regresiva y las repeticiones viven en avisos', () => {
		const texto = TEMAS_AYUDA.avisos.bloques.map((b) => b.texto).join(' ');
		expect(texto).toContain('la cuenta regresiva');
		expect(texto).toContain('las repeticiones del modo automático');
	});

	it('las reglas fijas viven en el plan y el motivo del ejercicio en cómo se hace', () => {
		const plan = TEMAS_AYUDA.plan.bloques.map((b) => b.texto).join(' ');
		expect(plan).toContain('reglas fijas');
		expect(plan).toContain('mismos datos');
		const comoSeHace = TEMAS_AYUDA['como-se-hace'].bloques.map((b) => b.texto).join(' ');
		expect(comoSeHace).toContain('«Cómo se hace»');
		expect(comoSeHace).toContain('cantidad');
	});
});
