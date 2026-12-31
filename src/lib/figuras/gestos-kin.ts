// Qué gestos hace Kin y cómo se arma la figura de cada uno.

import type { Figura } from './figuras';
import {
	agarreBaston, apoyada, BASE_BASTON, BASE_CUERDA, BASE_LECTURA, BASE_PERDIDO,
	BASE_PIE, BASE_SENTADO, gestoDe, manoLectura, pie, quieta, type PosturaKin,
} from './bases-kin';

const orejaPie = (): Figura => ({
	...gestoDe(BASE_PIE, { ...BASE_PIE.inicio, tronco: 84, cuello: 76, manos: [[55, 15.5], [55, 55]], brazo: [0.62, 1], codo: [-1, 1] }),
	codos: [1, 1],
});

export const FICHAS = {
	pie: {
		anteojos: gestoDe(BASE_PIE, { ...BASE_PIE.inicio, manos: [[58.5, 17], quieta] }),
		estirar: gestoDe(BASE_PIE, { ...BASE_PIE.inicio, manos: [[58, 0.6], [56, 0.2]] }),
		respirar: { ...gestoDe(BASE_PIE, { ...BASE_PIE.inicio, tronco: 96, cuello: 102, manos: [[52.5, 35], quieta], brazo: [0.75, 1] }), msVuelta: 2800 },
		saludar: { ...gestoDe(BASE_PIE, { ...BASE_PIE.inicio, manos: [[70, 9], quieta] }, 2), animo: 'contento', vuelve: 0.7 },
		musculos: {
			...gestoDe(BASE_PIE, { ...BASE_PIE.inicio, manos: [[63.9, 13.5], [36.1, 13.5]] }, 2),
			codos: [1, -1], arco: 'abierto', vuelve: 0.7, animo: 'contento',
		},
		vincha: gestoDe(BASE_PIE, { ...BASE_PIE.inicio, manos: [[43, 9.5], quieta], brazo: [0.74, 1], codo: [-1, 1] }),
		rodilla: gestoDe(BASE_PIE, { ...BASE_PIE.inicio, pies: [[60, 71], pie], manos: [[63, 52], [61, 52]] }),
		puntas: gestoDe(BASE_PIE, { ...BASE_PIE.inicio, cadera: [50.5, 49.4], pies: [[50, 83], [50, 83]], puntas: -42, manos: [[54, 51.2], [54, 51.2]] }),
		sentadilla: gestoDe(BASE_PIE, { ...BASE_PIE.inicio, cadera: [43, 63], tronco: 66, cuello: 78, manos: [[81.4, 42], [79.4, 42]] }),
		ritmo: { ...gestoDe(BASE_PIE, { ...BASE_PIE.inicio, cadera: [49, 55.4], tronco: 86, cuello: 74, manos: [[64, 42], [61, 45]] }, 2), vuelve: 0.55 },
		cintura: gestoDe(BASE_PIE, { ...BASE_PIE.inicio, manos: [[51, 49], [51, 49]] }),
		golpe: { ...gestoDe(BASE_PIE, { ...BASE_PIE.inicio, tronco: 84, manos: [[80.6, 26], [62, 26]] }, 2), alterna: true },
		saltitos: { ...gestoDe(BASE_PIE, { ...BASE_PIE.inicio, cadera: [50, 49.4], pies: [[50, 83], [50, 83]], puntas: -35, manos: [[63, 3], [59, 1.5]] }, 2), animo: 'contento' },
		oreja: orejaPie(),
		marcha: { ...gestoDe(BASE_PIE, { ...BASE_PIE.inicio, pies: [[57, 73], pie], manos: [[37, 49], [67, 38]] }, 2), alterna: true },
	},
	baston: {
		toques: { ...gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, cuello: 84 }), medio: { ...BASE_BASTON.inicio, manos: [[53, 55.2], [61, 41]], baston: 49 }, msVuelta: 700 },
		explorar: {
			...gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, tronco: 92, cuello: 94, manos: [[51, 55.2], [60, 36.5]], baston: 73.4 }),
			medio: { ...BASE_BASTON.inicio, cadera: [50, 53.6], tronco: 80, cuello: 80, manos: [[56, 55], [60.5, 48]], baston: 47.9, codo: [1, 0.45] },
			arco: undefined, msVuelta: 2600,
		},
		paso: {
			...gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, cadera: [55.5, 54.6], tronco: 88, manos: [[49, 56], [66.5, 43.2]], pies: [[61, 87], pie], puntas: [0, -18], baston: 56.3 }),
			medio: { ...BASE_BASTON.inicio, cadera: [52, 53.6], tronco: 86, manos: [[50, 55.5], [63, 41]], pies: [[57, 82], pie], puntas: [12, 0], baston: 52 },
			arco: undefined, msVuelta: 2200,
		},
		apoyar: { ...gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, tronco: 86, cuello: 90, manos: [[62.2, 28.5], [62.6, 35.3]], baston: 79 }), arco: undefined, msVuelta: 2800 },
		saludar: { ...gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, manos: [[70, 9], agarreBaston] }, 2), animo: 'contento', vuelve: 0.7 },
		musculo: { ...gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, manos: [[63.9, 13.5], agarreBaston] }, 2), animo: 'contento', vuelve: 0.7 },
		anteojos: gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, manos: [[58.5, 17], agarreBaston] }),
		vincha: { ...gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, manos: [[43, 9.5], agarreBaston], brazo: [0.74, 1], codo: [-1, 1] }), codos: [1, 1] },
		oreja: { ...gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, tronco: 84, cuello: 76, manos: [[55, 15.5], agarreBaston], brazo: [0.62, 1], codo: [-1, 1] }), codos: [1, 1] },
		respirar: { ...gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, tronco: 96, cuello: 102, manos: [[52.5, 35], agarreBaston], brazo: [0.75, 1] }), msVuelta: 2800 },
		cintura: gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, manos: [[51, 49], agarreBaston] }),
		saltitos: { ...gestoDe(BASE_BASTON, { ...BASE_BASTON.inicio, cadera: [50, 49.4], pies: [[50, 83], [50, 83]], puntas: -35, manos: [[63, 3], [63, 38]] }, 2), animo: 'contento' },
	},
	sentado: {
		anteojos: gestoDe(BASE_SENTADO, { ...BASE_SENTADO.inicio, manos: [[51.6, 50.7], apoyada] }),
		estirar: gestoDe(BASE_SENTADO, { ...BASE_SENTADO.inicio, tronco: 90, cuello: 90, manos: [[60, 32.7], [58, 32.3]] }),
		respirar: { ...gestoDe(BASE_SENTADO, { ...BASE_SENTADO.inicio, tronco: 114, cuello: 100, manos: [[50, 69], apoyada], brazo: [0.75, 1] }), msVuelta: 2800 },
		musculo: { ...gestoDe(BASE_SENTADO, { ...BASE_SENTADO.inicio, manos: [[57, 47.2], apoyada] }, 2), animo: 'contento', vuelve: 0.7 },
		vincha: { ...gestoDe(BASE_SENTADO, { ...BASE_SENTADO.inicio, manos: [[36, 43.4], apoyada], brazo: [0.74, 1], codo: [-1, 1] }), codos: [1, 1] },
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
				...BASE_LECTURA.inicio, cuello: 100, manos: [[56.5, 21.5], manoLectura],
			}),
			indice: 'recoge',
		},
		rascar: {
			...gestoDe(BASE_LECTURA, {
				...BASE_LECTURA.inicio, cuello: 94, manos: [[41, 12], manoLectura], brazo: [0.66, 1], codo: [-1, 1],
			}, 2),
			vuelve: 0.85,
			codos: [1, 1],
			indice: 'recoge',
		},
		asentir: gestoDe(BASE_LECTURA, { ...BASE_LECTURA.inicio, cuello: 74 }, 2),
		mostrar: gestoDe(BASE_LECTURA, {
			...BASE_LECTURA.inicio, manos: [[69.84, 34.28], [70, 46]],
		}),
		senalar: { ...gestoDe(BASE_LECTURA, { ...BASE_LECTURA.inicio, manos: [[58.5, 34], manoLectura] }, 2), arco: undefined, msVuelta: 700 },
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
		girar: {
			...gestoDe(BASE_PERDIDO, {
				...BASE_PERDIDO.inicio, giro: 180, tronco: 88, cuello: 84,
			}, 2), animo: 'triste',
		},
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
			}, animo: 'triste',
		},
		rascar: {
			...gestoDe(BASE_PERDIDO, {
				...BASE_PERDIDO.inicio, cuello: 66, manos: [[46, 13], [55, 54.5]], brazo: [0.66, 1], codo: [-1, 1],
			}, 2),
			vuelve: 0.85,
			codos: [1, 1], animo: 'triste',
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
