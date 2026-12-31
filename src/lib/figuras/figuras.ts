// Geometría de las figuras de los ejercicios, pasada del modelo dibujado a
// mano. Cada entrada da dos posturas y el entorno donde se apoya la persona.

import { recta } from './esqueleto';

export type Punto = [number, number];

export type Entorno =
	| { tipo: 'linea'; d: Punto[] }
	| { tipo: 'caja'; x: number; y: number; w: number; h: number }
	| { tipo: 'pared'; x: number }
	| { tipo: 'silla'; x: number; y: number; w: number }
	| { tipo: 'barra'; y: number }
	| { tipo: 'tubo'; x: number; y: number }
	| { tipo: 'correa'; x: number; y: number }
	| { tipo: 'pausa'; x: number; y: number }
	| { tipo: 'flecha'; d: Punto[] }
	| { tipo: 'hoja' }
	| { tipo: 'baston' }
	| { tipo: 'cuerda' };

export type Postura = {
	cadera: Punto;
	tronco: number;
	cuello?: number;
	manos: Punto[];
	pies: Punto[];
	puntas?: number | Punto;
	hombros?: number;
	// Un brazo que viene hacia quien mira se ve más corto. 1 es entero.
	brazo?: number | Punto;
	// Factor por brazo para girar el codo sin el salto de cambiar codos.
	codo?: Punto;
	// Grados de vuelta alrededor del eje vertical; dibuja el ancho en espejo pasados 90 grados.
	giro?: number;
	// Bajada del punto medio de la cuerda respecto de las manos; en negativo la levanta.
	cuerda?: number;
	// Grados del bastón por debajo de la horizontal.
	baston?: number;
};

export type Figura = {
	icono?: 'inicio';
	arriba?: number;
	quieta?: boolean;
	gesto?: 1 | 2;
	vista?: [number, number, number];
	frente?: boolean;
	// En las figuras de frente, dobla codos y rodillas hacia afuera.
	afuera?: true;
	lateral?: boolean;
	cara?: 'adelante' | 'abajo' | 'arriba';
	animo?: 'contento' | 'triste';
	// Un cuerpo recto que gira sobre un apoyo describe un arco, no una recta.
	pivote?: Punto;
	// La mano libre gira en el hombro: por delante, o cada una por su lado.
	arco?: 'delante' | 'abierto';
	// Una repetición son los dos lados.
	alterna?: true;
	// Hasta dónde baja entre las dos vueltas de un gesto; sin él, hasta el inicio.
	vuelve?: number;
	// Duración de una vuelta de un gesto; 1400 ms si no se indica.
	msVuelta?: number;
	// Recorre la figura una sola vez y se queda al llegar.
	ida?: true;
	// Dedo índice visible: sobre la hoja, recogiéndose o a lo largo del bastón.
	indice?: 'lee' | 'recoge' | 'agarra';
	medio?: Postura;
	// Un miembro que viene hacia quien mira se acorta en su proyección.
	escorzo?: { antebrazo?: number; pierna?: number };
	entorno: Entorno[];
	inicio: Postura;
	llegada: Postura;
	codos: number | [number, number];
	rodillas?: number;
};

const cuerpoRecto = (
	pie: Punto, angulo: number, mano: Punto, extra: Partial<Postura> = {},
): Postura => ({
	cadera: recta(pie, angulo, 34),
	tronco: angulo,
	manos: [mano, mano],
	pies: [pie, pie],
	...extra,
});

const deRodillas = (
	rodilla: Punto, angulo: number, mano: Punto, extra: Partial<Postura> = {},
): Postura => ({
	cadera: recta(rodilla, angulo, 17),
	tronco: angulo,
	manos: [mano, mano],
	pies: [[rodilla[0] - 16.9, rodilla[1] + 1], [rodilla[0] - 16.9, rodilla[1] + 1]],
	puntas: 180,
	...extra,
});

const suelo: Entorno = { tipo: 'linea', d: [[4, 91], [96, 91]] };
const caja = (x: number, y: number, w: number): Entorno => ({
	tipo: 'caja', x, y, w, h: 91 - y,
});
const correa = (x: number, y = 3): Entorno => ({ tipo: 'correa', x, y });
const mano = (x: number, y = 87): Punto[] => [[x, y], [x, y]];

