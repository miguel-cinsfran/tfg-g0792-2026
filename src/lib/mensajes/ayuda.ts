// Textos de la ayuda: temas y grupos del manual de uso.
import { TEMAS_APP } from './ayuda-app';

export const TOTAL_TEMAS = 15;

export type BloqueAyuda = { texto: string };
export type TemaAyuda = { titulo: string; bloques: readonly BloqueAyuda[] };
export type GrupoAyuda = { id: string; titulo: string; temas: readonly string[] };

// Ayuda: cada tema tiene título y bloques. Cada bloque es un
// párrafo. La plantilla distingue por la clave `texto`, que es corta a
// propósito: la prueba de literales prohíbe las cadenas largas en
// las rutas.

// Manual de uso: cada cosa se explica en un solo tema, y los temas van
// en el orden en que hacen falta.
export const TEMAS_AYUDA: Record<string, TemaAyuda> = {
	sesion: {
		titulo: 'Hacer una sesión',
		bloques: [
			{
				texto: 'En Inicio, «Iniciar entrenamiento» abre la sesión del día. Cada ejercicio indica el nombre, la serie y la cantidad.',
			},
			{
				texto: 'En el modo manual, haces la serie y tocas «Finalizar serie». En los ejercicios por tiempo, tocas «Iniciar»: después de una cuenta regresiva de 5 segundos, la app mide el tiempo.',
			},
			{
				texto: 'En el modo automático no es necesario tocar la pantalla. La app da un tiempo de preparación, dice el número de cada repetición e inicia el descanso y la serie siguiente.',
			},
			{ texto: '«Pausar» detiene la sesión. Al reanudar, hay 5 segundos de preparación.' },
			{
				texto: 'El descanso termina automáticamente. «+30 segundos» lo extiende y «Omitir descanso» lo finaliza.',
			},
			{
				texto: 'La app registra la cantidad indicada. Si hiciste otra, toca «Corregir cantidad» durante el descanso.',
			},
			{
				texto: 'El modo, la velocidad de las repeticiones y el tiempo de preparación se cambian en Configuración, Sesión.',
			},
		],
	},
	'como-se-hace': {
		titulo: 'Descripción de los ejercicios',
		bloques: [
			{
				texto: 'Durante la sesión, «Cómo se hace» abre la descripción: posición inicial, ejecución, referencias para comprobar la postura y errores comunes. La cuenta se detiene mientras la descripción está abierta.',
			},
			{
				texto: 'La descripción toma como referencia el cuerpo y el contacto con el suelo o la pared. No depende de la vista.',
			},
			{
				texto: 'Al final se indica por qué se eligió el ejercicio y cómo se calculó la cantidad.',
			},
			{
				texto: 'La pestaña Ejercicios incluye la descripción de todos. Si uno no está en tu plan, se indica el motivo.',
			},
		],
	},
	salir: {
		titulo: 'Salir, reanudar o finalizar',
		bloques: [
			{
				texto: '«Volver al inicio» sale de la sesión sin finalizarla. En Inicio, el botón cambia a «Reanudar sesión», y la serie en curso se inicia de nuevo.',
			},
			{
				texto: 'La sesión se guarda automáticamente. Si Android cierra la app, puedes reanudarla durante 12 horas.',
			},
			{
				texto: '«Finalizar sesión» la cierra y guarda las series completadas. Si no completaste ninguna, la sesión no se guarda.',
			},
		],
	},
	dolor: {
		titulo: 'Dolor durante la sesión',
		bloques: [
			{ texto: 'Detente ante un dolor agudo.' },
			{
				texto: '«Reportar dolor» está disponible en cada ejercicio y en el descanso. Marca las zonas con dolor y confirma.',
			},
			{ texto: 'El ejercicio se pone en pausa durante 28 días.' },
			{
				texto: 'Si otro ejercicio del mismo grupo no involucra esas zonas, la app lo propone. Si no hay ninguno, puedes omitir el ejercicio, revisar tus zonas con dolor o interrumpir la sesión.',
			},
		],
	},
	zonas: {
		titulo: 'Zonas con dolor y ejercicios en pausa',
		bloques: [
			{
				texto: 'En Configuración, Dolor, marca las zonas con dolor. Los ejercicios que las involucran no se incluyen en tu plan.',
			},
			{
				texto: 'Los ejercicios en pausa son los que reportaste con dolor. A los 28 días, Inicio pregunta si el dolor continúa.',
			},
			{
				texto: '«Sin dolor» reactiva el ejercicio, con una cantidad menor en las dos primeras sesiones. «El dolor continúa» extiende la pausa 28 días. «Más tarde» pospone la pregunta.',
			},
			{
				texto: 'Para reactivarlo antes, abre el ejercicio en la pestaña Ejercicios y toca «Reactivar ahora».',
			},
		],
	},
	tecnica: {
		titulo: 'Limitaciones de la app',
		bloques: [
			{
				texto: 'La app no comprueba la técnica: no usa la cámara ni sensores de movimiento.',
			},
			{
				texto: 'La técnica, el cambio de variante y la reactivación de un ejercicio en pausa dependen de ti.',
			},
			{
				texto: 'La app no reemplaza la consulta médica.',
			},
			{
				texto: 'Detén la sesión ante dolor en el pecho, dificultad para respirar, mareo intenso o dolor agudo en una articulación. Si el síntoma continúa, busca atención médica.',
			},
		],
	},
	plan: {
		titulo: 'Cómo se crea tu plan',
		bloques: [
			{
				texto: 'El registro incluye una prueba por grupo: empujar (flexiones), tirar (remo), piernas (sentadillas) y abdomen (plancha, en segundos). Los ejercicios de cada grupo dependen del resultado de su prueba.',
			},
			{
				texto: 'Si el resultado es cero, el grupo empieza por el ejercicio más fácil. Sin barra ni anclaje, se omite la prueba de tirar y no se incluyen los ejercicios que los requieren.',
			},
			{
				texto: 'Con hasta 3 días por semana, cada sesión es de cuerpo completo. Con 4 o 5 días, en nivel intermedio o avanzado, se alternan tren superior y tren inferior.',
			},
			{
				texto: 'La duración elegida limita la sesión. Si se supera, primero se reducen las series y después se quitan los ejercicios de menor prioridad.',
			},
			{
				texto: 'El plan se crea con reglas fijas: los mismos datos producen siempre las mismas sesiones.',
			},
		],
	},
	cambiar: {
		titulo: 'Cambiar tu plan',
		bloques: [
			{
				texto: 'En Configuración, Tu plan, puedes cambiar el objetivo, los días, la duración y el equipo. Los cambios se aplican desde la próxima sesión.',
			},
			{
				texto: 'Para cambiar a una variante más fácil o más difícil, abre el ejercicio en la pestaña Ejercicios.',
			},
			{
				texto: '«Volver a hacer la evaluación», en Configuración, Tu plan, borra tu perfil y abre el registro. El historial de sesiones se conserva. Requiere dos confirmaciones y no se puede deshacer.',
			},
		],
	},
	revision: {
		titulo: 'Revisión semanal',
		bloques: [
			{
				texto: 'Desde la segunda semana, la primera sesión de cada semana incluye una pregunta al final de cada ejercicio: cuánto más habrías podido hacer.',
			},
			{
				texto: 'Si un ejercicio resulta fácil en dos revisiones seguidas, la app propone subir la cantidad o cambiar a una variante más difícil. Si no alcanzas el objetivo, propone bajar.',
			},
			{ texto: 'Los cambios se aplican solo si los confirmas.' },
			{
				texto: 'Si esa sesión se interrumpe por dolor, la revisión pasa a la siguiente sesión de la semana.',
			},
		],
	},
	progreso: {
		titulo: 'Progreso y racha',
		bloques: [
			{
				texto: 'La racha es la cantidad de semanas completas seguidas. Una semana se completa al entrenar los días elegidos en tu plan. Dos sesiones en el mismo día cuentan como una.',
			},
			{
				texto: 'La semana en curso no interrumpe la racha hasta que termina. Las sesiones interrumpidas por dolor no cuentan.',
			},
			{
				texto: 'La pestaña Progreso incluye también tu mejor racha, el historial de sesiones con las series de cada ejercicio y los reportes de dolor.',
			},
		],
	},
	avisos: {
		titulo: 'Sonidos, música y vibraciones',
		bloques: [
			{
				texto: 'Los sonidos indican el inicio y el final de cada serie y del descanso, y el final de la sesión. También marcan la cuenta regresiva y las repeticiones del modo automático.',
			},
			{
				texto: 'Una vibración larga indica un cambio. Tres vibraciones cortas indican que faltan 3 segundos de descanso.',
			},
			{
				texto: 'En Configuración, Sonido y música, los efectos y la música tienen interruptor y volumen propios. La música está desactivada de forma predeterminada.',
			},
		],
	},
	pantalla: {
		titulo: 'Aspecto y pantalla',
		bloques: [
			{
				texto: 'En Configuración, Pantalla, «Aspecto» cambia los colores. «Alto contraste» usa negro, blanco y amarillo, para baja visión.',
			},
			{
				texto: 'En Configuración, Pantalla, Animaciones: puedes seguir el ajuste del teléfono, verlas siempre o quitarlas siempre.',
			},
			{
				texto: 'El tamaño del texto es el que elegiste en Android. También puedes ampliar la pantalla con dos dedos.',
			},
			{
				texto: 'La pantalla permanece encendida durante el entrenamiento. Esta opción está en Configuración, Sesión.',
			},
			{
				texto: 'Kin es el personaje de los dibujos de los ejercicios. Lleva vincha deportiva y anteojos oscuros. En Inicio muestra el primer ejercicio de tu próxima sesión, y si ya entrenaste hoy aparece en reposo.',
			},
		],
	},
	datos: {
		titulo: 'Tus datos y la copia de seguridad',
		bloques: [
			{
				texto: 'Los datos se guardan solo en el teléfono. La app no usa cuentas ni servidores y no tiene permiso de acceso a internet.',
			},
			{
				texto: 'Si desinstalas la app o cambias de teléfono, los datos se pierden, salvo que tengas una copia de seguridad.',
			},
			{
				texto: 'En Configuración, Tus datos, «Exportar tus datos» crea la copia y abre las opciones para compartirla.',
			},
			{
				texto: '«Importar datos» reemplaza todos los datos por los del archivo. En una instalación nueva, también puedes recuperar la copia desde la primera pantalla.',
			},
			{
				texto: '«Borrar todo» borra tu perfil y tu historial y abre el registro. Requiere dos confirmaciones y no se puede deshacer.',
			},
		],
	},
	...TEMAS_APP,
};

export const GRUPOS_AYUDA: readonly GrupoAyuda[] = [
	{ id: 'entrenar', titulo: 'Entrenamiento', temas: ['sesion', 'como-se-hace', 'salir'] },
	{ id: 'dolor', titulo: 'Dolor y seguridad', temas: ['dolor', 'zonas', 'tecnica'] },
	{ id: 'plan', titulo: 'Tu plan y tu progreso', temas: ['plan', 'cambiar', 'revision', 'progreso'] },
	{ id: 'app', titulo: 'App y datos', temas: ['avisos', 'pantalla', 'datos', 'actualizar', 'reportar'] },
];
