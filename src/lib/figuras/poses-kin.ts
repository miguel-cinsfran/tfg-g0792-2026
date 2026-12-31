// Kin sentado en el piso y de pie, fuera del catálogo de ejercicios. Comparte
// el tipo Figura y el estilo del personaje con las figuras de ejercicios.

import { dePie, type Figura, type Postura } from './figuras';
import { esqueleto } from './esqueleto';
import { personaje } from './personaje';
import { ESTILO_PERSONAJE } from './estilo-personaje';

export const KIN_REPOSO_ID = 'kin-reposo';
export const KIN_DE_PIE_ID = 'kin-de-pie';

export const KIN_PIE_ANTEOJOS_ID = 'kin-pie-anteojos';
export const KIN_PIE_MIRAR_ID = 'kin-pie-mirar';
export const KIN_PIE_ESTIRAR_ID = 'kin-pie-estirar';
export const KIN_PIE_RESPIRAR_ID = 'kin-pie-respirar';
export const KIN_PIE_PESO_ID = 'kin-pie-peso';
export const KIN_PIE_SALUDAR_ID = 'kin-pie-saludar';
export const KIN_PIE_MUSCULOS_ID = 'kin-pie-musculos';
export const KIN_PIE_VINCHA_ID = 'kin-pie-vincha';
export const KIN_PIE_RODILLA_ID = 'kin-pie-rodilla';
export const KIN_PIE_PUNTAS_ID = 'kin-pie-puntas';
export const KIN_PIE_SENTADILLA_ID = 'kin-pie-sentadilla';
export const KIN_PIE_RITMO_ID = 'kin-pie-ritmo';
export const KIN_PIE_CINTURA_ID = 'kin-pie-cintura';
export const KIN_PIE_GOLPE_ID = 'kin-pie-golpe';
export const KIN_PIE_SALTITOS_ID = 'kin-pie-saltitos';
export const KIN_PIE_OREJA_ID = 'kin-pie-oreja';
export const KIN_PIE_MARCHA_ID = 'kin-pie-marcha';
export const KIN_FESTEJO_ID = 'kin-festejo';

export const KIN_SENTADO_ANTEOJOS_ID = 'kin-sentado-anteojos';
export const KIN_SENTADO_MIRAR_ID = 'kin-sentado-mirar';
export const KIN_SENTADO_ESTIRAR_ID = 'kin-sentado-estirar';
export const KIN_SENTADO_RESPIRAR_ID = 'kin-sentado-respirar';
export const KIN_SENTADO_VINCHA_ID = 'kin-sentado-vincha';
export const KIN_SENTADO_PIES_ID = 'kin-sentado-pies';
export const KIN_SENTADO_RODILLAS_ID = 'kin-sentado-rodillas';
export const KIN_SENTADO_RITMO_ID = 'kin-sentado-ritmo';
export const KIN_SENTADO_FRENTE_ID = 'kin-sentado-frente';
export const KIN_SENTADO_DOBLA_ID = 'kin-sentado-dobla';
export const KIN_SENTADO_MOVER_PIES_ID = 'kin-sentado-mover-pies';
export const KIN_SENTADO_SALUDAR_ID = 'kin-sentado-saludar';
export const KIN_SENTADO_ATRAS_ID = 'kin-sentado-atras';

export const GESTOS_PIE = [
	KIN_PIE_ANTEOJOS_ID, KIN_PIE_MIRAR_ID, KIN_PIE_ESTIRAR_ID,
	KIN_PIE_RESPIRAR_ID, KIN_PIE_PESO_ID, KIN_PIE_SALUDAR_ID,
	KIN_PIE_MUSCULOS_ID, KIN_PIE_VINCHA_ID, KIN_PIE_RODILLA_ID,
	KIN_PIE_PUNTAS_ID, KIN_PIE_SENTADILLA_ID, KIN_PIE_RITMO_ID,
	KIN_PIE_CINTURA_ID, KIN_PIE_GOLPE_ID, KIN_PIE_SALTITOS_ID,
	KIN_PIE_OREJA_ID, KIN_PIE_MARCHA_ID,
] as const;

