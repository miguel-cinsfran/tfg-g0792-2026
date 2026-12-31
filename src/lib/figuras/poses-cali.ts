// Cali sentado en el piso y de pie, fuera del catálogo de ejercicios. Comparte
// el tipo Figura y el estilo del personaje con las figuras de ejercicios.

import { dePie, type Figura, type Postura } from './figuras';
import { esqueleto } from './esqueleto';
import { personaje } from './personaje';
import { ESTILO_PERSONAJE } from './estilo-personaje';

export const CALI_REPOSO_ID = 'cali-reposo';
export const CALI_DE_PIE_ID = 'cali-de-pie';

export const CALI_PIE_ANTEOJOS_ID = 'cali-pie-anteojos';
export const CALI_PIE_MIRAR_ID = 'cali-pie-mirar';
export const CALI_PIE_ESTIRAR_ID = 'cali-pie-estirar';
export const CALI_PIE_RESPIRAR_ID = 'cali-pie-respirar';
export const CALI_PIE_PESO_ID = 'cali-pie-peso';
export const CALI_PIE_SALUDAR_ID = 'cali-pie-saludar';
export const CALI_PIE_MUSCULOS_ID = 'cali-pie-musculos';
export const CALI_PIE_VINCHA_ID = 'cali-pie-vincha';
export const CALI_PIE_RODILLA_ID = 'cali-pie-rodilla';
export const CALI_PIE_PUNTAS_ID = 'cali-pie-puntas';
export const CALI_PIE_SENTADILLA_ID = 'cali-pie-sentadilla';
export const CALI_PIE_RITMO_ID = 'cali-pie-ritmo';
export const CALI_PIE_CINTURA_ID = 'cali-pie-cintura';
export const CALI_PIE_GOLPE_ID = 'cali-pie-golpe';
export const CALI_PIE_SALTITOS_ID = 'cali-pie-saltitos';
export const CALI_PIE_OREJA_ID = 'cali-pie-oreja';
export const CALI_PIE_MARCHA_ID = 'cali-pie-marcha';
export const CALI_FESTEJO_ID = 'cali-festejo';

export const CALI_SENTADO_ANTEOJOS_ID = 'cali-sentado-anteojos';
export const CALI_SENTADO_MIRAR_ID = 'cali-sentado-mirar';
export const CALI_SENTADO_ESTIRAR_ID = 'cali-sentado-estirar';
export const CALI_SENTADO_RESPIRAR_ID = 'cali-sentado-respirar';
export const CALI_SENTADO_VINCHA_ID = 'cali-sentado-vincha';
export const CALI_SENTADO_PIES_ID = 'cali-sentado-pies';
export const CALI_SENTADO_RODILLAS_ID = 'cali-sentado-rodillas';
export const CALI_SENTADO_RITMO_ID = 'cali-sentado-ritmo';
export const CALI_SENTADO_FRENTE_ID = 'cali-sentado-frente';
export const CALI_SENTADO_DOBLA_ID = 'cali-sentado-dobla';
export const CALI_SENTADO_MOVER_PIES_ID = 'cali-sentado-mover-pies';
export const CALI_SENTADO_SALUDAR_ID = 'cali-sentado-saludar';
export const CALI_SENTADO_ATRAS_ID = 'cali-sentado-atras';

export const GESTOS_PIE = [
	CALI_PIE_ANTEOJOS_ID, CALI_PIE_MIRAR_ID, CALI_PIE_ESTIRAR_ID,
	CALI_PIE_RESPIRAR_ID, CALI_PIE_PESO_ID, CALI_PIE_SALUDAR_ID,
	CALI_PIE_MUSCULOS_ID, CALI_PIE_VINCHA_ID, CALI_PIE_RODILLA_ID,
	CALI_PIE_PUNTAS_ID, CALI_PIE_SENTADILLA_ID, CALI_PIE_RITMO_ID,
	CALI_PIE_CINTURA_ID, CALI_PIE_GOLPE_ID, CALI_PIE_SALTITOS_ID,
	CALI_PIE_OREJA_ID, CALI_PIE_MARCHA_ID,
] as const;

