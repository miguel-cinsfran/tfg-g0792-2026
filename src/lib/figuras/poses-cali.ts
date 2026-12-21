// Cali sentado en el piso, fuera del catálogo de ejercicios. Comparte el
// tipo Figura y el estilo del personaje con las figuras de ejercicios.

import type { Figura } from './figuras';

export const CALI_REPOSO_ID = 'cali-reposo';
export const CALI_ESTIRAMIENTO_ID = 'cali-estirandose';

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

const estirandose: Figura = {
	cara: 'adelante',
	e: sentado.e,
	a: sentado.a,
	b: {
		c: [52, 91],
		t: 90,
		n: 90,
		m: [[62, 24], [42, 24]],
		p: [[86, 90], [86, 90]],
		dp: 0,
	},
	cm: -1,
};

export const POSICIONES_CALI: Record<string, Figura> = {
	[CALI_REPOSO_ID]: sentado,
	[CALI_ESTIRAMIENTO_ID]: estirandose,
};
