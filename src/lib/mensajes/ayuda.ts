// Textos de la ayuda: temas y grupos del manual de uso.
import { TEMAS_APP } from './ayuda-app';
import { GUIA_SONIDOS, type FilaGuia } from './guia-sonidos';

export const TOTAL_TEMAS = 18;

export type ParteAyuda = {
	subtitulo?: string;
	parrafos: readonly string[];
	destacado?: boolean;
	muestra?: 'caja' | 'bombo';
	filas?: readonly FilaGuia[];
	escucharDosRepeticiones?: boolean;
};
export type TemaAyuda = { titulo: string; partes: readonly ParteAyuda[] };
export type GrupoAyuda = { id: string; titulo: string; temas: readonly string[] };

// Una dirección de un tema que se fusionó sigue abriendo el tema que lo
// reemplazó.
export const REDIRECCIONES_TEMAS: Record<string, string> = {
	zonas: 'dolor',
	cambiar: 'plan',
};

const { recordatorios, ...temasAppResto } = TEMAS_APP;

// Manual de uso: cada cosa se explica en un solo tema, y los temas van
// en el orden en que hacen falta.
export const TEMAS_AYUDA: Record<string, TemaAyuda> = {
	sesion: {
		titulo: 'Hacer una sesión',
		partes: [
			{ parrafos: ['En Inicio, toca «Iniciar entrenamiento». Cada ejercicio muestra su nombre, la serie en la que estás y cuántas repeticiones o segundos son.'] },
			{ subtitulo: 'Modo automático', parrafos: ['Es el modo predeterminado: la sesión avanza, valga la redundancia, de forma automática y no necesitas tocar la pantalla. Antes de cada ejercicio nuevo tienes un tiempo para ponerte en posición. Después una voz dice el número de cada repetición, y al terminar la serie empieza el descanso.', 'En los ejercicios que se hacen de un lado y después del otro, la app cuenta los dos y te avisa cuándo cambiar.'] },
			{ subtitulo: 'Modo manual', parrafos: ['Haces la serie a tu ritmo y al terminar tocas «Finalizar serie». En los ejercicios por tiempo tocas «Iniciar», y después de una cuenta regresiva de 5 segundos la app mide el tiempo.'] },
			{ subtitulo: 'Pausa y descanso', parrafos: [
				'«Pausar» detiene la sesión. Al reanudar tienes 5 segundos para volver a la posición.',
				'El descanso termina automáticamente. Con «+30 segundos» lo haces más largo, y con «Omitir descanso» pasas a lo que sigue.'
			] },
			{ subtitulo: 'Si hiciste otra cantidad', parrafos: ['La app registra la cantidad indicada. Si hiciste más o menos, toca «Corregir cantidad» durante el descanso.'] },
			{ subtitulo: 'Cambiar estos ajustes', parrafos: ['El modo, la velocidad de las repeticiones y el tiempo de preparación están en Configuración, Entrenamiento.'] },
		],
	},
	ritmo: {
		titulo: 'El ritmo de las repeticiones',
		partes: [
			{ parrafos: ['En el modo automático, cada repetición sigue el ritmo de la música con dos golpes: la caja y el bombo.'] },
			{ subtitulo: 'La caja', parrafos: ['Marca la mitad de la repetición, cuando cambias de dirección.'], muestra: 'caja' },
			{ subtitulo: 'El bombo', parrafos: ['Marca el final, cuando la repetición suma.'], muestra: 'bombo' },
			{ subtitulo: 'Ejercicios por tiempo', parrafos: ['La caja marca los segundos, y el bombo, los últimos cinco.'] },
			{ subtitulo: 'Velocidad', parrafos: ['Cada repetición dura 2 segundos en rápido, 3 en normal y 4 en lento. Se cambia en Configuración, Entrenamiento.'], escucharDosRepeticiones: true },
		],
	},
	sonidos: {
		titulo: 'Qué significa cada sonido',
		partes: [
			{ parrafos: ['Toca un sonido para escucharlo. Suena aunque esté desactivado.'] },
			...GUIA_SONIDOS.map((grupo) => ({
				subtitulo: grupo.titulo,
				parrafos: [],
				filas: grupo.filas
			})),
		],
	},
	'como-se-hace': {
		titulo: 'Cómo se hace cada ejercicio',
		partes: [
			{ parrafos: ['Durante la sesión, «Cómo se hace» abre la descripción del ejercicio. Mientras está abierta, la cuenta se detiene.'] },
			{ subtitulo: 'Qué incluye', parrafos: [
				'La posición inicial, la ejecución, cómo comprobar tu postura y los errores comunes. Todo se explica con el cuerpo y con el contacto con el suelo o la pared, sin depender de la vista.',
				'Al final se indica por qué se eligió el ejercicio y cómo se calculó la cantidad. Con «Ver el movimiento», Kin lo hace en la pantalla.'
			] },
			{ subtitulo: 'Todos los ejercicios', parrafos: ['En la pestaña Ejercicios están todos. Si uno no está en tu plan, se indica el motivo.'] },
		],
	},
	salir: {
		titulo: 'Salir, reanudar o finalizar',
		partes: [
			{ subtitulo: 'Salir y volver después', parrafos: [
				'«Volver al inicio» sale de la sesión sin finalizarla. En Inicio, el botón cambia a «Reanudar sesión», y la serie en curso se inicia de nuevo.',
				'La sesión se guarda automáticamente. Aunque Android cierre la app, puedes reanudarla durante 12 horas.'
			] },
			{ subtitulo: 'Finalizar antes de tiempo', parrafos: ['«Finalizar sesión» la cierra y guarda las series que completaste. Si no completaste ninguna, la sesión no se guarda.'] },
		],
	},
	dolor: {
		titulo: 'Dolor y ejercicios en pausa',
		partes: [
			{ parrafos: ['Detente ante un dolor agudo.'], destacado: true },
			{ subtitulo: 'Durante la sesión', parrafos: [
				'Toca «Reportar dolor», que está en cada ejercicio y en el descanso. Marca las zonas con dolor y confirma.',
				'El ejercicio se pone en pausa durante 28 días y la app propone otro del mismo grupo que no involucre esas zonas. Si no hay ninguno, puedes omitir el ejercicio, revisar tus zonas con dolor o interrumpir la sesión.'
			] },
			{ subtitulo: 'Ejercicios en pausa', parrafos: [
				'A los 28 días, Inicio pregunta si el dolor continúa. «Sin dolor» devuelve el ejercicio a tu plan, con una cantidad menor en las dos primeras sesiones. «El dolor continúa» suma otros 28 días, y «Más tarde» pospone la pregunta.',
				'Para reactivarlo antes, abre el ejercicio en la pestaña Ejercicios y toca «Reactivar ahora».'
			] },
			{ subtitulo: 'Zonas con dolor', parrafos: ['Si ya tienes una zona con dolor, márcala en Perfil, Dolor. Los ejercicios que la involucran no se incluyen en tu plan.'] },
		],
	},
	tecnica: {
		titulo: 'Seguridad y límites de la app',
		partes: [
			{ parrafos: ['Detén la sesión ante dolor en el pecho, dificultad para respirar, mareo intenso o dolor agudo en una articulación. Si el síntoma continúa, busca atención médica.'], destacado: true },
			{ subtitulo: 'La técnica', parrafos: ['La app no usa la cámara ni sensores de movimiento, así que no comprueba la técnica. Cambiar de variante y reactivar un ejercicio en pausa también dependen de ti.'] },
			{ subtitulo: 'El calentamiento', parrafos: ['Las sesiones no incluyen calentamiento. Si quieres hacerlo, hazlo antes de tocar «Iniciar entrenamiento».'] },
			{ subtitulo: 'La consulta médica', parrafos: ['La app no la reemplaza. Si tienes una condición de salud o dudas sobre un ejercicio, consulta a un profesional.'] },
			{ subtitulo: 'Si hoy no puedes con un ejercicio', parrafos: ['Toca «Cambiar u omitir». Puedes hacer una variante más fácil o pasar al siguiente. Es solo por hoy.'] },
		],
	},
	plan: {
		titulo: 'Tu plan',
		partes: [
			{ subtitulo: 'Cómo se crea', parrafos: [
				'En el registro haces una prueba por grupo: flexiones para empujar, remo para tirar, sentadillas para piernas y plancha para abdomen. Los ejercicios de cada grupo dependen del resultado de su prueba.',
				'Si el resultado es cero, el grupo empieza por el ejercicio más fácil. Sin barra ni anclaje no hay prueba de tirar, y no se incluyen los ejercicios que los requieren.',
				'El plan se crea con reglas fijas: con los mismos datos, las sesiones son siempre las mismas.'
			] },
			{ subtitulo: 'Días por semana', parrafos: ['Con 2 o 3 días, cada sesión es de cuerpo completo. Con 4 o 5 días, en nivel intermedio o avanzado, se alternan tren superior y tren inferior.'] },
			{ subtitulo: 'Duración', parrafos: ['La duración que eliges es un máximo, y la sesión puede durar menos. Si el plan la supera, primero se reducen las series y después se quitan los ejercicios de menor prioridad.'] },
			{ subtitulo: 'Después de una pausa', parrafos: ['Si pasas dos semanas o más sin entrenar, la app reduce la cantidad de cada ejercicio: a la mitad la primera semana, y al 70 % la segunda. En Inicio puedes elegir la cantidad completa.'] },
			{ subtitulo: 'Cambiar tu plan', parrafos: ['El objetivo, los días, la duración y el equipo se cambian en Perfil, y se aplican desde la próxima sesión. Para cambiar un ejercicio, ábrelo en Ejercicios: puedes usar otra variante o dejar fuera ese movimiento.'] },
			{ subtitulo: 'Corregir la evaluación', parrafos: ['En Perfil, Evaluación, cada prueba muestra tu último resultado. Ábrela para repetirla o corregir el número. Se ajustan tu nivel y los ejercicios que dependen de esa prueba, y tu historial se conserva.'] },
		],
	},
	objetivos: {
		titulo: 'Qué cambia con cada objetivo',
		partes: [
			{ parrafos: ['El objetivo cambia cuántas repeticiones haces, qué variantes se eligen, cuánto descansas y en qué orden van los ejercicios.'] },
			{ subtitulo: 'Fuerza', parrafos: ['Son de 4 a 6 repeticiones, con las variantes más difíciles que tengas disponibles. El descanso es el más largo: 2 minutos y medio.'] },
			{ subtitulo: 'Hipertrofia', parrafos: ['Son de 8 a 12 repeticiones, para aumentar el músculo. El descanso es de 1 minuto y medio.'] },
			{ subtitulo: 'Resistencia', parrafos: ['Son de 15 a 20 repeticiones, con las variantes más fáciles que tengas disponibles. El descanso es de 1 minuto.'] },
			{ subtitulo: 'El orden de los ejercicios', parrafos: ['Con fuerza e hipertrofia van en parejas: una serie de cada ejercicio y después el descanso. Con resistencia van en circuito: una serie de cada ejercicio de la sesión, y se descansa al terminar la vuelta.'] },
		],
	},
	revision: {
		titulo: 'Revisión semanal',
		partes: [
			{ parrafos: ['Desde la segunda semana, en la primera sesión de cada semana, la app pregunta al final de cada ejercicio cuánto más habrías podido hacer.'] },
			{ subtitulo: 'Qué cambia con tus respuestas', parrafos: ['Si un ejercicio resulta fácil en dos revisiones seguidas, la app propone subir la cantidad o cambiar a una variante más difícil. Si no alcanzas el objetivo, propone bajar. Los cambios se aplican solo si los confirmas.'] },
			{ subtitulo: 'Si interrumpes esa sesión', parrafos: ['Si se interrumpe por dolor, la revisión pasa a la siguiente sesión de la semana.'] },
			{ subtitulo: 'Después de una pausa', parrafos: ['Mientras la cantidad está reducida no hay revisión.'] },
		],
	},
	progreso: {
		titulo: 'Progreso y racha',
		partes: [
			{ subtitulo: 'La racha', parrafos: [
				'Es la cantidad de semanas completas seguidas. Una semana está completa cuando entrenas los días elegidos en tu plan. Dos sesiones en el mismo día suman un solo día.',
				'La semana en curso no interrumpe la racha hasta que termina. Las sesiones interrumpidas por dolor no suman.'
			] },
			{ subtitulo: 'La pestaña Progreso', parrafos: ['Empieza por la semana en curso: los días que entrenaste y los que faltan. Después están la racha, el historial de sesiones, agrupado por semana, y los reportes de dolor. Cada sesión se abre para ver las series de cada ejercicio.'] },
		],
	},
	recordatorios,
	kin: {
		titulo: 'Kin',
		partes: [
			{ parrafos: ['Kin es el personaje de la app y hace los ejercicios en los dibujos. No ve, lee en braille y usa un bastón blanco, que deja a un lado para entrenar. Lleva vincha deportiva y lentes oscuros.'] },
			{ subtitulo: 'En Inicio', parrafos: ['Kin y su globo son un solo botón. Cada vez que tocas a Kin dice algo distinto: primero muestra el ejercicio con el que empieza tu próxima sesión y después responde sobre su aspecto y sobre lo que entrenaron. Si ya entrenaste hoy, descansa.'] },
			{ subtitulo: 'En las otras pestañas', parrafos: ['En Ejercicios, Kin salta la cuerda y dice en qué variante estás de cada movimiento. En Progreso construye un escalón por semana, con un bloque por cada día de tu plan. Cuando lo termina, se sube. En Perfil lee tu ficha en braille. Al tocar a Kin, en todas dice algo más.'] },
			{ subtitulo: 'Sus movimientos', parrafos: [
				'Mientras espera, Kin se mueve y a veces hace un sonido. El lector de pantalla dice algunos de esos movimientos.',
				'Cuando Kin no está a la vista, no se mueve ni suena.',
				'Los anuncios y los sonidos se cambian en Configuración, Sonido y música, Voz de Kin.'
			] },
			{ subtitulo: 'Entrenar sin Kin', parrafos: ['En Configuración, Pantalla, desactiva «Mostrar a Kin». Se quitan su figura, su voz, sus consejos y su festejo. Los dibujos de los ejercicios y los sonidos de la sesión siguen igual.'] },
		],
	},
	avisos: {
		titulo: 'Sonidos, música y vibraciones',
		partes: [
			{ subtitulo: 'Sonidos', parrafos: [
				'Indican cada paso de la sesión y las acciones en la app. En «Qué significa cada sonido», en esta Ayuda, puedes escucharlos uno por uno.',
				'En Configuración, Sonido y música, Efectos de sonido, «Elegir sonidos» activa o desactiva cada uno.'
			] },
			{ subtitulo: 'Música', parrafos: ['Está activada de forma predeterminada. Durante la sesión se puede atenuar. Se desactiva, y se cambia su volumen, en Configuración, Sonido y música, Música.'] },
			{ subtitulo: 'Voz', parrafos: ['Si no hay un lector de pantalla activado, una voz dice las repeticiones y los avisos de la sesión automática. Su velocidad y su volumen están en Configuración, Sonido y música, Voz de la sesión.'] },
			{ subtitulo: 'Voz de Kin', parrafos: ['En Configuración, Sonido y música, Voz de Kin, puedes elegir cuándo se oye. Ahí también está «Anuncios de los gestos de Kin», para elegir si el lector de pantalla dice todos los movimientos de Kin, algunos o ninguno.'] },
			{ subtitulo: 'Vibraciones', parrafos: ['Una vibración larga indica un cambio. Tres vibraciones cortas indican que faltan 3 segundos de descanso. También están en «Qué significa cada sonido».'] },
			{ subtitulo: 'Créditos', parrafos: [
				'Efectos de sonido de ElevenLabs (elevenlabs.io) y de Mixkit (mixkit.co).',
				'El sonido de volver es whoosh.soft, de junggle (freesound.org/s/73263), con licencia CC BY 4.0 (creativecommons.org/licenses/by/4.0). Se recortó y se bajó su volumen.'
			] },
		],
	},
	pantalla: {
		titulo: 'Aspecto y pantalla',
		partes: [
			{ subtitulo: 'Colores', parrafos: ['Se cambian en Configuración, Pantalla, Aspecto. «Alto contraste» usa negro, blanco y amarillo, para baja visión.'] },
			{ subtitulo: 'Animaciones', parrafos: ['Están activadas de forma predeterminada. En Configuración, Pantalla, puedes desactivarlas o seguir el ajuste del teléfono.'] },
			{ subtitulo: 'Tamaño del texto', parrafos: ['Es el que elegiste en Android. También puedes ampliar la pantalla con dos dedos.'] },
			{ subtitulo: 'Pantalla encendida', parrafos: ['La pantalla permanece encendida durante el entrenamiento. Se cambia en Configuración, Entrenamiento.'] },
		],
	},
	datos: {
		titulo: 'Tus datos y la copia de seguridad',
		partes: [
			{ subtitulo: 'Dónde se guardan', parrafos: ['Solo en el teléfono. La app no usa cuentas ni servidores, y no tiene permiso de acceso a internet. Si la desinstalas o cambias de teléfono, los datos se pierden, salvo que tengas una copia de seguridad.'] },
			{ subtitulo: 'Guardar una copia', parrafos: ['En Configuración, Copia y borrado de datos, «Exportar tus datos» crea la copia y abre las opciones para compartirla.'] },
			{ subtitulo: 'Recuperar la copia', parrafos: ['«Importar datos», en el mismo lugar, reemplaza todos los datos por los del archivo. En una instalación nueva, puedes recuperarla al final del aviso médico, que sale después de la bienvenida.'] },
			{ subtitulo: 'Borrar todo', parrafos: ['En Configuración, Copia y borrado de datos, «Borrar todo» borra tu perfil, tu historial y tus reportes de dolor, y abre el registro. Úsalo si otra persona va a usar la app. Requiere dos confirmaciones y no se puede deshacer.'] },
		],
	},
	...temasAppResto,
};

export const GRUPOS_AYUDA: readonly GrupoAyuda[] = [
	{ id: 'entrenar', titulo: 'Entrenamiento', temas: ['sesion', 'ritmo', 'sonidos', 'como-se-hace', 'salir'] },
	{ id: 'dolor', titulo: 'Dolor y seguridad', temas: ['dolor', 'tecnica'] },
	{ id: 'plan', titulo: 'Tu plan y tu progreso', temas: ['plan', 'objetivos', 'revision', 'progreso', 'recordatorios'] },
	{ id: 'app', titulo: 'App y datos', temas: ['kin', 'avisos', 'pantalla', 'datos', 'actualizar', 'reportar'] },
	{ id: 'consejos', titulo: 'Consejos de Kin', temas: [] },
];
