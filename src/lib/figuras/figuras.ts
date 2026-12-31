// Geometría de las figuras de los ejercicios, pasada del modelo dibujado a
// mano. Cada entrada da dos posturas y el entorno donde se apoya la persona.

import { recta } from './esqueleto';

export type Punto = [number, number];

export type Entorno =
	| { tipo: 'linea'; d: Punto[] }
	| { tipo: 'caja'; x: number; y: number; w: number; h: number }
	| { tipo: 'silla'; x: number; y: number; w: number }
	| { tipo: 'barra'; y: number }
	| { tipo: 'tubo'; x: number; y: number }
	| { tipo: 'correa'; x: number; y: number }
	| { tipo: 'pausa'; x: number; y: number }
	| { tipo: 'flecha'; d: Punto[] };

export type Postura = {
	c: Punto;
	t: number;
	n?: number;
	m: Punto[];
	p: Punto[];
	dp?: number | Punto;
	h?: number;
};

export type Figura = {
	icono?: 'a';
	arriba?: number;
	quieta?: boolean;
	gesto?: 1 | 2;
	vista?: [number, number, number];
	frente?: boolean;
	lateral?: boolean;
	cara?: 'adelante' | 'abajo' | 'arriba';
	animo?: 'contento';
	ladosIguales?: true;
	e: Entorno[];
	a: Postura;
	b: Postura;
	cm: number | [number, number];
	cp?: number;
};

export const LARGO = {
	tronco: 26,
	brazo: 12,
	antebrazo: 12,
	muslo: 17,
	pierna: 17,
	cabeza: 15.8,
	pie: 6,
} as const;

const cuerpoRecto = (
	pie: Punto, angulo: number, mano: Punto, extra: Partial<Postura> = {},
): Postura => ({
	c: recta(pie, angulo, 34),
	t: angulo,
	m: [mano, mano],
	p: [pie, pie],
	...extra,
});

const deRodillas = (
	rodilla: Punto, angulo: number, mano: Punto, extra: Partial<Postura> = {},
): Postura => ({
	c: recta(rodilla, angulo, 17),
	t: angulo,
	m: [mano, mano],
	p: [[rodilla[0] - 16.9, rodilla[1] + 1], [rodilla[0] - 16.9, rodilla[1] + 1]],
	dp: 180,
	...extra,
});

const suelo: Entorno = { tipo: 'linea', d: [[4, 91], [96, 91]] };
const caja = (x: number, y: number, w: number): Entorno => ({
	tipo: 'caja', x, y, w, h: 91 - y,
});
const correa = (x: number, y = 3): Entorno => ({ tipo: 'correa', x, y });

export const dePie = (x: number, mano: Punto = [2, 23]): Postura => ({
	c: [x, 54],
	t: 90,
	m: [[x + mano[0], 28 + mano[1]], [x + mano[0], 28 + mano[1]]],
	p: [[x, 87], [x, 87]],
});

const cuclillas = (x: number): Postura => ({
	c: [x - 8, 71],
	t: 62,
	m: [[x + 27, 50], [x + 27, 50]],
	p: [[x, 87], [x, 87]],
});

