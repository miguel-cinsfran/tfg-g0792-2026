// Qué gestos hace Kin y cómo se arma la figura de cada uno.

import { dePie, type Figura, type Postura, type Punto } from './figuras';

export type PosturaKin = 'pie' | 'sentado';

const enElPiso: Postura = {
	c: [52, 85.5],
	t: 110,
	n: 90,
	m: [[35.5, 87.4], [35.5, 87.4]],
	p: [[86, 87], [86, 87]],
	dp: 0,
};

export const BASE_SENTADO: Figura = {
	cara: 'adelante',
	e: [{ tipo: 'linea', d: [[4, 91], [96, 91]] }],
	a: enElPiso,
	b: enElPiso,
	cm: 1,
	quieta: true,
};

const esperaPie = dePie(50);
const quieta: Punto = [51, 55.2];

export const BASE_PIE: Figura = {
	cara: 'adelante',
	e: BASE_SENTADO.e,
	a: esperaPie,
	b: esperaPie,
	cm: 1,
	quieta: true,
};

const pie = BASE_PIE.a.p[0]!;
const apoyada = enElPiso.m[1]!;

const gestoDe = (base: Figura, b: Postura, vueltas: 1 | 2 = 1): Figura => ({
	...base,
	b,
	icono: 'a',
	arco: 'delante',
	gesto: vueltas,
	quieta: false,
});

export const FICHAS = {
	pie: {
		anteojos: gestoDe(BASE_PIE, {
			...BASE_PIE.a, m: [[58.5, 17], quieta],
		}),
		mirar: {
			...gestoDe(BASE_PIE, { ...BASE_PIE.a, n: 110 }), cara: 'arriba',
		},
		estirar: gestoDe(BASE_PIE, {
			...BASE_PIE.a, m: [[58, 0.6], [56, 0.2]],
		}),
		respirar: gestoDe(BASE_PIE, { ...BASE_PIE.a, t: 94 }),
		peso: gestoDe(BASE_PIE, { ...BASE_PIE.a, c: [53, 53.6], m: [[56, 55], [56, 55]] }),
		saludar: {
			...gestoDe(BASE_PIE, {
				...BASE_PIE.a, m: [[70, 9], quieta],
			}, 2),
			vuelve: 0.7,
		},
		musculos: {
			...gestoDe(BASE_PIE, {
				...BASE_PIE.a, m: [[63.9, 13.5], [36.1, 13.5]],
			}, 2),
			cm: [1, -1],
			arco: 'abierto',
			vuelve: 0.7,
		},
		vincha: {
			...gestoDe(BASE_PIE, { ...BASE_PIE.a, m: [[43, 9.5], quieta], brazo: [0.74, 1] }), cm: [1, 1],
		},
		rodilla: gestoDe(BASE_PIE, {
			...BASE_PIE.a, p: [[60, 71], pie], m: [[63, 52], [61, 52]],
		}),
		puntas: gestoDe(BASE_PIE, {
			...BASE_PIE.a, c: [50.5, 49.4], p: [[50, 83], [50, 83]], dp: -42,
			m: [[54, 51.2], [54, 51.2]],
		}),
		sentadilla: gestoDe(BASE_PIE, {
			...BASE_PIE.a, c: [43, 63], t: 66, n: 78, m: [[81.4, 42], [79.4, 42]],
		}),
		ritmo: gestoDe(BASE_PIE, {
			...BASE_PIE.a, c: [50, 54.2], n: 68, m: [[53, 56], [53, 56]],
		}, 2),
		cintura: gestoDe(BASE_PIE, { ...BASE_PIE.a, m: [[51, 49], [51, 49]] }),
		golpe: {
			...gestoDe(BASE_PIE, {
				...BASE_PIE.a, t: 84, m: [[80.6, 26], [62, 26]],
			}, 2),
			alterna: true,
		},
		saltitos: {
			...gestoDe(BASE_PIE, {
				...BASE_PIE.a, c: [50, 49.4], p: [[48, 83], [48, 83]], dp: -35,
				m: [[66, 33], [36, 44]],
			}, 2),
			alterna: true,
		},
		oreja: {
			...gestoDe(BASE_PIE, { ...BASE_PIE.a, n: 80, m: [[48.5, 15], quieta], brazo: [0.62, 1] }), cm: [1, 1],
		},
		marcha: {
			...gestoDe(BASE_PIE, {
				...BASE_PIE.a, p: [[57, 73], pie], m: [[37, 49], [67, 38]],
			}, 2),
			alterna: true,
		},
	},
	sentado: {
		anteojos: gestoDe(BASE_SENTADO, {
			...BASE_SENTADO.a, m: [[51.6, 50.7], apoyada],
		}),
		mirar: {
			...gestoDe(BASE_SENTADO, { ...BASE_SENTADO.a, n: 110 }), cara: 'arriba',
		},
		estirar: {
			...gestoDe(BASE_SENTADO, { ...BASE_SENTADO.a, t: 90, n: 90, m: [[60, 32.7], [58, 32.3]] }),
		},
		respirar: gestoDe(BASE_SENTADO, { ...BASE_SENTADO.a, t: 106 }),
		vincha: {
			...gestoDe(BASE_SENTADO, { ...BASE_SENTADO.a, m: [[36, 43.4], apoyada], brazo: [0.74, 1] }), cm: [1, 1],
		},
		pies: gestoDe(BASE_SENTADO, {
			...BASE_SENTADO.a, t: 42, n: 50, m: [[93.5, 83], [93.5, 83]],
		}),
		rodillas: gestoDe(BASE_SENTADO, {
			...BASE_SENTADO.a, t: 98, n: 88, p: [[70, 87], [70, 87]],
			m: [[69, 77], [69, 77]],
		}),
		ritmo: gestoDe(BASE_SENTADO, {
			...BASE_SENTADO.a, n: 66,
		}, 2),
		frente: {
			...gestoDe(BASE_SENTADO, {
				...BASE_SENTADO.a, m: [[51.5, 42.5], apoyada],
			}),
		},
		dobla: gestoDe(BASE_SENTADO, {
			...BASE_SENTADO.a, p: [[70, 87], [86, 87]],
		}),
		'mover-pies': gestoDe(BASE_SENTADO, {
			...BASE_SENTADO.a, dp: 62,
		}, 2),
		saludar: {
			...gestoDe(BASE_SENTADO, {
				...BASE_SENTADO.a, m: [[61.3, 44.1], apoyada],
			}, 2),
			vuelve: 0.7,
		},
		atras: gestoDe(BASE_SENTADO, {
			...BASE_SENTADO.a, t: 128, n: 116, m: [[22.5, 87.4], [22.5, 87.4]],
		}),
	},
} satisfies Record<PosturaKin, Record<string, Figura>>;

