// Qué gestos hace Kin y cómo se arma la figura de cada uno.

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
const quieta: Punto = [51, 55.2];

export const BASE_PIE: Figura = {
	cara: 'adelante',
	entorno: BASE_SENTADO.entorno,
	inicio: esperaPie,
	llegada: esperaPie,
	codos: 1,
	quieta: true,
};

const agarreBaston: Punto = [61, 45];
const manoLectura: Punto = [61.83, 52.78];
const esperaBaston: Postura = {
	...esperaPie,
	manos: [[53, 55.2], agarreBaston],
	baston: 67,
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

const pie = BASE_PIE.inicio.pies[0]!;
const apoyada = enElPiso.manos[1]!;

const orejaPie = (): Figura => ({
	...gestoDe(BASE_PIE, { ...BASE_PIE.inicio, cuello: 80, manos: [[48.5, 15], quieta], brazo: [0.62, 1] }),
	codos: [1, 1],
});

const gestoDe = (base: Figura, llegada: Postura, vueltas: 1 | 2 = 1): Figura => ({
	...base,
	llegada,
	icono: 'inicio',
	arco: 'delante',
	gesto: vueltas,
	quieta: false,
});

export const FICHAS = {
	pie: {
		anteojos: gestoDe(BASE_PIE, { ...BASE_PIE.inicio, manos: [[58.5, 17], quieta] }),
		mirar: { ...gestoDe(BASE_PIE, { ...BASE_PIE.inicio, cuello: 110 }), cara: 'arriba' },
		estirar: gestoDe(BASE_PIE, { ...BASE_PIE.inicio, manos: [[58, 0.6], [56, 0.2]] }),
		respirar: gestoDe(BASE_PIE, { ...BASE_PIE.inicio, tronco: 94 }),
		peso: gestoDe(BASE_PIE, { ...BASE_PIE.inicio, cadera: [53, 53.6], manos: [[56, 55], [56, 55]] }),
		saludar: { ...gestoDe(BASE_PIE, { ...BASE_PIE.inicio, manos: [[70, 9], quieta] }, 2), animo: 'contento', vuelve: 0.7 },
		musculos: {
			...gestoDe(BASE_PIE, { ...BASE_PIE.inicio, manos: [[63.9, 13.5], [36.1, 13.5]] }, 2),
			codos: [1, -1], arco: 'abierto', vuelve: 0.7, animo: 'contento',
		},
		vincha: { ...gestoDe(BASE_PIE, { ...BASE_PIE.inicio, manos: [[43, 9.5], quieta], brazo: [0.74, 1] }), codos: [1, 1] },
		rodilla: gestoDe(BASE_PIE, { ...BASE_PIE.inicio, pies: [[60, 71], pie], manos: [[63, 52], [61, 52]] }),
		puntas: gestoDe(BASE_PIE, { ...BASE_PIE.inicio, cadera: [50.5, 49.4], pies: [[50, 83], [50, 83]], puntas: -42, manos: [[54, 51.2], [54, 51.2]] }),
		sentadilla: gestoDe(BASE_PIE, { ...BASE_PIE.inicio, cadera: [43, 63], tronco: 66, cuello: 78, manos: [[81.4, 42], [79.4, 42]] }),
		ritmo: gestoDe(BASE_PIE, { ...BASE_PIE.inicio, cadera: [50, 54.2], cuello: 68, manos: [[53, 56], [53, 56]] }, 2),
		cintura: gestoDe(BASE_PIE, { ...BASE_PIE.inicio, manos: [[51, 49], [51, 49]] }),
		golpe: { ...gestoDe(BASE_PIE, { ...BASE_PIE.inicio, tronco: 84, manos: [[80.6, 26], [62, 26]] }, 2), alterna: true },
		saltitos: { ...gestoDe(BASE_PIE, { ...BASE_PIE.inicio, cadera: [50, 49.4], pies: [[48, 83], [48, 83]], puntas: -35, manos: [[66, 33], [36, 44]] }, 2), alterna: true, animo: 'contento' },
		oreja: orejaPie(),
		marcha: { ...gestoDe(BASE_PIE, { ...BASE_PIE.inicio, pies: [[57, 73], pie], manos: [[37, 49], [67, 38]] }, 2), alterna: true },
	},
	baston: {
		toques: { ...gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, cuello: 86 }), medio: { ...BASE_BASTON.inicio, baston: 57 }, msVuelta: 700 },
		saludar: { ...gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, manos: [[70, 9], agarreBaston] }, 2), animo: 'contento', vuelve: 0.7 },
		anteojos: gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, manos: [[58.5, 17], agarreBaston] }),
		vincha: { ...gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, manos: [[43, 9.5], agarreBaston], brazo: [0.74, 1] }), codos: [1, 1] },
		oreja: { ...gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, cuello: 80, manos: [[48.5, 15], agarreBaston], brazo: [0.62, 1] }), codos: [1, 1] },
		mirar: { ...gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, cuello: 110 }), cara: 'arriba' },
		respirar: gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, tronco: 94 }),
		ritmo: gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, cadera: [50, 54.2], cuello: 68, manos: [[53, 56], agarreBaston] }, 2),
		peso: gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, cadera: [53, 53.6], manos: [[56, 55], agarreBaston] }),
		cintura: gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, manos: [[51, 49], agarreBaston] }),
		saltitos: { ...gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, cadera: [50, 49.4], pies: [[48, 83], [48, 83]], puntas: -35, manos: [[66, 33], [61, 41]] }, 2), animo: 'contento' },
	},
	sentado: {
		anteojos: gestoDe(BASE_SENTADO, { ...BASE_SENTADO.inicio, manos: [[51.6, 50.7], apoyada] }),
		mirar: { ...gestoDe(BASE_SENTADO, { ...BASE_SENTADO.inicio, cuello: 110 }), cara: 'arriba' },
		estirar: gestoDe(BASE_SENTADO, { ...BASE_SENTADO.inicio, tronco: 90, cuello: 90, manos: [[60, 32.7], [58, 32.3]] }),
		respirar: gestoDe(BASE_SENTADO, { ...BASE_SENTADO.inicio, tronco: 106 }),
		vincha: { ...gestoDe(BASE_SENTADO, { ...BASE_SENTADO.inicio, manos: [[36, 43.4], apoyada], brazo: [0.74, 1] }), codos: [1, 1] },
		pies: gestoDe(BASE_SENTADO, { ...BASE_SENTADO.inicio, tronco: 42, cuello: 50, manos: [[93.5, 83], [93.5, 83]] }),
		rodillas: gestoDe(BASE_SENTADO, {
			...BASE_SENTADO.inicio, tronco: 98, cuello: 88, pies: [[70, 87], [70, 87]],
			manos: [[69, 77], [69, 77]],
		}),
		ritmo: gestoDe(BASE_SENTADO, {
			...BASE_SENTADO.inicio, cuello: 66,
		}, 2),
		frente: {
			...gestoDe(BASE_SENTADO, {
				...BASE_SENTADO.inicio, manos: [[51.5, 42.5], apoyada],
			}),
		},
		dobla: gestoDe(BASE_SENTADO, {
			...BASE_SENTADO.inicio, pies: [[70, 87], [86, 87]],
		}),
		'mover-pies': gestoDe(BASE_SENTADO, {
			...BASE_SENTADO.inicio, puntas: 62,
		}, 2),
		saludar: {
			...gestoDe(BASE_SENTADO, {
				...BASE_SENTADO.inicio, manos: [[61.3, 44.1], apoyada],
			}, 2),
			vuelve: 0.7, animo: 'contento',
		},
		atras: gestoDe(BASE_SENTADO, {
			...BASE_SENTADO.inicio, tronco: 128, cuello: 116, manos: [[22.5, 87.4], [22.5, 87.4]],
		}),
	},
	lectura: {
		recorrer: {
			...gestoDe(BASE_LECTURA, {
				...BASE_LECTURA.inicio, manos: [[65.26, 47.97], manoLectura],
			}),
			arco: undefined,
			medio: {
				...BASE_LECTURA.inicio, manos: [[72.84, 38.78], manoLectura],
			},
		},
		pensar: {
			...gestoDe(BASE_LECTURA, {
				...BASE_LECTURA.inicio, cuello: 108, manos: [[58, 22.5], manoLectura],
			}),
			indice: 'recoge',
		},
		rascar: {
			...gestoDe(BASE_LECTURA, {
				...BASE_LECTURA.inicio, cuello: 94, manos: [[41, 12], manoLectura], brazo: [0.66, 1],
			}, 2),
			vuelve: 0.85,
			codos: [1, 1],
			indice: 'recoge',
		},
		asentir: gestoDe(BASE_LECTURA, { ...BASE_LECTURA.inicio, cuello: 82 }, 2),
		mostrar: gestoDe(BASE_LECTURA, {
			...BASE_LECTURA.inicio, manos: [[69.84, 34.28], [70, 46]],
		}),
		acomodar: gestoDe(BASE_LECTURA, { ...BASE_LECTURA.inicio, cadera: [54, 53.7] }),
	},
	baldosas: {
		lejos: orejaPie(),
		tantear: gestoDe(BASE_PIE, {
			...BASE_PIE.inicio, cuello: 74, pies: [[55, 80], pie], puntas: [18, 0],
		}, 2),
		abajo: gestoDe(BASE_PIE, {
			...BASE_PIE.inicio, cadera: [47, 55], tronco: 66, cuello: 40,
			manos: [[62, 57], [60, 57]],
		}),
		festejar: {
			...gestoDe(BASE_PIE, {
				...BASE_PIE.inicio, manos: [[66, 4.5], [38, 3.5]],
			}, 2),
			codos: [1, -1],
			arco: 'abierto',
			vuelve: 0.75, animo: 'contento',
		},
	},
	semana: {
		contar: {
			...gestoDe(BASE_PIE, {
				cadera: [43, 70.5], tronco: 33, cuello: 42,
				manos: [[80.5, 80], [55, 71]], pies: [[55, 87], [30, 87]],
			}),
			medio: {
				cadera: [43, 70.5], tronco: 41, cuello: 48,
				manos: [[76, 78], [55, 70]], pies: [[55, 87], [30, 87]],
			},
			msVuelta: 2600,
		},
	},
	perdido: {
		girar: gestoDe(BASE_PERDIDO, {
			...BASE_PERDIDO.inicio, giro: 180, tronco: 88, cuello: 84,
		}, 2),
		tambalear: {
			...gestoDe(BASE_PERDIDO, {
				...BASE_PERDIDO.inicio, cadera: [47, 53.8], tronco: 102, cuello: 88,
				manos: [[66, 24], [60, 20]], pies: [[57, 81], pie], puntas: [16, 0],
			}, 2),
			medio: {
				...BASE_PERDIDO.inicio, cadera: [53, 53.8], tronco: 74, cuello: 58,
				manos: [[72, 42], [66, 47]],
			}, animo: 'triste',
		},
		suspirar: {
			...gestoDe(BASE_PERDIDO, {
				...BASE_PERDIDO.inicio, cadera: [49.5, 54.4], tronco: 74, cuello: 40,
				manos: [[60, 55], [59, 55]],
			}),
			medio: {
				...BASE_PERDIDO.inicio, tronco: 93, cuello: 84,
				manos: [[51, 55], [51, 55]],
			}, animo: 'triste',
		},
		buscar: {
			...gestoDe(BASE_PERDIDO, {
				...BASE_PERDIDO.inicio, cadera: [44, 58], tronco: 56, cuello: 26,
				manos: [[60, 63], [58, 63]],
			}),
			medio: {
				...BASE_PERDIDO.inicio, cadera: [47, 55.5], tronco: 70, cuello: 60,
				manos: [[60, 60], [58, 60]],
			},
		},
		rascar: {
			...gestoDe(BASE_PERDIDO, {
				...BASE_PERDIDO.inicio, cuello: 66, manos: [[46, 13], [55, 54.5]], brazo: [0.66, 1],
			}, 2),
			vuelve: 0.85,
			codos: [1, 1],
		},
		patear: {
			...gestoDe(BASE_PERDIDO, {
				...BASE_PERDIDO.inicio, tronco: 92, cuello: 62,
				pies: [[67, 79], pie], puntas: [28, 0],
			}),
			medio: {
				...BASE_PERDIDO.inicio, cuello: 50,
				pies: [[42, 84], pie], puntas: [-35, 0],
			}, animo: 'triste',
		},
		animarse: {
			...gestoDe(BASE_PERDIDO, {
				...BASE_PERDIDO.inicio, tronco: 92, cuello: 92,
				manos: [[63.4, 13.5], [35.6, 13.5]],
			}, 2),
			codos: [1, -1],
			arco: 'abierto',
			vuelve: 0.7, animo: 'contento',
		},
	},
	cuerda: {
		saltar: {
			...gestoDe(BASE_CUERDA, {
				...BASE_CUERDA.inicio, cadera: [50, 47],
				pies: [[54, 80.5], [46, 80.5]], manos: [[68, 42], [32, 42]], cuerda: 49,
			}, 2),
			medio: {
				...BASE_CUERDA.inicio, cadera: [50, 54.8],
				manos: [[68, 45], [32, 45]], cuerda: -58,
			},
		},
		'en-un-pie': {
			...gestoDe(BASE_CUERDA, {
				...BASE_CUERDA.inicio, cadera: [50, 47],
				pies: [[56, 72], [46, 80.5]], manos: [[68, 42], [32, 42]], cuerda: 49,
			}, 2),
			medio: {
				...BASE_CUERDA.inicio, cadera: [50, 54.8],
				manos: [[68, 45], [32, 45]], cuerda: -58,
			},
		},
		balancear: {
			...gestoDe(BASE_CUERDA, {
				...BASE_CUERDA.inicio, cadera: [53, 54.4], tronco: 94,
				manos: [[70, 48], [36, 46]],
			}),
			medio: {
				...BASE_CUERDA.inicio, cadera: [47, 54.4], tronco: 86,
				manos: [[64, 46], [30, 48]],
			},
		},
		hombros: gestoDe(BASE_CUERDA, {
			...BASE_CUERDA.inicio, hombros: 4, manos: [[66, 44], [34, 44]], cuerda: 45,
		}, 2),
	},
} satisfies Record<PosturaKin, Record<string, Figura>>;