export const FIGURAS: Record<string, Figura> = {
	'ej-001-push-h-flexion-pared': {
		cara: 'adelante',
		e: [suelo, { tipo: 'linea', d: [[76, 8], [76, 91]] }],
		a: cuerpoRecto([29, 87], 72, [72, 34]),
		b: cuerpoRecto([29, 87], 62, [72, 34]),
		cm: 1,
	},
	'ej-002-push-h-flexion-inclinada': {
		cara: 'adelante',
		e: [suelo, caja(66, 59, 27)],
		a: cuerpoRecto([14, 87], 52, [69, 56]),
		b: cuerpoRecto([14, 87], 41, [69, 56]),
		cm: 1,
	},
	'ej-003-push-h-flexion-rodillas': {
		icono: 'a',
		cara: 'abajo',
		e: [suelo],
		a: deRodillas([31, 86], 31, [68, 87]),
		b: deRodillas([31, 86], 0, [68, 87]),
		cm: 1,
	},
	'ej-004-push-h-flexion-estandar': {
		icono: 'a',
		cara: 'abajo',
		e: [suelo],
		a: cuerpoRecto([13, 85], 21, [70, 87]),
		b: cuerpoRecto([13, 85], 0, [70, 87]),
		cm: 1,
	},
	'ej-010-push-v-pike-inclinado': {
		icono: 'a',
		cara: 'abajo',
		e: [suelo, caja(70, 79, 25)],
		a: { c: [36, 54], t: -26, m: [[80, 76], [80, 76]], p: [[26, 87], [26, 87]] },
		b: { c: [42, 57], t: -24, m: [[80, 76], [80, 76]], p: [[26, 87], [26, 87]] },
		cm: 1,
	},
	'ej-011-push-v-pike-estandar': {
		icono: 'a',
		cara: 'abajo',
		e: [suelo],
		a: { c: [39, 53.5], t: -43, m: [[76, 87], [76, 87]], p: [[33, 87], [33, 87]] },
		b: { c: [46, 56], t: -50, m: [[76, 87], [76, 87]], p: [[33, 87], [33, 87]] },
		cm: 1,
	},
	'ej-012-push-v-pike-pies-elevados': {
		icono: 'a',
		cara: 'abajo',
		e: [suelo, caja(10, 65, 26)],
		a: { c: [58, 40], t: -83, m: [[63, 87], [63, 87]], p: [[32, 62], [32, 62]] },
		b: { c: [60, 46], t: -78, m: [[63, 87], [63, 87]], p: [[32, 62], [32, 62]] },
		cm: 1,
	},
	'ej-021-pull-h-remo-rodillas': {
		cara: 'arriba',
		e: [suelo, correa(60)],
		a: { c: [50, 70], t: 125, m: [[46.8, 27.7], [46.8, 27.7]], p: [[70, 87], [70, 87]] },
		b: { c: [54, 64], t: 135, m: [[53, 31], [53, 31]], p: [[79, 87], [79, 87]] },
		cm: 1,
	},
	'ej-020-pull-h-remo-suspension': {
		cara: 'arriba',
		e: [suelo, correa(62)],
		a: cuerpoRecto([84, 87], 140, [49.5, 27.3], { dp: 70 }),
		b: cuerpoRecto([84, 87], 128, [56, 30], { dp: 70 }),
		cm: 1,
	},
	'ej-022-pull-h-remo-pies-elevados': {
		cara: 'arriba',
		e: [suelo, caja(77, 60, 19), correa(29)],
		a: { c: [51, 60], t: 184, m: [[28, 38], [28, 38]], p: [[84, 56], [84, 56]], dp: 80 },
		b: { c: [51, 53], t: 172, m: [[28, 38], [28, 38]], p: [[85, 56], [85, 56]], dp: 80 },
		cm: 1,
	},
	'ej-030-pull-v-dead-hang': {
		arriba: 0,
		frente: true,
		e: [{ tipo: 'barra', y: 3 }],
		a: { c: [50, 57], t: 90, m: [[59.5, 3], [40.5, 3]], p: [[54, 91], [46, 91]], h: 4 },
		b: { c: [50, 53], t: 90, m: [[59.5, 3], [40.5, 3]], p: [[54, 87], [46, 87]], h: 0 },
		cm: 1,
		quieta: true,
	},
	'ej-031-pull-v-retraccion-escapular': {
		arriba: 0,
		frente: true,
		e: [{ tipo: 'barra', y: 3 }, { tipo: 'flecha', d: [[84, 54], [84, 34]] }],
		a: { c: [50, 57], t: 90, m: [[59.5, 3], [40.5, 3]], p: [[54, 91], [46, 91]], h: 4 },
		b: { c: [50, 53], t: 90, m: [[59.5, 3], [40.5, 3]], p: [[54, 87], [46, 87]], h: 0 },
		cm: 1,
	},
	'ej-032-pull-v-dominada-negativa': {
		vista: [-4, -6, 108],
		frente: true,
		e: [{ tipo: 'barra', y: 10 }, { tipo: 'flecha', d: [[86, 34], [86, 56]] }],
		a: { c: [50, 47], t: 90, m: [[59.5, 10], [40.5, 10]], p: [[54, 81], [46, 81]] },
		b: { c: [50, 62], t: 90, m: [[59.5, 10], [40.5, 10]], p: [[54, 96], [46, 96]] },
		cm: 1,
	},
	'ej-041-squat-sentadilla-silla': {
		cara: 'adelante',
		e: [suelo, { tipo: 'silla', x: 14, y: 78, w: 24 }],
		a: dePie(50, [22, 5]),
		b: { c: [37, 71], t: 64, m: [[72, 50], [72, 50]], p: [[50, 87], [50, 87]] },
		cm: -1,
	},
	'ej-040-squat-sentadilla': {
		cara: 'adelante',
		e: [suelo],
		a: dePie(48, [22, 5]),
		b: cuclillas(48),
		cm: -1,
	},
	'ej-042-squat-sentadilla-pausa': {
		cara: 'adelante',
		e: [suelo, { tipo: 'pausa', x: 80, y: 14 }],
		a: dePie(48, [22, 5]),
		b: cuclillas(48),
		cm: -1,
	},
	'ej-043-squat-sentadilla-salto': {
		vista: [-4, -12, 106],
		cara: 'adelante',
		e: [suelo, { tipo: 'flecha', d: [[74, 66], [74, 44]] }],
		a: { ...cuclillas(48), m: [[38, 66], [38, 66]] },
		b: { c: [48, 48], t: 90, m: [[55, -1], [55, -1]], p: [[48, 82], [48, 82]], dp: -60 },
		cm: -1,
	},
	'ej-051-hinge-puente-gluteos': {
		cara: 'arriba',
		e: [suelo],
		a: { c: [51, 85], t: 180, n: 178, m: [[48.8, 87], [48.8, 87]], p: [[72, 87], [72, 87]] },
		b: { c: [50.5, 74], t: 201, n: 182, m: [[50, 87], [50, 87]], p: [[72, 87], [72, 87]] },
		cm: 1,
	},
	'ej-050-hinge-puente-una-pierna': {
		cara: 'arriba',
		e: [suelo],
		a: { c: [51, 85], t: 180, n: 178, m: [[48.8, 87], [48.8, 87]], p: [[72, 66], [72, 87]] },
		b: { c: [50.5, 74], t: 180, n: 182, m: [[50, 87], [50, 87]], p: [[73, 52], [78.5, 87]] },
		cm: 1,
	},
	'ej-052-hinge-peso-muerto-una-pierna': {
		cara: 'abajo',
		e: [suelo],
		a: { c: [48, 54], t: 88, m: [[51, 51], [51, 51]], p: [[43, 84], [48, 87]] },
		b: { c: [44, 55], t: 10, m: [[69, 73], [69, 73]], p: [[10.5, 58], [48, 87]], dp: [-90, 0] },
		cm: -1,
	},
	'ej-061-uni-subida-escalon': {
		icono: 'a',
		vista: [0, -8, 100],
		cara: 'adelante',
		e: [suelo, caja(54, 77, 40)],
		a: { c: [46, 58], t: 78, m: [[54, 55], [54, 55]], p: [[64, 73], [36, 87]] },
		b: { c: [65, 40], t: 88, m: [[68, 37], [68, 37]], p: [[65, 74], [65, 74]], dp: 0 },
		cm: -1,
	},
	'ej-060-uni-zancada-estatica': {
		cara: 'adelante',
		e: [suelo],
		a: { c: [49, 59], t: 90, m: [[51, 56], [51, 56]], p: [[68, 87], [30, 84]], dp: [0, -50] },
		b: { c: [48, 70], t: 90, m: [[50, 67], [50, 67]], p: [[66, 87], [26, 84]], dp: [0, -50] },
		cm: -1,
	},
	'ej-062-uni-zancada-inversa': {
		cara: 'adelante',
		e: [suelo, { tipo: 'flecha', d: [[34, 58], [14, 58]] }],
		a: { c: [66, 54], t: 90, m: [[68, 51], [68, 51]], p: [[66, 87], [66, 87]] },
		b: { c: [48, 70], t: 90, m: [[50, 67], [50, 67]], p: [[66, 87], [26, 84]], dp: [0, -50] },
		cm: -1,
	},
	'ej-063-uni-sentadilla-bulgara': {
		cara: 'adelante',
		e: [suelo, caja(6, 70, 24)],
		a: { c: [51, 56], t: 88, m: [[54, 53], [54, 53]], p: [[62, 87], [25, 67]], dp: [0, 190] },
		b: { c: [46, 69], t: 82, m: [[52, 66], [52, 66]], p: [[62, 87], [25, 67]], dp: [0, 190] },
		cm: -1,
	},
	'ej-071-core-plancha-rodillas': {
		cara: 'abajo',
		e: [suelo],
		a: deRodillas([31, 86], 5, [95.5, 85]),
		b: deRodillas([31, 86], 15, [83, 87]),
		cm: 1,
		quieta: true,
	},
	'ej-070-core-plancha': {
		cara: 'abajo',
		e: [suelo],
		a: cuerpoRecto([13, 86], 4, [95.5, 85]),
		b: cuerpoRecto([13, 86], 11, [84, 87]),
		cm: 1,
		quieta: true,
	},
	'ej-072-core-hollow-hold': {
		cara: 'arriba',
		e: [suelo],
		a: { c: [56, 85], t: 180, m: [[7, 85], [7, 85]], p: [[89, 85], [89, 85]], dp: 75 },
		b: { c: [55, 85], t: 166, m: [[8, 69], [8, 69]], p: [[87, 74], [87, 74]], dp: 50 },
		cm: 1,
		quieta: true,
	},
	'ej-073-core-extension-cruzada': {
		cara: 'abajo',
		e: [suelo],
		a: { c: [40, 69], t: 8, n: -4, m: [[67, 87], [66, 87]], p: [[23, 87], [23, 87]], dp: 180 },
		b: { c: [40, 69], t: 8, n: -6, m: [[66, 87], [90, 66]], p: [[6.5, 74.5], [23, 87]], dp: 180 },
		cm: 1,
	},
	'ej-074-core-plancha-lateral-rodillas': {
		lateral: true,
		cara: 'abajo',
		e: [suelo],
		a: deRodillas([31, 86], 5, [95.5, 85]),
		b: deRodillas([31, 86], 20, [82, 87]),
		cm: 1,
		quieta: true,
	},
	'ej-075-core-plancha-lateral': {
		lateral: true,
		cara: 'abajo',
		e: [suelo],
		a: cuerpoRecto([13, 86], 4, [95.5, 85]),
		b: cuerpoRecto([13, 86], 11, [84, 87]),
		cm: 1,
		quieta: true,
	},
};