export const GESTOS_SENTADO = [
	KIN_SENTADO_ANTEOJOS_ID, KIN_SENTADO_MIRAR_ID,
	KIN_SENTADO_ESTIRAR_ID, KIN_SENTADO_RESPIRAR_ID,
	KIN_SENTADO_VINCHA_ID, KIN_SENTADO_PIES_ID,
	KIN_SENTADO_RODILLAS_ID, KIN_SENTADO_RITMO_ID,
	KIN_SENTADO_FRENTE_ID, KIN_SENTADO_DOBLA_ID,
	KIN_SENTADO_MOVER_PIES_ID, KIN_SENTADO_SALUDAR_ID,
	KIN_SENTADO_ATRAS_ID,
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

export const POSICIONES_KIN: Record<string, Figura> = {
	[KIN_REPOSO_ID]: sentado,
	[KIN_DE_PIE_ID]: parado,
	[KIN_FESTEJO_ID]: {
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
	[KIN_PIE_ANTEOJOS_ID]: gestoDe(parado, {
		...parado.a, m: [[53, 16], [52, 51]],
	}),
	[KIN_PIE_MIRAR_ID]: {
		...gestoDe(parado, { ...parado.a, n: 110 }), cara: 'arriba',
	},
	[KIN_PIE_ESTIRAR_ID]: gestoDe(parado, {
		...parado.a, m: [[64, 9], [62, 9]],
	}),
	[KIN_PIE_RESPIRAR_ID]: gestoDe(parado, { ...parado.a, t: 94 }),
	[KIN_PIE_PESO_ID]: gestoDe(parado, { ...parado.a, c: [53, 54] }),
	[KIN_PIE_SALUDAR_ID]: gestoDe(parado, {
		...parado.a, m: [[68, 13], [52, 51]],
	}, 2),
	[KIN_PIE_MUSCULOS_ID]: {
		...gestoDe(parado, {
			...parado.a, m: [[64, 16], [36, 16]],
		}, 2),
		cm: [1, -1],
	},
	[KIN_SENTADO_ANTEOJOS_ID]: gestoDe(sentado, {
		...sentado.a, m: [[46, 54], [34, 91.5]],
	}),
	[KIN_SENTADO_MIRAR_ID]: {
		...gestoDe(sentado, { ...sentado.a, n: 110 }), cara: 'arriba',
	},
	[KIN_SENTADO_ESTIRAR_ID]: gestoDe(sentado, {
		...sentado.a, t: 90, n: 90, m: [[66, 47], [64, 47]],
	}),
	[KIN_SENTADO_RESPIRAR_ID]: gestoDe(sentado, { ...sentado.a, t: 106 }),
	[KIN_PIE_VINCHA_ID]: gestoDe(parado, {
		...parado.a, m: [[44, 9], [52, 51]],
	}),
	[KIN_PIE_RODILLA_ID]: gestoDe(parado, {
		...parado.a, p: [[60, 71], pie], m: [[64, 55], [62, 55]],
	}),
	[KIN_PIE_PUNTAS_ID]: gestoDe(parado, {
		...parado.a, c: [50.5, 50], p: [[50, 83], [50, 83]], dp: -42,
		m: [[55, 47], [55, 47]],
	}),
	[KIN_PIE_SENTADILLA_ID]: gestoDe(parado, {
		...parado.a, c: [43, 63], t: 66, n: 78, m: [[77, 40], [75, 40]],
	}),
	[KIN_PIE_RITMO_ID]: gestoDe(parado, {
		...parado.a, c: [50, 54.6], n: 68,
	}, 2),
	[KIN_PIE_CINTURA_ID]: {
		...gestoDe(parado, { ...parado.a, m: [[50, 50], [50, 50]] }), cm: 1,
	},
	[KIN_PIE_GOLPE_ID]: gestoDe(parado, {
		...parado.a, t: 84, m: [[76, 27], [54, 38]],
	}, 2),
	[KIN_PIE_SALTITOS_ID]: gestoDe(parado, {
		...parado.a, c: [50, 50], p: [[48, 83], [48, 83]], dp: -35,
		m: [[63, 33], [37, 36]],
	}, 2),
	[KIN_PIE_OREJA_ID]: gestoDe(parado, {
		...parado.a, n: 80, m: [[48, 14], [52, 51]],
	}),
	[KIN_PIE_MARCHA_ID]: gestoDe(parado, {
		...parado.a, p: [[57, 73], pie], m: [[40, 47], [65, 40]],
	}, 2),
	[KIN_SENTADO_VINCHA_ID]: gestoDe(sentado, {
		...sentado.a, m: [[37, 46], [34, 91.5]],
	}),
	[KIN_SENTADO_PIES_ID]: gestoDe(sentado, {
		...sentado.a, t: 42, n: 50, m: [[91, 82], [91, 82]],
	}),
	[KIN_SENTADO_RODILLAS_ID]: gestoDe(sentado, {
		...sentado.a, t: 98, n: 88, p: [[70, 90], [70, 90]],
		m: [[70, 76], [70, 76]],
	}),
	[KIN_SENTADO_RITMO_ID]: gestoDe(sentado, {
		...sentado.a, n: 66,
	}, 2),
	[KIN_SENTADO_FRENTE_ID]: gestoDe(sentado, {
		...sentado.a, m: [[51, 45], [34, 91.5]],
	}),
	[KIN_SENTADO_DOBLA_ID]: gestoDe(sentado, {
		...sentado.a, p: [[70, 90], [86, 90]],
	}),
	[KIN_SENTADO_MOVER_PIES_ID]: gestoDe(sentado, {
		...sentado.a, dp: 62,
	}, 2),
	[KIN_SENTADO_SALUDAR_ID]: gestoDe(sentado, {
		...sentado.a, m: [[62, 50], [34, 91.5]],
	}, 2),
	[KIN_SENTADO_ATRAS_ID]: gestoDe(sentado, {
		...sentado.a, t: 128, n: 116, m: [[26, 91.5], [26, 91.5]],
	}),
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