export const dePie = (x: number, m: Punto = [3, 27.8]): Postura => ({
	cadera: [x, 53.4],
	tronco: 90,
	manos: [[x + m[0], 27.4 + m[1]], [x + m[0], 27.4 + m[1]]],
	pies: [[x, 87], [x, 87]],
});

const cuclillas = (x: number): Postura => ({
	cadera: [x - 8, 71],
	tronco: 62,
	cuello: 74,
	manos: mano(x + 32, 49.5),
	pies: [[x, 87], [x, 87]],
});

const SUPINO: Punto = [27, 85];

const PIES: Punto = [13, 82];
const RODILLAS: Punto = [31, 86];

export const FIGURAS: Record<string, Figura> = {
	'ej-001-push-h-flexion-pared': {
		cara: 'adelante',
		pivote: [27, 87],
		entorno: [suelo, { tipo: 'pared', x: 79 }],
		inicio: cuerpoRecto([27, 87], 71, [74.4, 34]),
		llegada: cuerpoRecto([27, 87], 58, [74.4, 34], { cuello: 66 }),
		codos: 1,
	},
	'ej-002-push-h-flexion-inclinada': {
		cara: 'adelante',
		pivote: [14, 87],
		entorno: [suelo, caja(61, 65, 32)],
		inicio: cuerpoRecto([14, 87], 54, [65, 62]),
		llegada: cuerpoRecto([14, 87], 35, [65, 62], { cuello: 42 }),
		codos: 1,
	},
	'ej-003-push-h-flexion-rodillas': {
		icono: 'inicio',
		cara: 'abajo',
		pivote: RODILLAS,
		entorno: [suelo],
		inicio: deRodillas(RODILLAS, 39, [64, 87]),
		llegada: deRodillas(RODILLAS, 5, [64, 87], { cuello: 24 }),
		codos: 1,
	},
	'ej-004-push-h-flexion-estandar': {
		icono: 'inicio',
		cara: 'abajo',
		pivote: PIES,
		entorno: [suelo],
		inicio: cuerpoRecto(PIES, 22.5, [67, 87], { puntas: -80 }),
		llegada: cuerpoRecto(PIES, 0, [67, 87], { cuello: 22, puntas: -80 }),
		codos: 1,
	},
	'ej-010-push-v-pike-inclinado': {
		icono: 'inicio',
		cara: 'abajo',
		pivote: [36, 82],
		entorno: [suelo, caja(68, 83, 27)],
		inicio: { cadera: [37.2, 48], tronco: -36.5, cuello: -28, manos: mano(81.2, 79.7), pies: [[36, 82], [36, 82]], puntas: -70 },
		llegada: { cadera: [53.5, 52.9], tronco: -33, cuello: -20, manos: mano(81.2, 79.7), pies: [[36, 82], [36, 82]], puntas: -70, brazo: 0.66 },
		codos: 1,
	},
	'ej-011-push-v-pike-estandar': {
		icono: 'inicio',
		cara: 'abajo',
		pivote: [36, 82],
		entorno: [suelo],
		inicio: { cadera: [38.4, 48.1], tronco: -47.5, cuello: -38, manos: mano(76), pies: [[36, 82], [36, 82]], puntas: -70 },
		llegada: { cadera: [54, 53.1], tronco: -44, cuello: -28, manos: mano(76), pies: [[36, 82], [36, 82]], puntas: -70, brazo: 0.78 },
		codos: 1,
	},
	'ej-012-push-v-pike-pies-elevados': {
		icono: 'inicio',
		cara: 'abajo',
		pivote: [34, 60],
		entorno: [suelo, caja(9, 67, 30)],
		inicio: { cadera: [55, 33.3], tronco: -87, manos: mano(60), pies: [[34, 60], [34, 60]], puntas: -70 },
		llegada: { cadera: [61.5, 40], tronco: -89, cuello: -80, manos: mano(60), pies: [[34, 60], [34, 60]], puntas: -70 },
		codos: 1,
	},
	'ej-021-pull-h-remo-rodillas': {
		cara: 'arriba',
		pivote: [76, 70],
		entorno: [suelo, correa(62)],
		inicio: { cadera: recta([76, 70], 172, 17), tronco: 172, manos: mano(45.3, 38.6), pies: [[76, 87], [76, 87]] },
		llegada: { cadera: recta([76, 70], 140, 17), tronco: 140, manos: mano(52.1, 40.9), pies: [[76, 87], [76, 87]] },
		codos: 1,
	},
	'ej-020-pull-h-remo-suspension': {
		cara: 'arriba',
		pivote: [84, 87],
		entorno: [suelo, correa(62)],
		inicio: cuerpoRecto([84, 87], 155, [43.2, 37.1], { puntas: 70 }),
		llegada: cuerpoRecto([84, 87], 132, [53.1, 42.2], { puntas: 70 }),
		codos: 1,
	},
	'ej-022-pull-h-remo-pies-elevados': {
		cara: 'arriba',
		pivote: [84, 56],
		entorno: [suelo, caja(76, 60, 20), correa(30)],
		inicio: cuerpoRecto([84, 56], 189, [27.1, 37.4], { puntas: 80 }),
		llegada: cuerpoRecto([84, 56], 170, [31, 39.7], { puntas: 80 }),
		codos: 1,
	},
	'ej-030-pull-v-dead-hang': {
		vista: [0, -5, 100],
		frente: true,
		entorno: [{ tipo: 'barra', y: -1 }],
		inicio: { cadera: [50, 56.2], tronco: 90, manos: [[61.5, -1], [38.5, -1]], pies: [[54, 90.1], [46, 90.1]], hombros: 3.5 },
		llegada: { cadera: [50, 51.8], tronco: 90, manos: [[61.5, -1], [38.5, -1]], pies: [[54, 85.7], [46, 85.7]], hombros: -0.9 },
		codos: 1,
		quieta: true,
	},
	'ej-031-pull-v-retraccion-escapular': {
		vista: [0, -5, 100],
		frente: true,
		entorno: [{ tipo: 'barra', y: -1 }, { tipo: 'flecha', d: [[84, 50], [84, 30]] }],
		inicio: { cadera: [50, 56.2], tronco: 90, manos: [[61.5, -1], [38.5, -1]], pies: [[54, 90.1], [46, 90.1]], hombros: 3.5 },
		llegada: { cadera: [50, 51.8], tronco: 90, manos: [[61.5, -1], [38.5, -1]], pies: [[54, 85.7], [46, 85.7]], hombros: -0.9 },
		codos: 1,
	},
	'ej-032-pull-v-dominada-negativa': {
		vista: [-9, -6, 118],
		frente: true,
		entorno: [{ tipo: 'barra', y: 10 }, { tipo: 'flecha', d: [[86, 34], [86, 56]] }, { tipo: 'caja', x: 33, y: 101.5, w: 34, h: 8.5 }, { tipo: 'linea', d: [[-5, 110], [105, 110]] }],
		inicio: { cadera: [50, 37], tronco: 90, manos: [[61.5, 10], [38.5, 10]], pies: [[54, 71], [46, 71]] },
		llegada: { cadera: [50, 63.7], tronco: 90, manos: [[61.5, 10], [38.5, 10]], pies: [[54, 97.6], [46, 97.6]] },
		codos: 1,
	},
	'ej-041-squat-sentadilla-silla': {
		cara: 'adelante',
		entorno: [suelo, { tipo: 'silla', x: 16, y: 78, w: 25 }],
		inicio: dePie(50, [27.8, 3.4]),
		llegada: { cadera: [37.5, 71.4], tronco: 64, cuello: 76, manos: mano(77, 50), pies: [[50, 87], [50, 87]] },
		codos: -1,
	},
	'ej-040-squat-sentadilla': {
		cara: 'adelante',
		entorno: [suelo],
		inicio: dePie(48, [27.8, 3.4]),
		llegada: cuclillas(48),
		codos: -1,
	},
	'ej-042-squat-sentadilla-pausa': {
		cara: 'adelante',
		entorno: [suelo, { tipo: 'pausa', x: 82, y: 10 }],
		inicio: dePie(48, [27.8, 3.4]),
		llegada: cuclillas(48),
		codos: -1,
	},
	'ej-043-squat-sentadilla-salto': {
		vista: [-4, -20, 114],
		cara: 'adelante',
		arco: 'delante',
		entorno: [suelo, { tipo: 'flecha', d: [[80, 60], [80, 36]] }],
		inicio: { ...cuclillas(48), manos: mano(32, 66) },
		medio: { cadera: [47.5, 54], tronco: 84, manos: mano(76, 34), pies: [[48, 87], [48, 87]] },
		llegada: { cadera: [48, 40], tronco: 90, manos: mano(53, -13), pies: [[48, 73.8], [48, 73.8]], puntas: -65 },
		codos: 1,
	},
	'ej-051-hinge-puente-gluteos': {
		cara: 'arriba',
		pivote: SUPINO,
		entorno: [suelo],
		inicio: { cadera: [53, 85], tronco: 180, cuello: 160, manos: mano(55.1), pies: [[68.5, 87], [68.5, 87]] },
		llegada: { cadera: recta(SUPINO, 20.4, 26), tronco: 200.4, cuello: 160, manos: mano(55.1), pies: [[68.5, 87], [68.5, 87]] },
		codos: 1,
	},
	'ej-050-hinge-puente-una-pierna': {
		cara: 'arriba',
		pivote: SUPINO,
		entorno: [suelo],
		inicio: { cadera: [53, 85], tronco: 180, cuello: 160, manos: mano(55.1), pies: [[68.5, 87], [72, 64]] },
		llegada: { cadera: recta(SUPINO, 20.4, 26), tronco: 200.4, cuello: 160, manos: mano(55.1), pies: [[68.5, 87], [72, 54]] },
		codos: 1,
	},
	'ej-052-hinge-peso-muerto-una-pierna': {
		cara: 'abajo',
		entorno: [suelo],
		inicio: { cadera: [48, 54], tronco: 88, manos: mano(51, 55), pies: [[43, 84], [48, 87]] },
		medio: { cadera: [46, 54.3], tronco: 48, cuello: 51, manos: mano(63.4, 62.6), pies: [[24.5, 78], [48, 87]], puntas: [-60, 0] },
		llegada: { cadera: [44, 55], tronco: 8, cuello: 14, manos: mano(69.7, 80), pies: [[10.5, 58], [48, 87]], puntas: [-90, 0] },
		codos: -1,
	},
	'ej-061-uni-subida-escalon': {
		icono: 'inicio',
		vista: [0, -8, 100],
		cara: 'adelante',
		entorno: [suelo, caja(54, 77, 40)],
		inicio: { cadera: [46, 58], tronco: 78, manos: mano(55, 59.5), pies: [[64, 73], [36, 87]] },
		medio: { cadera: [58, 48], tronco: 80, manos: mano(65, 49.5), pies: [[64.5, 73], [44, 70]], puntas: [0, -45] },
		llegada: { cadera: [65, 39.2], tronco: 88, manos: mano(68, 40.5), pies: [[65, 73], [65, 73]], puntas: 0 },
		codos: -1,
	},
	'ej-060-uni-zancada-estatica': {
		cara: 'adelante',
		entorno: [suelo],
		inicio: { cadera: [47.4, 59], tronco: 90, manos: mano(49.4, 60.5), pies: [[66, 87], [26, 84]], puntas: [0, -50] },
		llegada: { cadera: [48, 70], tronco: 90, manos: mano(50, 71.5), pies: [[66, 87], [26, 84]], puntas: [0, -50] },
		codos: -1,
	},
	'ej-062-uni-zancada-inversa': {
		cara: 'adelante',
		entorno: [suelo, { tipo: 'flecha', d: [[34, 58], [14, 58]] }],
		inicio: { cadera: [66, 53.4], tronco: 90, manos: mano(68, 55), pies: [[66, 87], [66, 87]] },
		medio: { cadera: [58.5, 57], tronco: 88, manos: mano(61, 58.5), pies: [[66, 87], [43, 81]], puntas: [0, -55] },
		llegada: { cadera: [48, 70], tronco: 90, manos: mano(50, 71.5), pies: [[66, 87], [26, 84]], puntas: [0, -50] },
		codos: -1,
	},
	'ej-063-uni-sentadilla-bulgara': {
		cara: 'adelante',
		entorno: [suelo, caja(4, 70, 22)],
		inicio: { cadera: [51, 55], tronco: 88, manos: mano(54, 56.5), pies: [[62, 87], [22, 66.5]], puntas: [0, 190] },
		llegada: { cadera: [46, 69], tronco: 82, cuello: 86, manos: mano(53, 70.5), pies: [[62, 87], [22, 66.5]], puntas: [0, 190] },
		codos: -1,
	},
	'ej-071-core-plancha-rodillas': {
		cara: 'abajo',
		entorno: [suelo],
		inicio: { cadera: [47.9, 84.5], tronco: 24.8, manos: mano(85.7, 87.4), pies: [[14.1, 87], [14.1, 87]], puntas: 180, cuello: 24 },
		llegada: deRodillas(RODILLAS, 17, [86.1, 87.4], { cuello: 20 }),
		codos: 1,
		quieta: true,
	},
	'ej-070-core-plancha': {
		cara: 'abajo',
		entorno: [suelo],
		inicio: { cadera: [46.9, 84], tronco: 23.6, cuello: 20, manos: mano(85.1, 87.4), pies: [PIES, PIES], puntas: -80 },
		llegada: cuerpoRecto(PIES, 8.2, [86.4, 87.4], { cuello: 15, puntas: -80 }),
		codos: 1,
		quieta: true,
	},
	'ej-072-core-hollow-hold': {
		cara: 'arriba',
		entorno: [suelo],
		inicio: { cadera: [56, 85], tronco: 180, cuello: 152, manos: mano(1.9, 86), pies: [[90, 86], [90, 86]], puntas: 80 },
		llegada: { cadera: [56, 85], tronco: 160, cuello: 150, manos: mano(4, 70), pies: [[88.2, 74.2], [88.2, 74.2]], puntas: 45 },
		codos: 1,
		quieta: true,
	},
	'ej-073-core-extension-cruzada': {
		cara: 'abajo',
		arco: 'delante',
		alterna: true,
		entorno: [suelo],
		inicio: { cadera: [40, 69], tronco: 20, cuello: -8, manos: mano(65, 87.8), pies: [[23, 87], [23, 87]], puntas: 180 },
		medio: { cadera: [40, 69], tronco: 20, cuello: -14, manos: [[85, 77], [65, 87.8]], pies: [[23, 87], [14, 85]], puntas: 180 },
		llegada: { cadera: [40, 69], tronco: 20, cuello: -22, manos: [[91, 50.4], [65, 87.8]], pies: [[23, 87], [8.2, 80.4]], puntas: 180 },
		codos: 1,
	},
	'ej-074-core-plancha-lateral-rodillas': {
		lateral: true,
		cara: 'abajo',
		escorzo: { antebrazo: 0.35, pierna: 0.5 },
		entorno: [suelo],
		inicio: { cadera: [47.9, 84.5], tronco: 24.8, manos: mano(76, 87.4), pies: [[25.5, 79.5], [25.5, 79.5]], puntas: 150 },
		llegada: { cadera: recta(RODILLAS, 17, 17), tronco: 17, manos: mano(76.5, 87.4), pies: [[25.5, 79.5], [25.5, 79.5]], puntas: 150 },
		codos: 1,
		quieta: true,
	},
	'ej-075-core-plancha-lateral': {
		lateral: true,
		cara: 'abajo',
		escorzo: { antebrazo: 0.35 },
		entorno: [suelo],
		inicio: { cadera: [46.9, 84], tronco: 23.6, manos: mano(76, 87.4), pies: [[13, 85], [13, 85]], puntas: 60 },
		llegada: cuerpoRecto([13, 85], 11.2, [76.5, 87.4], { puntas: 60 }),
		codos: 1,
		quieta: true,
	},
};
