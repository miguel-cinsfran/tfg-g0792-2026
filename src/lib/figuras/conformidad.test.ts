// Lo que se ve en cada figura se mide sobre el esqueleto que dibuja la app.
// Cada afirmación cita una frase exacta de la descripción del catálogo.

import { describe, expect, it } from 'vitest';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { FIGURAS } from './figuras';
import type { Figura, Punto } from './figuras';
import { esqueleto } from './esqueleto';
import { ESTILO_PERSONAJE } from './estilo-personaje';

type Esqueleto = ReturnType<typeof esqueleto>;
type Seccion = 'posicion_inicial' | 'ejecucion' | 'referencias_propioceptivas';
type SeccionCorta = 'p' | 'e' | 'r';
type Medida = {
	nombre: string;
	valor: (z: Esqueleto, figura: Figura) => number;
	min: number;
	max: number;
};
type Afirmacion = {
	id: string;
	seccion: SeccionCorta;
	indice: number;
	postura: 'a' | 'b' | 'ab';
	medidas: Medida[];
};

const catalogo = catalogoRaw as {
	ejercicios: { id: string; nombre: string; descripcion: Record<Seccion, string[]> }[];
};
const SUELO = 91;
const ANCHO_HOMBROS = 19;
const CLAVE: Record<string, Seccion> = {
	p: 'posicion_inicial',
	e: 'ejecucion',
	r: 'referencias_propioceptivas',
};

function medida(
	nombre: string,
	valor: (z: Esqueleto, figura: Figura) => number,
	min: number,
	max: number,
): Medida {
	return { nombre, valor, min, max };
}

function angulo(a: Punto, b: Punto, c: Punto): number {
	const u: Punto = [a[0] - b[0], a[1] - b[1]];
	const v: Punto = [c[0] - b[0], c[1] - b[1]];
	const coseno = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v));
	return (Math.acos(Math.max(-1, Math.min(1, coseno))) * 180) / Math.PI;
}

function angulosDeLinea(puntos: Punto[]): number {
	let menor = 180;
	for (let i = 1; i < puntos.length - 1; i++) {
		menor = Math.min(menor, angulo(puntos[i - 1], puntos[i], puntos[i + 1]));
	}
	return menor;
}

