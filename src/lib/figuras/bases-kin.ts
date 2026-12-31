// Posturas de base de Kin en cada lugar, agarres y construcción de un gesto.

import { dePie, type Figura, type Postura, type Punto } from './figuras';

export type PosturaKin = 'pie' | 'baston' | 'sentado' | 'lectura' | 'baldosas' | 'semana' | 'perdido' | 'cuerda';

const enElPiso: Postura = {
	cadera: [52, 85.5],
	tronco: 110,
	cuello: 90,
	manos: [[35.5, 87.4], [35.5, 87.4]],
	pies: [[86, 87], [86, 87]],
	puntas: 0,
};

export const BASE_SENTADO: Figura = {
	cara: 'adelante',
	entorno: [{ tipo: 'linea', d: [[4, 91], [96, 91]] }],
	inicio: enElPiso,
	llegada: enElPiso,
	codos: 1,
	quieta: true,
};

const esperaPie = dePie(50);
export const quieta: Punto = [51, 55.2];

export const BASE_PIE: Figura = {
	cara: 'adelante',
	entorno: BASE_SENTADO.entorno,
	inicio: esperaPie,
	llegada: esperaPie,
	codos: 1,
	quieta: true,
};

export const agarreBaston: Punto = [63, 42];
export const manoLectura: Punto = [61.83, 52.78];
export const esperaBaston: Postura = {
	...esperaPie,
	manos: [[53, 55.2], agarreBaston],
	baston: 58.7,
};

export const BASE_BASTON: Figura = {
	...BASE_PIE,
	entorno: [...BASE_PIE.entorno, { tipo: 'baston' }],
	inicio: esperaBaston,
	llegada: esperaBaston,
	indice: 'agarra',
};

const hoja: Postura = {
	...esperaPie,
	cuello: 98,
	manos: [[61.67, 41.06], manoLectura],
};

export const BASE_LECTURA: Figura = {
	...BASE_PIE,
	entorno: [...BASE_PIE.entorno, { tipo: 'hoja' }],
	inicio: hoja,
	llegada: hoja,
	indice: 'lee',
};

const perdido: Postura = {
	...esperaPie,
	tronco: 83,
	cuello: 56,
	manos: [[56, 54.5], [55, 54.5]],
};

export const BASE_PERDIDO: Figura = {
	...BASE_PIE,
	inicio: perdido,
	llegada: perdido,
};

const conCuerda: Postura = {
	cadera: [50, 54],
	tronco: 90,
	manos: [[66, 47], [34, 47]],
	pies: [[55, 88], [45, 88]],
	cuerda: 42,
};

export const BASE_CUERDA: Figura = {
	frente: true,
	afuera: true,
	codos: [-1, 1],
	entorno: [{ tipo: 'cuerda' }],
	inicio: conCuerda,
	llegada: conCuerda,
};

export const pie = BASE_PIE.inicio.pies[0]!;
export const apoyada = enElPiso.manos[1]!;

export const gestoDe = (base: Figura, llegada: Postura, vueltas: 1 | 2 = 1): Figura => ({
	...base,
	llegada,
	icono: 'inicio',
	arco: 'delante',
	gesto: vueltas,
	quieta: false,
});
