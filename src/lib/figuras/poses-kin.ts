// Kin sentado en el piso y de pie, fuera del catálogo de ejercicios. Comparte
// el tipo Figura y el estilo del personaje con las figuras de ejercicios.

import type { Figura } from './figuras';
import {
	BASE_BASTON, BASE_CUERDA, BASE_LECTURA, BASE_PERDIDO, BASE_PIE, BASE_SENTADO,
	type PosturaKin,
} from './bases-kin';
import { entradasDe } from './gestos-kin';
import { esqueleto } from './esqueleto';
import { personaje } from './personaje';
import { ESTILO_PERSONAJE } from './estilo-personaje';

export const KIN_REPOSO_ID = 'kin-reposo';
export const KIN_DE_PIE_ID = 'kin-de-pie';
export const KIN_BASTON_ID = 'kin-baston';
export const KIN_FESTEJO_ID = 'kin-festejo';
export const KIN_LECTURA_ID = 'kin-lectura';
export const KIN_PERDIDO_ID = 'kin-perdido';
export const KIN_TRISTE_ID = 'kin-triste';
export const KIN_CUERDA_ID = 'kin-cuerda';
export const KIN_DEJA_ID = 'kin-deja';
export const KIN_RECOGE_ID = 'kin-recoge';

const dejarBaston: Figura = {
	...BASE_BASTON,
	inicio: BASE_BASTON.inicio,
	llegada: {
		cadera: [43, 70.5], tronco: 24, cuello: 44,
		manos: [[58, 71], [70.5, 89]], pies: [[55, 87], [30, 87]], baston: 180,
	},
	medio: {
		cadera: [46, 59], tronco: 66, cuello: 72,
		manos: [[60, 60], [70, 49.8]], pies: [[53, 87], [40, 86]], puntas: [0, -25], baston: 135,
	},
	gesto: 1,
	msVuelta: 900,
	ida: true,
};

const recogerBaston: Figura = {
	...dejarBaston,
	inicio: dejarBaston.llegada,
	llegada: BASE_BASTON.inicio,
};

const figurasDe = (postura: PosturaKin): Record<string, Figura> =>
	Object.fromEntries(entradasDe(postura).map(({ id, figura }) => [id, figura]));

export const POSICIONES_KIN: Record<string, Figura> = {
	[KIN_REPOSO_ID]: BASE_SENTADO,
	[KIN_DE_PIE_ID]: BASE_PIE,
	[KIN_BASTON_ID]: BASE_BASTON,
	[KIN_DEJA_ID]: dejarBaston,
	[KIN_RECOGE_ID]: recogerBaston,
	[KIN_LECTURA_ID]: BASE_LECTURA,
	[KIN_PERDIDO_ID]: BASE_PERDIDO,
	[KIN_TRISTE_ID]: {
		...BASE_PERDIDO,
		animo: 'triste',
	},
	[KIN_CUERDA_ID]: BASE_CUERDA,
	[KIN_FESTEJO_ID]: {
		frente: true,
		entorno: [],
		codos: -1,
		arco: 'abierto',
		animo: 'contento',
		inicio: {
			cadera: [50, 54], tronco: 90,
			manos: [[63, 55.4], [37, 55.4]], pies: [[55, 88], [45, 88]],
		},
		llegada: {
			cadera: [50, 54], tronco: 90,
			manos: [[70, 3.2], [30, 3.2]], pies: [[56.5, 88], [43.5, 88]],
		},
	},
	...figurasDe('pie'),
	...figurasDe('baston'),
	...figurasDe('sentado'),
	...figurasDe('lectura'),
	...figurasDe('baldosas'),
	...figurasDe('semana'),
	...figurasDe('perdido'),
	...figurasDe('cuerda'),
};

// Cuadro cuadrado justo de las manos a los pies: con él, la altura visible de
// la figura es la que pida el componente, sin aire del cuadro del ejercicio.
const festejo = POSICIONES_KIN[KIN_FESTEJO_ID]!;
const zFestejo = esqueleto(festejo, 1);
const radioCabeza = ESTILO_PERSONAJE.radioCabeza;
const centroCabeza = personaje(zFestejo, festejo).centro;
const arribaFestejo = Math.min(
	...zFestejo.brazos.map((brazo) => brazo[2]![1] - ESTILO_PERSONAJE.miembro.mano),
	centroCabeza[1] - radioCabeza,
) - 1;
const abajoFestejo = Math.max(
	...zFestejo.piernas.map((pierna) => pierna[3]![1] + ESTILO_PERSONAJE.miembro.zapatilla[1]),
	centroCabeza[1] + radioCabeza,
) + 1;
const ladoFestejo = abajoFestejo - arribaFestejo;

export const CUADRO_FESTEJO =
	`${(50 - ladoFestejo / 2).toFixed(2)} ${arribaFestejo.toFixed(2)} ${ladoFestejo.toFixed(2)} ${ladoFestejo.toFixed(2)}`;