function inclinacion(a: Punto, b: Punto): number {
	return Math.abs((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI);
}

function inclinacionHorizontal(a: Punto, b: Punto): number {
	const angulo = inclinacion(a, b);
	return Math.min(angulo, 180 - angulo);
}

function distancia(a: Punto, b: Punto): number {
	return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function distanciaASegmento(p: Punto, a: Punto, b: Punto): number {
	const dx = b[0] - a[0], dy = b[1] - a[1];
	const t = Math.max(0, Math.min(1,
		((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy),
	));
	return distancia(p, [a[0] + t * dx, a[1] + t * dy]);
}

function pecho(z: Esqueleto): Punto {
	return [(z.cadera[0] + z.hombro[0]) / 2, (z.cadera[1] + z.hombro[1]) / 2];
}

const linea4 = medida(
	'línea recta cabeza, hombro, cadera, rodilla y talón',
	(z) => angulosDeLinea([z.cabeza, z.hombro, z.cadera, z.piernas[0][1], z.piernas[0][2]]),
	165, 195,
);
const linea3 = medida(
	'línea recta cabeza, hombro, cadera y rodilla',
	(z) => angulosDeLinea([z.cabeza, z.hombro, z.cadera, z.piernas[0][1]]),
	165, 195,
);
const linea2 = medida(
	'línea recta hombro, cadera y rodilla',
	(z) => angulo(z.hombro, z.cadera, z.piernas[0][1]),
	165, 195,
);
const linea2Apoyada = medida(
	'línea recta hombros, cadera y rodilla apoyada',
	(z) => angulo(z.hombro, z.cadera, z.piernas[0][1]),
	165, 195,
);
const piernaRecta = medida(
	'pierna recta cadera, rodilla y tobillo',
	(z) => angulo(z.cadera, z.piernas[0][1], z.piernas[0][2]),
	165, 195,
);
const piernaCasiRecta = medida(
	'pierna casi recta cadera, rodilla y tobillo',
	(z) => angulo(z.cadera, z.piernas[0][1], z.piernas[0][2]),
	160, 195,
);
const brazosEstirados = medida(
	'ángulo de los codos',
	(z) => Math.min(...z.brazos.map((b) => angulo(b[0], b[1], b[2]))),
	165, 195,
);
const rodillaRecta = medida(
	'ángulo recto de las rodillas',
	(z) => Math.min(
		angulo(z.cadera, z.piernas[0][1], z.piernas[0][2]),
		angulo(z.cadera, z.piernas[1][1], z.piernas[1][2]),
	),
	75, 105,
);
const rodillaSobreTobillo = medida(
	'rodilla sobre el tobillo',
	(z) => Math.abs(z.piernas[0][1][0] - z.piernas[0][2][0]),
	0, 4,
);
const cuerpoDerecho = medida(
	'alineación de hombros y caderas',
	(z) => Math.abs(z.cadera[0] - z.hombro[0]),
	0, 4,
);
const manosAnchoHombros = medida(
	'ancho de las manos frente al ancho de hombros de Winter',
	(z) => Math.abs(distancia(z.brazos[0][2], z.brazos[1][2]) - ANCHO_HOMBROS),
	0, 4,
);
const manosLibres = medida(
	'distancia de manos y antebrazos al centro de la cabeza',
	(z) => Math.min(...z.brazos.flatMap((b) => [
		distancia(b[2], z.cabeza),
		distanciaASegmento(z.cabeza, b[1], b[2]),
	])),
	6.5, 100,
);
const piernasRectasFrente = medida(
	'ángulo de las rodillas de las dos piernas',
	(z) => Math.min(
		angulo(z.piernas[0][0], z.piernas[0][1], z.piernas[0][2]),
		angulo(z.piernas[1][0], z.piernas[1][1], z.piernas[1][2]),
	),
	165, 195,
);
const tobillosOrdenados = medida(
	'tobillo derecho a la derecha del izquierdo',
	(z) => z.piernas[0][2][0] - z.piernas[1][2][0],
	0, 100,
);
const tobillosCercaCaderas = medida(
	'ancho de los tobillos frente al de las caderas dibujadas',
	(z) => distancia(z.piernas[0][2], z.piernas[1][2])
		- distancia(z.piernas[0][0], z.piernas[1][0]),
	-100, 4,
);
const hombroSobreMano = medida(
	'hombro sobre la muñeca',
	(z) => Math.abs(z.hombro[0] - z.brazos[0][2][0]),
	0, 4,
);
const codoBajoHombro = medida(
	'codo debajo del hombro',
	(z) => Math.abs(z.brazos[0][1][0] - z.hombro[0]),
	0, 4,
);
const alturaManoHombro = medida(
	'altura de las manos respecto a los hombros',
	(z) => Math.abs(z.brazos[0][2][1] - z.hombro[1]),
	0, 4,
);
const pechoAlSuelo = medida(
	'altura del pecho sobre el suelo',
	(z) => SUELO - 5.4 - pecho(z)[1],
	0, 7,
);
const antebrazosAlSuelo = medida(
	'altura de los codos sobre el suelo',
	(z) => SUELO - z.brazos[0][1][1],
	2, 7,
);
const rodillasAlSuelo = medida(
	'altura de las rodillas sobre el suelo',
	(z) => SUELO - z.piernas[0][1][1],
	2, 7,
);
const plantasAlSuelo = medida(
	'altura de las puntas de los pies sobre el suelo',
	(z) => SUELO - z.piernas[0][3][1],
	2, 7,
);
const talonesAlSuelo = medida(
	'altura de los talones sobre el suelo',
	(z) => SUELO - z.piernas[0][2][1],
	2, 7,
);
const espaldaAlSuelo = medida(
	'altura de la zona baja de la espalda sobre el suelo',
	(z) => SUELO - z.cadera[1],
	2, 7,
);
const miembrosEnElAire = medida(
	'menor altura de brazos, piernas y cabeza',
	(z) => Math.min(
		SUELO - z.brazos[0][2][1],
		SUELO - z.piernas[0][3][1],
		SUELO - z.cabeza[1],
	),
	2, 100,
);
const caderasArriba = medida(
	'caderas por encima de hombros y rodillas',
	(z) => Math.max(z.hombro[1], z.piernas[0][1][1]) - z.cadera[1],
	4, 100,
);
const caderasCercaHombros = medida(
	'distancia horizontal entre caderas y hombros',
	(z) => Math.abs(z.cadera[0] - z.hombro[0]),
	0, 4,
);
const cuerpoCasiVertical = medida(
	'inclinación del tronco respecto a la vertical',
	(z) => Math.abs(inclinacion(z.cadera, z.hombro) - 90),
	0, 15,
);
const cuerpoHorizontal = medida(
	'inclinación de la línea de la cabeza a los talones',
	(z) => inclinacionHorizontal(z.cabeza, z.piernas[0][2]),
	0, 15,
);
const musloHorizontal = medida(
	'inclinación del muslo',
	(z) => inclinacion(z.cadera, z.piernas[0][1]),
	0, 15,
);
const hombrosHorizontales = medida(
	'inclinación de la línea de caderas a hombros',
	(z) => inclinacion(z.cadera, z.hombro),
	0, 15,
);
const gluteosAlAsiento = medida(
	'distancia de las caderas al asiento',
	(z) => Math.abs(z.cadera[1] - 78),
	0, 7,
);
const pieAlEscalon = medida(
	'distancia del pie al escalón',
	(z) => Math.abs(z.piernas[0][3][1] - 77),
	0, 4,
);
const brazoPiernaLinea = medida(
	'línea de la mano, el hombro, la cadera y el talón',
	(z) => Math.min(
		angulo(z.brazos[0][2], z.brazos[0][1], z.hombro),
		angulo(z.hombro, z.cadera, z.piernas[1][1]),
		angulo(z.cadera, z.piernas[1][1], z.piernas[1][2]),
	),
	165, 195,
);
const manoNoMasAlta = medida(
	'mano no por encima de la espalda',
	(z) => z.brazos[0][2][1] - z.hombro[1] - (z.brazos[0][2][0] - z.hombro[0]) * (z.hombro[1] - z.cadera[1]) / (z.hombro[0] - z.cadera[0]),
	-4, 100,
);
const manosArriba = medida(
	'manos por encima de la cabeza',
	(z) => z.cabeza[1] - z.brazos[0][2][1],
	4, 100,
);
const caderaQueSube = medida(
	'subida de la cadera de la postura a a la b',
	(_z, figura) => esqueleto(figura, 0).cadera[1] - esqueleto(figura, 1).cadera[1],
	2, 4.5,
);

const AFIRMACIONES: Afirmacion[] = [
	{ id: '001', seccion: 'p', indice: 1, postura: 'a', medidas: [alturaManoHombro] },
	{ id: '001', seccion: 'r', indice: 1, postura: 'a', medidas: [linea4] },
	{ id: '002', seccion: 'p', indice: 2, postura: 'a', medidas: [linea4] },
	{ id: '003', seccion: 'p', indice: 2, postura: 'a', medidas: [linea3] },
	{ id: '003', seccion: 'e', indice: 1, postura: 'b', medidas: [pechoAlSuelo] },
	{ id: '003', seccion: 'r', indice: 1, postura: 'a', medidas: [hombroSobreMano] },
	{ id: '004', seccion: 'p', indice: 2, postura: 'a', medidas: [linea4] },
	{ id: '004', seccion: 'e', indice: 1, postura: 'b', medidas: [pechoAlSuelo] },
	{ id: '004', seccion: 'r', indice: 0, postura: 'a', medidas: [hombroSobreMano] },
	{ id: '010', seccion: 'p', indice: 2, postura: 'ab', medidas: [caderasArriba, piernaRecta] },
	{ id: '010', seccion: 'r', indice: 1, postura: 'ab', medidas: [caderasArriba] },
	{ id: '011', seccion: 'p', indice: 1, postura: 'ab', medidas: [caderasArriba] },
	{ id: '011', seccion: 'p', indice: 2, postura: 'ab', medidas: [caderasArriba, piernaCasiRecta] },
	{ id: '011', seccion: 'r', indice: 1, postura: 'ab', medidas: [caderasArriba] },
	{ id: '012', seccion: 'p', indice: 1, postura: 'a', medidas: [caderasCercaHombros, cuerpoCasiVertical] },
	{ id: '012', seccion: 'r', indice: 2, postura: 'a', medidas: [caderasCercaHombros, cuerpoCasiVertical] },
	{ id: '021', seccion: 'p', indice: 1, postura: 'a', medidas: [brazosEstirados] },
	{ id: '021', seccion: 'p', indice: 2, postura: 'a', medidas: [plantasAlSuelo] },
	{ id: '021', seccion: 'r', indice: 1, postura: 'b', medidas: [linea3] },
	{ id: '020', seccion: 'p', indice: 1, postura: 'a', medidas: [brazosEstirados] },
	{ id: '020', seccion: 'p', indice: 2, postura: 'a', medidas: [linea4, talonesAlSuelo] },
	{ id: '020', seccion: 'r', indice: 1, postura: 'b', medidas: [linea4] },
	{ id: '022', seccion: 'p', indice: 2, postura: 'a', medidas: [cuerpoHorizontal] },
	{ id: '022', seccion: 'r', indice: 2, postura: 'b', medidas: [linea4] },
	{ id: '030', seccion: 'p', indice: 1, postura: 'ab', medidas: [manosAnchoHombros, manosLibres] },
	{ id: '030', seccion: 'p', indice: 2, postura: 'ab', medidas: [brazosEstirados] },
	{ id: '030', seccion: 'p', indice: 2, postura: 'b', medidas: [plantasAlSuelo] },
	{ id: '030', seccion: 'e', indice: 1, postura: 'ab', medidas: [brazosEstirados] },
	{
		id: '030', seccion: 'r', indice: 1, postura: 'ab',
		medidas: [cuerpoDerecho, piernasRectasFrente, tobillosOrdenados, tobillosCercaCaderas],
	},
	{
		id: '031', seccion: 'p', indice: 0, postura: 'ab',
		medidas: [manosAnchoHombros, manosLibres, brazosEstirados],
	},
	{ id: '031', seccion: 'p', indice: 0, postura: 'b', medidas: [plantasAlSuelo] },
	{
		id: '031', seccion: 'e', indice: 0, postura: 'b',
		medidas: [brazosEstirados, caderaQueSube],
	},
	{
		id: '031', seccion: 'e', indice: 3, postura: 'b',
		medidas: [brazosEstirados, caderaQueSube],
	},
	{
		id: '031', seccion: 'r', indice: 2, postura: 'ab',
		medidas: [
			cuerpoDerecho, piernasRectasFrente, tobillosOrdenados, tobillosCercaCaderas,
			brazosEstirados,
		],
	},
	{
		id: '032', seccion: 'p', indice: 1, postura: 'ab',
		medidas: [
			manosAnchoHombros, manosLibres, piernasRectasFrente, tobillosOrdenados,
			tobillosCercaCaderas,
		],
	},
	{ id: '032', seccion: 'e', indice: 2, postura: 'b', medidas: [brazosEstirados, piernasRectasFrente, tobillosOrdenados] },
	{ id: '041', seccion: 'e', indice: 1, postura: 'b', medidas: [gluteosAlAsiento] },
	{ id: '040', seccion: 'e', indice: 1, postura: 'b', medidas: [musloHorizontal] },
	{ id: '042', seccion: 'e', indice: 0, postura: 'b', medidas: [musloHorizontal] },
	{ id: '043', seccion: 'e', indice: 1, postura: 'b', medidas: [linea4, manosArriba] },
	{ id: '051', seccion: 'e', indice: 0, postura: 'b', medidas: [linea2] },
	{ id: '050', seccion: 'e', indice: 0, postura: 'b', medidas: [linea2Apoyada] },
	{ id: '052', seccion: 'e', indice: 0, postura: 'b', medidas: [linea2] },
	{ id: '052', seccion: 'r', indice: 2, postura: 'b', medidas: [hombrosHorizontales] },
	{ id: '061', seccion: 'p', indice: 1, postura: 'a', medidas: [pieAlEscalon] },
	{ id: '061', seccion: 'e', indice: 0, postura: 'b', medidas: [piernaRecta] },
	{ id: '061', seccion: 'r', indice: 2, postura: 'b', medidas: [cuerpoDerecho] },
	{ id: '060', seccion: 'e', indice: 1, postura: 'b', medidas: [rodillaRecta, rodillaSobreTobillo] },
	{ id: '060', seccion: 'r', indice: 1, postura: 'b', medidas: [cuerpoDerecho] },
	{ id: '062', seccion: 'e', indice: 1, postura: 'b', medidas: [rodillaRecta, rodillaSobreTobillo] },
	{ id: '063', seccion: 'e', indice: 1, postura: 'b', medidas: [musloHorizontal] },
	{ id: '063', seccion: 'r', indice: 1, postura: 'b', medidas: [rodillaSobreTobillo] },
	{ id: '071', seccion: 'p', indice: 0, postura: 'b', medidas: [codoBajoHombro, antebrazosAlSuelo] },
	{ id: '071', seccion: 'p', indice: 1, postura: 'b', medidas: [rodillasAlSuelo] },
	{ id: '071', seccion: 'p', indice: 2, postura: 'b', medidas: [linea3] },
	{ id: '070', seccion: 'p', indice: 0, postura: 'b', medidas: [codoBajoHombro, antebrazosAlSuelo] },
	{ id: '070', seccion: 'p', indice: 2, postura: 'b', medidas: [linea4, cuerpoHorizontal] },
	{ id: '072', seccion: 'e', indice: 0, postura: 'b', medidas: [miembrosEnElAire] },
	{ id: '072', seccion: 'e', indice: 1, postura: 'b', medidas: [espaldaAlSuelo] },
	{ id: '073', seccion: 'e', indice: 0, postura: 'b', medidas: [brazoPiernaLinea] },
	{ id: '073', seccion: 'r', indice: 2, postura: 'b', medidas: [manoNoMasAlta] },
	{ id: '074', seccion: 'p', indice: 2, postura: 'b', medidas: [linea2] },
	{ id: '075', seccion: 'p', indice: 2, postura: 'b', medidas: [linea4] },
];

describe('conformidad de las figuras con su descripción', () => {
	it('cada afirmación visible coincide con el esqueleto dibujado', () => {
		let contador = 0;
		const fallos: string[] = [];
		for (const afirmacion of AFIRMACIONES) {
			const idObjeto = `ej-${afirmacion.id}-`;
			const entrada = catalogo.ejercicios.find((e) => e.id.startsWith(idObjeto));
			expect(entrada, `ejercicio ${afirmacion.id} en el catálogo`).toBeDefined();
			const frase = entrada!.descripcion[CLAVE[afirmacion.seccion]]![afirmacion.indice]!;
			expect(frase, `frase ${afirmacion.seccion}${afirmacion.indice} de ${idObjeto}`).toBeDefined();
			for (const postura of afirmacion.postura === 'ab' ? ['a', 'b'] as const : [afirmacion.postura]) {
				const figura = FIGURAS[entrada!.id]!;
				const z = esqueleto(figura, postura === 'a' ? 0 : 1);
				for (const m of afirmacion.medidas) {
					contador++;
					const valor = m.valor(z, figura);
					if (valor < m.min || valor > m.max) {
						fallos.push(
							`${entrada!.nombre} (${entrada!.id}) | "${frase}" | postura ${postura} | ` +
							`${m.nombre}: ${valor.toFixed(1)} (esperado ${m.min} a ${m.max})`,
						);
					}
				}
			}
		}
		expect(
			fallos,
			`${fallos.length} de ${contador} medidas fallan\n${fallos.join('\n')}`,
		).toEqual([]);
	});

	it('el brazo cercano de la extensión cruzada no entra en la cabeza', () => {
		const z = esqueleto(FIGURAS['ej-073-core-extension-cruzada']!, 1);
		const radio = ESTILO_PERSONAJE.radioCabeza;
		const dentro = z.brazos[0].filter((p) => distancia(p, z.cabeza) < radio);
		expect(dentro, `puntos del brazo cercano dentro de la cabeza: ${JSON.stringify(dentro)}`).toEqual([]);
	});
});