export const GESTOS_SENTADO = [
	CALI_SENTADO_ANTEOJOS_ID, CALI_SENTADO_MIRAR_ID,
	CALI_SENTADO_ESTIRAR_ID, CALI_SENTADO_RESPIRAR_ID,
	CALI_SENTADO_VINCHA_ID, CALI_SENTADO_PIES_ID,
	CALI_SENTADO_RODILLAS_ID, CALI_SENTADO_RITMO_ID,
	CALI_SENTADO_FRENTE_ID, CALI_SENTADO_DOBLA_ID,
	CALI_SENTADO_MOVER_PIES_ID, CALI_SENTADO_SALUDAR_ID,
	CALI_SENTADO_ATRAS_ID,
] as const;

const sentado: Figura = {
	cara: 'adelante',
	e: [{ tipo: 'linea', d: [[4, 91], [96, 91]] }],
	a: {
		c: [52, 91],
		t: 110,
		n: 90,
		m: [[34, 91.5], [34, 91.5]],
		p: [[86, 90], [86, 90]],
		dp: 0,
	},
	b: {
		c: [52, 91],
		t: 110,
		n: 90,
		m: [[34, 91.5], [34, 91.5]],
		p: [[86, 90], [86, 90]],
		dp: 0,
	},
	cm: -1,
	quieta: true,
};

const esperaPie = dePie(50);

const parado: Figura = {
	cara: 'adelante',
	e: sentado.e,
	a: esperaPie,
	b: esperaPie,
	cm: -1,
	quieta: true,
};

const pie = parado.a.p[0]!;

const gestoDe = (base: Figura, b: Postura, vueltas: 1 | 2 = 1): Figura => ({
	...base,
	b,
	icono: 'a',
	gesto: vueltas,
	quieta: false,
});

