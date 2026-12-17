// Descripciones propioceptivas para las 4 evaluaciones de F-01.7.
// Cada campo es una lista de pasos o claves cortas (mismo formato que el
// catálogo). Registro corto y no-visual, en tuteo neutro. El remo se hace en
// suspensión, no bajo una mesa.
// PROVISIONAL: redacción propia coherente con catalogo.json; falta la
// validación del profesional de actividad física adaptada (deuda).

import type { DescripcionPropioceptiva } from '$lib/motor/schema';

export const DESCRIPCION_FLEXIONES: DescripcionPropioceptiva = {
	posicion_inicial: [
		'Boca abajo, apoya las manos a los costados del pecho, ligeramente más abiertas que los hombros, y la punta de los pies al ancho de las caderas.',
		'Empuja el suelo y estira los brazos hasta que el cuerpo forme una línea recta de la cabeza a los talones. Aprieta el abdomen y los glúteos para sostener la línea.'
	],
	ejecucion: [
		'Toma aire, dobla los codos y baja el cuerpo entero, con los codos cerca del cuerpo, hasta que el pecho esté a un puño del suelo.',
		'Suelta el aire y empuja el suelo hasta estirar los brazos.',
		'Cuenta cada repetición completa y detente cuando no puedas mantener la postura.'
	],
	referencias_propioceptivas: [
		'Los hombros se colocan sobre las manos, con el abdomen y los glúteos firmes.',
		'El cuerpo forma una línea recta de la cabeza a los talones y sube y baja en una sola pieza. La espalda baja se mantiene neutra y no duele.',
		'Como referencia, apoya un puño bajo el pecho: la repetición es válida cuando el pecho lo roza.'
	],
	errores_comunes: [
		'Si la cadera se cae y la espalda se arquea, aprieta los glúteos y el abdomen antes de cada repetición hasta recuperar la línea.',
		'Si no completas el recorrido o subes la cadera para descansar, la repetición no cuenta.',
		'Si no puedes hacer ninguna, toca «No puedo hacer ninguna». Es un resultado válido.'
	],
};

export const DESCRIPCION_REMO_SUSPENSION: DescripcionPropioceptiva = {
	posicion_inicial: [
		'Cuelga la correa o las anillas de un anclaje firme. Tira fuerte de ellas antes de empezar para comprobar que resisten tu peso.',
		'Toma los agarres al ancho de los hombros, con los brazos estirados.',
		'Estira las piernas, con los talones en el suelo, y forma una línea recta de la cabeza a los talones, con el cuerpo inclinado hacia atrás.'
	],
	ejecucion: [
		'Tira de los agarres y acerca el pecho a las manos, con los codos hacia atrás y cerca del cuerpo.',
		'Junta los omóplatos como si quisieras unirlos y detente un segundo arriba. Baja despacio hasta estirar los brazos del todo.',
		'Cuenta cada repetición completa y detente cuando no puedas mantener la postura.'
	],
	referencias_propioceptivas: [
		'El cuerpo forma una línea recta de la cabeza a los talones, sin que la cadera se hunda ni se eleve.',
		'Los omóplatos se juntan arriba y los codos apuntan hacia atrás, cerca del cuerpo.',
		'Una repetición es válida cuando el pecho se acerca a las manos. El ejercicio es más difícil cuanto más adelante estén los pies.'
	],
	errores_comunes: [
		'Si te impulsas o encoges los hombros hacia las orejas, reduce la velocidad.',
		'Si la cadera se hunde, aprieta el abdomen y los glúteos hasta recuperar la línea recta.',
		'Si no tienes anclaje o no puedes hacer ninguna, toca «No puedo hacer ninguna». Es un resultado válido.'
	],
};

export const DESCRIPCION_SENTADILLAS: DescripcionPropioceptiva = {
	posicion_inicial: [
		'Ponte de pie con los pies ligeramente más abiertos que el ancho de las caderas y las puntas ligeramente hacia afuera.',
		'Reparte el peso entre el talón y la planta de los dos pies. Mantén la espalda erguida con el pecho arriba y los brazos al frente.'
	],
	ejecucion: [
		'Toma aire, lleva la cadera hacia atrás y dobla las rodillas hasta que los muslos se acerquen a la horizontal, sin perder la espalda recta.',
		'Empuja con los pies, suelta el aire y vuelve a ponerte de pie.',
		'Cuenta cada repetición completa y detente cuando no puedas mantener la postura.'
	],
	referencias_propioceptivas: [
		'El peso se mantiene en toda la planta de los dos pies, sin despegar los talones.',
		'Las rodillas siguen la línea de los pies, ni hacia adentro ni hacia afuera.',
		'Para comprobar la profundidad, apoya una mano en el muslo: la repetición es válida cuando está cerca de la horizontal.'
	],
	errores_comunes: [
		'Si las rodillas se juntan hacia adentro, ábrelas hacia afuera durante todo el movimiento.',
		'Si la espalda baja se redondea, reduce la profundidad hasta mantenerla recta.',
		'Si no puedes hacer ninguna, toca «No puedo hacer ninguna». Es un resultado válido.'
	],
};

export const DESCRIPCION_PLANCHA: DescripcionPropioceptiva = {
	posicion_inicial: [
		'Acuéstate boca abajo y apoya los antebrazos en el suelo, con los codos justo debajo de los hombros, y la punta de los pies al ancho de las caderas.',
		'Empuja con los antebrazos y levanta el cuerpo hasta que forme una línea recta de la cabeza a los talones.'
	],
	ejecucion: [
		'Sostén la posición sin moverte y respira con normalidad mientras la app mide el tiempo.',
		'Aprieta el abdomen y los glúteos para mantener la línea recta.',
		'Cuando la cadera caiga o suba y no puedas corregirla, finaliza la medición.'
	],
	referencias_propioceptivas: [
		'El abdomen se mantiene firme y la espalda baja forma un plano, sin hundirse ni arquearse.',
		'El peso se reparte entre los antebrazos y la punta de los pies.',
		'Los hombros se mantienen lejos de las orejas y el cuello en línea con la espalda.'
	],
	errores_comunes: [
		'Si la cadera se hunde y la espalda se arquea, aprieta el abdomen y los glúteos hasta recuperar la línea.',
		'Si subes la cadera en V, bájala hasta formar la línea recta. Si contienes el aire, respira de forma pareja.',
		'Si no puedes sostenerla, toca «No puedo sostenerla». Es un resultado válido.'
	],
};