export type Gesto = keyof (typeof FICHAS)['pie'] | keyof (typeof FICHAS)['sentado'];

export function idDeGesto<P extends PosturaKin, G extends keyof (typeof FICHAS)[P] & string>(
	postura: P,
	gesto: G,
): `kin-${P}-${G}` {
	return `kin-${postura}-${gesto}`;
}

const clavesDe = <T extends object>(objeto: T): (keyof T & string)[] =>
	Object.keys(objeto) as (keyof T & string)[];

type Entrada<G extends string> = { gesto: G; id: string; figura: Figura };

export function entradasDe(postura: 'pie'): Entrada<keyof (typeof FICHAS)['pie'] & string>[];
export function entradasDe(postura: 'sentado'): Entrada<keyof (typeof FICHAS)['sentado'] & string>[];
export function entradasDe(postura: PosturaKin): Entrada<Gesto>[];
export function entradasDe(postura: PosturaKin): Entrada<Gesto>[] {
	return postura === 'pie'
		? clavesDe(FICHAS.pie).map((gesto) => ({
			gesto, id: idDeGesto('pie', gesto), figura: FICHAS.pie[gesto],
		}))
		: clavesDe(FICHAS.sentado).map((gesto) => ({
			gesto, id: idDeGesto('sentado', gesto), figura: FICHAS.sentado[gesto],
		}));
}

export const GESTOS_PIE = entradasDe('pie').map((entrada) => entrada.id);
export const GESTOS_SENTADO = entradasDe('sentado').map((entrada) => entrada.id);

const POR_ID: Record<string, Gesto> = Object.fromEntries(
	[...entradasDe('pie'), ...entradasDe('sentado')].map(({ id, gesto }) => [id, gesto]),
);

export function gestoDeId(id: string): Gesto | null {
	return POR_ID[id] ?? null;
}
