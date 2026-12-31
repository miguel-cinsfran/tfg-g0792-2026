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
	// Un brazo que viene hacia quien mira se ve más corto. 1 es entero.
	brazo?: number | Punto;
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
	// Un cuerpo recto que gira sobre un apoyo describe un arco, no una recta.
	pivote?: Punto;
	// La mano libre gira en el hombro: por delante, o cada una por su lado.
	arco?: 'delante' | 'abierto';
	// Una repetición son los dos lados.
	alterna?: true;
	// Hasta dónde baja entre las dos vueltas de un gesto; sin él, hasta el inicio.
	vuelve?: number;
	medio?: Postura;
	// Un miembro que viene hacia quien mira se acorta en su proyección.
	escorzo?: { antebrazo?: number; pierna?: number };
	e: Entorno[];
	a: Postura;
	b: Postura;
	cm: number | [number, number];
	cp?: number;
};

export const LARGO = {
	tronco: 26,
	brazo: 14,
	antebrazo: 14,
	muslo: 17,
	pierna: 17,
	cabeza: 13.8,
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
const mano = (x: number, y = 87): Punto[] => [[x, y], [x, y]];

export const dePie = (x: number, m: Punto = [3, 27.8]): Postura => ({
	c: [x, 53.4],
	t: 90,
	m: [[x + m[0], 27.4 + m[1]], [x + m[0], 27.4 + m[1]]],
	p: [[x, 87], [x, 87]],
});

const cuclillas = (x: number): Postura => ({
	c: [x - 8, 71],
	t: 62,
	n: 74,
	m: mano(x + 32, 49.5),
	p: [[x, 87], [x, 87]],
});

const SUPINO: Punto = [27, 85];

const PIES: Punto = [13, 82];
const RODILLAS: Punto = [31, 86];

export const FIGURAS: Record<string, Figura> = {
	'ej-001-push-h-flexion-pared': {
		cara: 'adelante',
		pivote: [27, 87],
		e: [suelo, { tipo: 'linea', d: [[79, 8], [79, 91]] }],
		a: cuerpoRecto([27, 87], 71, [74.4, 34]),
		b: cuerpoRecto([27, 87], 58, [74.4, 34], { n: 66 }),
		cm: 1,
	},
	'ej-002-push-h-flexion-inclinada': {
		cara: 'adelante',
		pivote: [14, 87],
		e: [suelo, caja(61, 65, 32)],
		a: cuerpoRecto([14, 87], 54, [65, 62]),
		b: cuerpoRecto([14, 87], 35, [65, 62], { n: 42 }),
		cm: 1,
	},
	'ej-003-push-h-flexion-rodillas': {
		icono: 'a',
		cara: 'abajo',
		pivote: RODILLAS,
		e: [suelo],
		a: deRodillas(RODILLAS, 39, [64, 87]),
		b: deRodillas(RODILLAS, 5, [64, 87], { n: 24 }),
		cm: 1,
	},
	'ej-004-push-h-flexion-estandar': {
		icono: 'a',
		cara: 'abajo',
		pivote: PIES,
		e: [suelo],
		a: cuerpoRecto(PIES, 22.5, [67, 87], { dp: -80 }),
		b: cuerpoRecto(PIES, 0, [67, 87], { n: 22, dp: -80 }),
		cm: 1,
	},
	'ej-010-push-v-pike-inclinado': {
		icono: 'a',
		cara: 'abajo',
		pivote: [36, 82],
		e: [suelo, caja(68, 83, 27)],
		a: { c: [37.2, 48], t: -36.5, n: -28, m: mano(81.2, 79.7), p: [[36, 82], [36, 82]], dp: -70 },
		b: { c: [53.5, 52.9], t: -33, n: -20, m: mano(81.2, 79.7), p: [[36, 82], [36, 82]], dp: -70, brazo: 0.66 },
		cm: 1,
	},
	'ej-011-push-v-pike-estandar': {
		icono: 'a',
		cara: 'abajo',
		pivote: [36, 82],
		e: [suelo],
		a: { c: [38.4, 48.1], t: -47.5, n: -38, m: mano(76), p: [[36, 82], [36, 82]], dp: -70 },
		b: { c: [54, 53.1], t: -44, n: -28, m: mano(76), p: [[36, 82], [36, 82]], dp: -70, brazo: 0.78 },
		cm: 1,
	},
	'ej-012-push-v-pike-pies-elevados': {
		icono: 'a',
		cara: 'abajo',
		pivote: [34, 60],
		e: [suelo, caja(9, 67, 30)],
		a: { c: [55, 33.3], t: -87, m: mano(60), p: [[34, 60], [34, 60]], dp: -70 },
		b: { c: [61.5, 40], t: -89, n: -80, m: mano(60), p: [[34, 60], [34, 60]], dp: -70 },
		cm: 1,
	},
	'ej-021-pull-h-remo-rodillas': {
		cara: 'arriba',
		pivote: [76, 70],
		e: [suelo, correa(62)],
		a: { c: recta([76, 70], 172, 17), t: 172, m: mano(45.3, 38.6), p: [[76, 87], [76, 87]] },
		b: { c: recta([76, 70], 140, 17), t: 140, m: mano(52.1, 40.9), p: [[76, 87], [76, 87]] },
		cm: 1,
	},
	'ej-020-pull-h-remo-suspension': {
		cara: 'arriba',
		pivote: [84, 87],
		e: [suelo, correa(62)],
		a: cuerpoRecto([84, 87], 155, [43.2, 37.1], { dp: 70 }),
		b: cuerpoRecto([84, 87], 132, [53.1, 42.2], { dp: 70 }),
		cm: 1,
	},
	'ej-022-pull-h-remo-pies-elevados': {
		cara: 'arriba',
		pivote: [84, 56],
		e: [suelo, caja(76, 60, 20), correa(30)],
		a: cuerpoRecto([84, 56], 189, [27.1, 37.4], { dp: 80 }),
		b: cuerpoRecto([84, 56], 170, [31, 39.7], { dp: 80 }),
		cm: 1,
	},
	'ej-030-pull-v-dead-hang': {
		vista: [0, -5, 100],
		frente: true,
		e: [{ tipo: 'barra', y: -1 }],
		a: { c: [50, 56.2], t: 90, m: [[61.5, -1], [38.5, -1]], p: [[54, 90.1], [46, 90.1]], h: 3.5 },
		b: { c: [50, 51.8], t: 90, m: [[61.5, -1], [38.5, -1]], p: [[54, 85.7], [46, 85.7]], h: -0.9 },
		cm: 1,
		quieta: true,
	},
	'ej-031-pull-v-retraccion-escapular': {
		vista: [0, -5, 100],
		frente: true,
		e: [{ tipo: 'barra', y: -1 }, { tipo: 'flecha', d: [[84, 50], [84, 30]] }],
		a: { c: [50, 56.2], t: 90, m: [[61.5, -1], [38.5, -1]], p: [[54, 90.1], [46, 90.1]], h: 3.5 },
		b: { c: [50, 51.8], t: 90, m: [[61.5, -1], [38.5, -1]], p: [[54, 85.7], [46, 85.7]], h: -0.9 },
		cm: 1,
	},
	'ej-032-pull-v-dominada-negativa': {
		vista: [-9, -6, 118],
		frente: true,
		e: [{ tipo: 'barra', y: 10 }, { tipo: 'flecha', d: [[86, 34], [86, 56]] }, { tipo: 'caja', x: 33, y: 101.5, w: 34, h: 8.5 }, { tipo: 'linea', d: [[-5, 110], [105, 110]] }],
		a: { c: [50, 37], t: 90, m: [[61.5, 10], [38.5, 10]], p: [[54, 71], [46, 71]] },
		b: { c: [50, 63.7], t: 90, m: [[61.5, 10], [38.5, 10]], p: [[54, 97.6], [46, 97.6]] },
		cm: 1,
	},
	'ej-041-squat-sentadilla-silla': {
		cara: 'adelante',
		e: [suelo, { tipo: 'silla', x: 16, y: 78, w: 25 }],
		a: dePie(50, [27.8, 3.4]),
		b: { c: [37.5, 71.4], t: 64, n: 76, m: mano(77, 50), p: [[50, 87], [50, 87]] },
		cm: -1,
	},
	'ej-040-squat-sentadilla': {
		cara: 'adelante',
		e: [suelo],
		a: dePie(48, [27.8, 3.4]),
		b: cuclillas(48),
		cm: -1,
	},
	'ej-042-squat-sentadilla-pausa': {
		cara: 'adelante',
		e: [suelo, { tipo: 'pausa', x: 82, y: 10 }],
		a: dePie(48, [27.8, 3.4]),
		b: cuclillas(48),
		cm: -1,
	},
	'ej-043-squat-sentadilla-salto': {
		vista: [-4, -20, 114],
		cara: 'adelante',
		arco: 'delante',
		e: [suelo, { tipo: 'flecha', d: [[80, 60], [80, 36]] }],
		a: { ...cuclillas(48), m: mano(32, 66) },
		medio: { c: [47.5, 54], t: 84, m: mano(76, 34), p: [[48, 87], [48, 87]] },
		b: { c: [48, 40], t: 90, m: mano(53, -13), p: [[48, 73.8], [48, 73.8]], dp: -65 },
		cm: 1,
	},
	'ej-051-hinge-puente-gluteos': {
		cara: 'arriba',
		pivote: SUPINO,
		e: [suelo],
		a: { c: [53, 85], t: 180, n: 160, m: mano(55.1), p: [[68.5, 87], [68.5, 87]] },
		b: { c: recta(SUPINO, 20.4, 26), t: 200.4, n: 160, m: mano(55.1), p: [[68.5, 87], [68.5, 87]] },
		cm: 1,
	},
	'ej-050-hinge-puente-una-pierna': {
		cara: 'arriba',
		pivote: SUPINO,
		e: [suelo],
		a: { c: [53, 85], t: 180, n: 160, m: mano(55.1), p: [[68.5, 87], [72, 64]] },
		b: { c: recta(SUPINO, 20.4, 26), t: 200.4, n: 160, m: mano(55.1), p: [[68.5, 87], [72, 54]] },
		cm: 1,
	},
	'ej-052-hinge-peso-muerto-una-pierna': {
		cara: 'abajo',
		e: [suelo],
		a: { c: [48, 54], t: 88, m: mano(51, 55), p: [[43, 84], [48, 87]] },
		medio: { c: [46, 54.3], t: 48, n: 51, m: mano(63.4, 62.6), p: [[24.5, 78], [48, 87]], dp: [-60, 0] },
		b: { c: [44, 55], t: 8, n: 14, m: mano(69.7, 80), p: [[10.5, 58], [48, 87]], dp: [-90, 0] },
		cm: -1,
	},
	'ej-061-uni-subida-escalon': {
		icono: 'a',
		vista: [0, -8, 100],
		cara: 'adelante',
		e: [suelo, caja(54, 77, 40)],
		a: { c: [46, 58], t: 78, m: mano(55, 59.5), p: [[64, 73], [36, 87]] },
		medio: { c: [58, 48], t: 80, m: mano(65, 49.5), p: [[64.5, 73], [44, 70]], dp: [0, -45] },
		b: { c: [65, 39.2], t: 88, m: mano(68, 40.5), p: [[65, 73], [65, 73]], dp: 0 },
		cm: -1,
	},
	'ej-060-uni-zancada-estatica': {
		cara: 'adelante',
		e: [suelo],
		a: { c: [47.4, 59], t: 90, m: mano(49.4, 60.5), p: [[66, 87], [26, 84]], dp: [0, -50] },
		b: { c: [48, 70], t: 90, m: mano(50, 71.5), p: [[66, 87], [26, 84]], dp: [0, -50] },
		cm: -1,
	},
	'ej-062-uni-zancada-inversa': {
		cara: 'adelante',
		e: [suelo, { tipo: 'flecha', d: [[34, 58], [14, 58]] }],
		a: { c: [66, 53.4], t: 90, m: mano(68, 55), p: [[66, 87], [66, 87]] },
		medio: { c: [58.5, 57], t: 88, m: mano(61, 58.5), p: [[66, 87], [43, 81]], dp: [0, -55] },
		b: { c: [48, 70], t: 90, m: mano(50, 71.5), p: [[66, 87], [26, 84]], dp: [0, -50] },
		cm: -1,
	},
	'ej-063-uni-sentadilla-bulgara': {
		cara: 'adelante',
		e: [suelo, caja(4, 70, 22)],
		a: { c: [51, 55], t: 88, m: mano(54, 56.5), p: [[62, 87], [22, 66.5]], dp: [0, 190] },
		b: { c: [46, 69], t: 82, n: 86, m: mano(53, 70.5), p: [[62, 87], [22, 66.5]], dp: [0, 190] },
		cm: -1,
	},
	'ej-071-core-plancha-rodillas': {
		cara: 'abajo',
		e: [suelo],
		a: { c: [47.9, 84.5], t: 24.8, m: mano(85.7, 87.4), p: [[14.1, 87], [14.1, 87]], dp: 180, n: 24 },
		b: deRodillas(RODILLAS, 17, [86.1, 87.4], { n: 20 }),
		cm: 1,
		quieta: true,
	},
	'ej-070-core-plancha': {
		cara: 'abajo',
		e: [suelo],
		a: { c: [46.9, 84], t: 23.6, n: 20, m: mano(85.1, 87.4), p: [PIES, PIES], dp: -80 },
		b: cuerpoRecto(PIES, 8.2, [86.4, 87.4], { n: 15, dp: -80 }),
		cm: 1,
		quieta: true,
	},
	'ej-072-core-hollow-hold': {
		cara: 'arriba',
		e: [suelo],
		a: { c: [56, 85], t: 180, n: 152, m: mano(1.9, 86), p: [[90, 86], [90, 86]], dp: 80 },
		b: { c: [56, 85], t: 160, n: 150, m: mano(4, 70), p: [[88.2, 74.2], [88.2, 74.2]], dp: 45 },
		cm: 1,
		quieta: true,
	},
	'ej-073-core-extension-cruzada': {
		cara: 'abajo',
		arco: 'delante',
		alterna: true,
		e: [suelo],
		a: { c: [40, 69], t: 20, n: -8, m: mano(65, 87.8), p: [[23, 87], [23, 87]], dp: 180 },
		medio: { c: [40, 69], t: 20, n: -14, m: [[85, 77], [65, 87.8]], p: [[23, 87], [14, 85]], dp: 180 },
		b: { c: [40, 69], t: 20, n: -22, m: [[91, 50.4], [65, 87.8]], p: [[23, 87], [8.2, 80.4]], dp: 180 },
		cm: 1,
	},
	'ej-074-core-plancha-lateral-rodillas': {
		lateral: true,
		cara: 'abajo',
		escorzo: { antebrazo: 0.35, pierna: 0.5 },
		e: [suelo],
		a: { c: [47.9, 84.5], t: 24.8, m: mano(76, 87.4), p: [[25.5, 79.5], [25.5, 79.5]], dp: 150 },
		b: { c: recta(RODILLAS, 17, 17), t: 17, m: mano(76.5, 87.4), p: [[25.5, 79.5], [25.5, 79.5]], dp: 150 },
		cm: 1,
		quieta: true,
	},
	'ej-075-core-plancha-lateral': {
		lateral: true,
		cara: 'abajo',
		escorzo: { antebrazo: 0.35 },
		e: [suelo],
		a: { c: [46.9, 84], t: 23.6, m: mano(76, 87.4), p: [[13, 85], [13, 85]], dp: 60 },
		b: cuerpoRecto([13, 85], 11.2, [76.5, 87.4], { dp: 60 }),
		cm: 1,
		quieta: true,
	},
};
