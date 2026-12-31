// Cali sentado en el piso y de pie, fuera del catálogo de ejercicios. Comparte
// el tipo Figura y el estilo del personaje con las figuras de ejercicios.

import { dePie, type Figura, type Postura } from './figuras';

export const CALI_REPOSO_ID = 'cali-reposo';
export const CALI_DE_PIE_ID = 'cali-de-pie';

export const CALI_PIE_ANTEOJOS_ID = 'cali-pie-anteojos';
export const CALI_PIE_MIRAR_ID = 'cali-pie-mirar';
export const CALI_PIE_ESTIRAR_ID = 'cali-pie-estirar';
export const CALI_PIE_RESPIRAR_ID = 'cali-pie-respirar';
export const CALI_PIE_PESO_ID = 'cali-pie-peso';
export const CALI_PIE_SALUDAR_ID = 'cali-pie-saludar';
export const CALI_PIE_MUSCULOS_ID = 'cali-pie-musculos';

export const CALI_SENTADO_ANTEOJOS_ID = 'cali-sentado-anteojos';
export const CALI_SENTADO_MIRAR_ID = 'cali-sentado-mirar';
export const CALI_SENTADO_ESTIRAR_ID = 'cali-sentado-estirar';
export const CALI_SENTADO_RESPIRAR_ID = 'cali-sentado-respirar';

export const GESTOS_PIE = [
	CALI_PIE_ANTEOJOS_ID, CALI_PIE_MIRAR_ID, CALI_PIE_ESTIRAR_ID,
	CALI_PIE_RESPIRAR_ID, CALI_PIE_PESO_ID, CALI_PIE_SALUDAR_ID,
	CALI_PIE_MUSCULOS_ID,
] as const;

export const GESTOS_SENTADO = [
	CALI_SENTADO_ANTEOJOS_ID, CALI_SENTADO_MIRAR_ID,
	CALI_SENTADO_ESTIRAR_ID, CALI_SENTADO_RESPIRAR_ID,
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
	[CALI_PIE_ANTEOJOS_ID]: gestoDe(parado, {
		...parado.a, m: [[53, 16], [52, 51]],
	}),
	[CALI_PIE_MIRAR_ID]: {
		...gestoDe(parado, { ...parado.a, n: 110 }), cara: 'arriba',
	},
	[CALI_PIE_ESTIRAR_ID]: gestoDe(parado, {
		...parado.a, m: [[48, 5], [52, 5]],
	}),
	[CALI_PIE_RESPIRAR_ID]: gestoDe(parado, { ...parado.a, t: 94 }),
	[CALI_PIE_PESO_ID]: gestoDe(parado, { ...parado.a, c: [53, 54] }),
	[CALI_PIE_SALUDAR_ID]: gestoDe(parado, {
		...parado.a, m: [[70, 18], [52, 51]],
	}, 2),
	[CALI_PIE_MUSCULOS_ID]: gestoDe(parado, {
		...parado.a, m: [[33, 17], [33, 17]],
	}, 2),
	[CALI_SENTADO_ANTEOJOS_ID]: gestoDe(sentado, {
		...sentado.a, m: [[46, 54], [34, 91.5]],
	}),
	[CALI_SENTADO_MIRAR_ID]: {
		...gestoDe(sentado, { ...sentado.a, n: 110 }), cara: 'arriba',
	},
	[CALI_SENTADO_ESTIRAR_ID]: gestoDe(sentado, {
		...sentado.a, t: 90, n: 90, m: [[62, 24], [42, 24]],
	}),
	[CALI_SENTADO_RESPIRAR_ID]: gestoDe(sentado, { ...sentado.a, t: 106 }),
};