export const POSICIONES_CALI: Record<string, Figura> = {
	[CALI_REPOSO_ID]: sentado,
	[CALI_DE_PIE_ID]: parado,
	[CALI_FESTEJO_ID]: {
		frente: true,
		e: [],
		cm: -1,
		animo: 'contento',
		ladosIguales: true,
		a: {
			c: [50, 54], t: 90,
			m: [[60, 51], [40, 51]], p: [[55, 88], [45, 88]],
		},
		b: {
			c: [50, 54], t: 90,
			m: [[70, 9], [30, 9]], p: [[56.5, 88], [43.5, 88]],
		},
	},
	[CALI_PIE_ANTEOJOS_ID]: gestoDe(parado, {
		...parado.a, m: [[53, 16], [52, 51]],
	}),
	[CALI_PIE_MIRAR_ID]: {
		...gestoDe(parado, { ...parado.a, n: 110 }), cara: 'arriba',
	},
	[CALI_PIE_ESTIRAR_ID]: gestoDe(parado, {
		...parado.a, m: [[64, 9], [62, 9]],
	}),
	[CALI_PIE_RESPIRAR_ID]: gestoDe(parado, { ...parado.a, t: 94 }),
	[CALI_PIE_PESO_ID]: gestoDe(parado, { ...parado.a, c: [53, 54] }),
	[CALI_PIE_SALUDAR_ID]: gestoDe(parado, {
		...parado.a, m: [[68, 13], [52, 51]],
	}, 2),
	[CALI_PIE_MUSCULOS_ID]: {
		...gestoDe(parado, {
			...parado.a, m: [[64, 16], [36, 16]],
		}, 2),
		cm: [1, -1],
	},
	[CALI_SENTADO_ANTEOJOS_ID]: gestoDe(sentado, {
		...sentado.a, m: [[46, 54], [34, 91.5]],
	}),
	[CALI_SENTADO_MIRAR_ID]: {
		...gestoDe(sentado, { ...sentado.a, n: 110 }), cara: 'arriba',
	},
	[CALI_SENTADO_ESTIRAR_ID]: gestoDe(sentado, {
		...sentado.a, t: 90, n: 90, m: [[66, 47], [64, 47]],
	}),
	[CALI_SENTADO_RESPIRAR_ID]: gestoDe(sentado, { ...sentado.a, t: 106 }),
	[CALI_PIE_VINCHA_ID]: gestoDe(parado, {
		...parado.a, m: [[44, 9], [52, 51]],
	}),
	[CALI_PIE_RODILLA_ID]: gestoDe(parado, {
		...parado.a, p: [[60, 71], pie], m: [[64, 55], [62, 55]],
	}),
	[CALI_PIE_PUNTAS_ID]: gestoDe(parado, {
		...parado.a, c: [50.5, 50], p: [[50, 83], [50, 83]], dp: -42,
		m: [[55, 47], [55, 47]],
	}),
	[CALI_PIE_SENTADILLA_ID]: gestoDe(parado, {
		...parado.a, c: [43, 63], t: 66, n: 78, m: [[77, 40], [75, 40]],
	}),
	[CALI_PIE_RITMO_ID]: gestoDe(parado, {
		...parado.a, c: [50, 54.6], n: 68,
	}, 2),
	[CALI_PIE_CINTURA_ID]: {
		...gestoDe(parado, { ...parado.a, m: [[50, 50], [50, 50]] }), cm: 1,
	},
	[CALI_PIE_GOLPE_ID]: gestoDe(parado, {
		...parado.a, t: 84, m: [[76, 27], [54, 38]],
	}, 2),
	[CALI_PIE_SALTITOS_ID]: gestoDe(parado, {
		...parado.a, c: [50, 50], p: [[48, 83], [48, 83]], dp: -35,
		m: [[63, 33], [37, 36]],
	}, 2),
	[CALI_PIE_OREJA_ID]: gestoDe(parado, {
		...parado.a, n: 80, m: [[48, 14], [52, 51]],
	}),
	[CALI_PIE_MARCHA_ID]: gestoDe(parado, {
		...parado.a, p: [[57, 73], pie], m: [[40, 47], [65, 40]],
	}, 2),
	[CALI_SENTADO_VINCHA_ID]: gestoDe(sentado, {
		...sentado.a, m: [[37, 46], [34, 91.5]],
	}),
	[CALI_SENTADO_PIES_ID]: gestoDe(sentado, {
		...sentado.a, t: 42, n: 50, m: [[91, 82], [91, 82]],
	}),
	[CALI_SENTADO_RODILLAS_ID]: gestoDe(sentado, {
		...sentado.a, t: 98, n: 88, p: [[70, 90], [70, 90]],
		m: [[70, 76], [70, 76]],
	}),
	[CALI_SENTADO_RITMO_ID]: gestoDe(sentado, {
		...sentado.a, n: 66,
	}, 2),
	[CALI_SENTADO_FRENTE_ID]: gestoDe(sentado, {
		...sentado.a, m: [[51, 45], [34, 91.5]],
	}),
	[CALI_SENTADO_DOBLA_ID]: gestoDe(sentado, {
		...sentado.a, p: [[70, 90], [86, 90]],
	}),
	[CALI_SENTADO_MOVER_PIES_ID]: gestoDe(sentado, {
		...sentado.a, dp: 62,
	}, 2),
	[CALI_SENTADO_SALUDAR_ID]: gestoDe(sentado, {
		...sentado.a, m: [[62, 50], [34, 91.5]],
	}, 2),
	[CALI_SENTADO_ATRAS_ID]: gestoDe(sentado, {
		...sentado.a, t: 128, n: 116, m: [[26, 91.5], [26, 91.5]],
	}),
};

// Cuadro cuadrado justo de las manos a los pies: con él, la altura visible de
// la figura es la que pida el componente, sin aire del cuadro del ejercicio.
const festejo = POSICIONES_CALI[CALI_FESTEJO_ID]!;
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