export type Gesto = keyof (typeof FICHAS)['pie']
	| keyof (typeof FICHAS)['baston']
	| keyof (typeof FICHAS)['sentado']
	| keyof (typeof FICHAS)['lectura']
	| keyof (typeof FICHAS)['baldosas']
	| keyof (typeof FICHAS)['semana']
	| keyof (typeof FICHAS)['perdido']
	| keyof (typeof FICHAS)['cuerda'];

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
export function entradasDe(postura: 'baston'): Entrada<keyof (typeof FICHAS)['baston'] & string>[];
export function entradasDe(postura: 'sentado'): Entrada<keyof (typeof FICHAS)['sentado'] & string>[];
export function entradasDe(postura: 'lectura'): Entrada<keyof (typeof FICHAS)['lectura'] & string>[];
export function entradasDe(postura: 'baldosas'): Entrada<keyof (typeof FICHAS)['baldosas'] & string>[];
export function entradasDe(postura: 'semana'): Entrada<keyof (typeof FICHAS)['semana'] & string>[];
export function entradasDe(postura: 'perdido'): Entrada<keyof (typeof FICHAS)['perdido'] & string>[];
export function entradasDe(postura: 'cuerda'): Entrada<keyof (typeof FICHAS)['cuerda'] & string>[];
export function entradasDe(postura: PosturaKin): Entrada<Gesto>[];
export function entradasDe(postura: PosturaKin): Entrada<Gesto>[] {
	return clavesDe(FICHAS[postura]).map((gesto) => ({
		gesto: gesto as Gesto,
		id: idDeGesto(postura, gesto),
		figura: FICHAS[postura][gesto],
	}));
}

export const GESTOS_PIE = entradasDe('pie').map((entrada) => entrada.id);
export const GESTOS_BASTON = entradasDe('baston').map((entrada) => entrada.id);
export const GESTOS_SENTADO = entradasDe('sentado').map((entrada) => entrada.id);
export const GESTOS_LECTURA = entradasDe('lectura').map((entrada) => entrada.id);
export const GESTOS_BALDOSAS = entradasDe('baldosas').map((entrada) => entrada.id);
export const GESTOS_SEMANA = entradasDe('semana').map((entrada) => entrada.id);
export const GESTOS_PERDIDO = entradasDe('perdido').map((entrada) => entrada.id);
export const GESTOS_CUERDA = entradasDe('cuerda').map((entrada) => entrada.id);

const POR_ID: Record<string, Gesto> = Object.fromEntries(
	(['pie', 'baston', 'sentado', 'lectura', 'baldosas', 'semana', 'perdido', 'cuerda'] as const)
		.flatMap((postura) => entradasDe(postura))
		.map(({ id, gesto }) => [id, gesto]),
);

export function gestoDeId(id: string): Gesto | null {
	return POR_ID[id] ?? null;
}
