import { describe, it, expect } from 'vitest';
import { anuncioDeCuenta, duracionHablada, fraseQueCabe, segundoDeMitad, textoParaLector } from './cuenta-hablada';
import { avisoDelDescanso, type DatosSiguiente } from './anuncios-de-serie';

describe('anuncioDeCuenta: cuenta de un descanso o un sostener', () => {
	it('sostener de 45 s: dice "Faltan 10 segundos" y después 5 a 1 como número', () => {
		const dichos = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((r) => anuncioDeCuenta(45, r, { soloFinal: false }));
		expect(dichos).toEqual([
			'Faltan 10 segundos',
			null,
			null,
			null,
			null,
			'5',
			'4',
			'3',
			'2',
			'1',
		]);
	});

	it('sostener de 8 s: no dice el 10 y dice 5 a 1', () => {
		const dichos = [7, 6, 5, 4, 3, 2, 1].map((r) => anuncioDeCuenta(8, r, { soloFinal: false }));
		expect(dichos).toEqual([null, null, '5', '4', '3', '2', '1']);
	});

	it('un hito no se dice si cae a menos de cinco segundos del final', () => {
		expect(anuncioDeCuenta(12, 10, { soloFinal: false })).toBeNull();
		expect(anuncioDeCuenta(14, 10, { soloFinal: false })).toBeNull();
		expect(anuncioDeCuenta(15, 10, { soloFinal: false })).toBe('Faltan 10 segundos');
	});

	it('descanso de 2 min 30 s: los hitos de hoy y 5 a 1', () => {
		expect(anuncioDeCuenta(150, 120, { soloFinal: false })).toBe('Faltan 2 minutos');
		expect(anuncioDeCuenta(150, 90, { soloFinal: false })).toBe('Falta 1 minuto 30 segundos');
		expect(anuncioDeCuenta(150, 60, { soloFinal: false })).toBe('Falta 1 minuto');
		expect(anuncioDeCuenta(150, 30, { soloFinal: false })).toBe('Faltan 30 segundos');
		expect(anuncioDeCuenta(150, 10, { soloFinal: false })).toBe('Faltan 10 segundos');
		expect(anuncioDeCuenta(150, 5, { soloFinal: false })).toBe('5');
		expect(anuncioDeCuenta(150, 1, { soloFinal: false })).toBe('1');
	});
});

describe('anuncioDeCuenta: cuenta de una preparación (soloFinal)', () => {
	it('preparación de 15 s: solo 5 a 1, sin hitos', () => {
		const dichos = Array.from({ length: 15 }, (_, i) => 14 - i).map((r) =>
			anuncioDeCuenta(15, r, { soloFinal: true }),
		);
		expect(dichos.filter((t) => t !== null)).toEqual(['5', '4', '3', '2', '1']);
		expect(anuncioDeCuenta(15, 10, { soloFinal: true })).toBeNull();
	});

	it('preparación de 5 s: dice 4 a 1', () => {
		const dichos = [4, 3, 2, 1, 0].map((r) => anuncioDeCuenta(5, r, { soloFinal: true }));
		expect(dichos).toEqual(['4', '3', '2', '1', null]);
	});

	it('preparación de 10 s: dice 3 a 1 para no cortar el aviso inicial', () => {
		const dichos = [5, 4, 3, 2, 1, 0].map((r) => anuncioDeCuenta(10, r, { soloFinal: true }));
		expect(dichos).toEqual([null, null, '3', '2', '1', null]);
		expect(anuncioDeCuenta(10, 5, { soloFinal: false })).toBe('5');
	});
});

describe('anuncioDeCuenta: propiedades de la cuenta', () => {
	for (const total of [6, 10, 11, 30, 61, 90, 150]) {
		it(`total ${total}: un anuncio por segundo, ninguno en o por encima del total, y en orden descendente`, () => {
			for (const soloFinal of [false, true]) {
				const anunciados: { r: number; texto: string }[] = [];
				for (let r = total; r >= 0; r--) {
					const texto = anuncioDeCuenta(total, r, { soloFinal });
					if (texto !== null) anunciados.push({ r, texto });
				}
				const restantes = anunciados.map((a) => a.r);
				expect(restantes.every((r) => r < total)).toBe(true);
				expect(restantes).toEqual([...restantes].sort((a, b) => b - a));
				expect(new Set(restantes).size).toBe(restantes.length);
				const textos = anunciados.map((a) => a.texto);
				expect(new Set(textos).size).toBe(textos.length);
			}
		});
	}
});

describe('textoParaLector', () => {
	const SIGUIENTE: DatosSiguiente = {
		nombre: 'Flexiones', serie: 2, total: 3, cantidad: 10, unidad: 'repeticiones',
	};

	function segundosDe(texto: string): number {
		const minutos = texto.match(/(\d+) minutos?/);
		const segundos = texto.match(/(\d+) segundos?/);
		return (minutos ? Number(minutos[1]) * 60 : 0) + (segundos ? Number(segundos[1]) : 0);
	}

	for (const total of [10, 20, 30, 35, 45, 60, 90, 150]) {
		it(`total ${total}: el texto no cambia en ningún segundo con aviso`, () => {
			for (const siguiente of [SIGUIENTE, null]) {
				for (let restantes = total - 1; restantes >= 1; restantes--) {
					const corridos = total - restantes;
					if (avisoDelDescanso(total, restantes, corridos, siguiente) === null) continue;
					const texto = textoParaLector('Descanso', total, restantes, false);
					const anterior = textoParaLector('Descanso', total, restantes + 1, false);
					expect(texto, `total ${total}, restantes ${restantes}`).toBe(anterior);
					if (texto.includes('menos de ')) {
						expect(segundosDe(texto), `total ${total}, restantes ${restantes}`).toBeGreaterThanOrEqual(30);
					}
				}
			}
		});
	}

	it('nunca dice menos tiempo del que falta y «menos de» siempre da un límite mayor', () => {
		for (const total of [10, 20, 30, 35, 45, 60, 90, 150]) {
			for (let restantes = total; restantes >= 0; restantes--) {
				const texto = textoParaLector('Descanso', total, restantes, false);
				const segundos = segundosDe(texto);
				expect(segundos, `total ${total}, restantes ${restantes}`).toBeGreaterThanOrEqual(restantes);
				if (texto.includes('menos de ')) {
					expect(segundos, `total ${total}, restantes ${restantes}`).toBeGreaterThan(restantes);
				}
			}
		}
	});

	it('el texto cambia solo al faltar 49, 39 y 29, o 39 y 29, y no cambia con 30 o menos', () => {
		const cambios = (total: number): number[] => {
			const vistos: string[] = [];
			const enQueSegundo: number[] = [];
			for (let restantes = total; restantes >= 0; restantes--) {
				const texto = textoParaLector('Descanso', total, restantes, false);
				if (vistos[vistos.length - 1] !== texto) {
					vistos.push(texto);
					enQueSegundo.push(restantes);
				}
			}
			return enQueSegundo;
		};
		expect(cambios(60)).toEqual([60, 49, 39, 29]);
		expect(cambios(45)).toEqual([45, 39, 29]);
		expect(cambios(35)).toEqual([35, 29]);
		expect(cambios(30)).toEqual([30]);
		expect(cambios(20)).toEqual([20]);
		expect(cambios(10)).toEqual([10]);
		expect(textoParaLector('Descanso', 35, 35, false)).toBe('Descanso: 35 segundos');
		expect(textoParaLector('Descanso', 35, 29, false)).toBe('Descanso: menos de 30 segundos');
	});

	it('en pausa dice los segundos exactos, incluso al llegar a cero', () => {
		expect(textoParaLector('Descanso', 45, 27, true)).toBe('Descanso: 27 segundos');
		expect(textoParaLector('Descanso', 45, 0, true)).toBe('Descanso: 0 segundos');
		expect(textoParaLector('Descanso', 5, 3, true)).toBe('Descanso: 3 segundos');
	});

	it('la misma regla vale para la preparación y el sostener, con su etiqueta', () => {
		expect(textoParaLector('Preparación', 45, 30, false)).toBe('Preparación: menos de 40 segundos');
		expect(textoParaLector('Preparación', 45, 29, false)).toBe('Preparación: menos de 30 segundos');
		expect(textoParaLector('Sosteniendo', 45, 20, false)).toBe('Sosteniendo: menos de 30 segundos');
		expect(textoParaLector('Sosteniendo', 45, 10, false)).toBe('Sosteniendo: menos de 30 segundos');
		expect(textoParaLector('Sosteniendo', 45, 5, false)).toBe('Sosteniendo: menos de 30 segundos');
		expect(textoParaLector('Sosteniendo', 45, 27, true)).toBe('Sosteniendo: 27 segundos');
	});
});

describe('duracionHablada y fraseQueCabe', () => {
	const medido: [string, number][] = [
		['¡Empieza!', 537],
		['4', 370], ['4, ¡una más!', 1248],
		['14', 472], ['14, ¡una más!', 1385],
		['17', 676], ['17, ¡una más!', 1579],
		['23', 649], ['23, ¡una más!', 1511],
		['Faltan 10 segundos. Ponte en posición.', 3046],
		['Faltan 20 segundos. Después, serie 2 de 3, 10 repeticiones.', 5407],
		['Faltan 20 segundos. Después, serie 3 de 4, 45 segundos.', 5891],
		['Serie 1 de 3 completada. Descansa 1 minuto.', 3364],
		['¡Sesión completada! 14 de 14 series en 32 minutos.', 4522],
		['Ahora, Flexiones con rodillas apoyadas. 3 series de 12 repeticiones. Empieza en 15 segundos.', 7640],
	];

	it('cada dígito cuenta como seis letras a 80 ms y no se queda corta', () => {
		expect(duracionHablada('1')).toBe(480);
		for (const [texto, ms] of medido) {
			expect(duracionHablada(texto)).toBeGreaterThanOrEqual(ms);
		}
	});

	it('elige la primera opción que cabe; si ninguna cabe, la última', () => {
		const opciones = [
			'Sentadilla, 3 series de 10 repeticiones. Se inicia en 15 segundos.',
			'Sentadilla, 3 series de 10 repeticiones.',
			'Sentadilla, 10 repeticiones.',
		];
		expect(fraseQueCabe(opciones, 10_000)).toBe(opciones[0]);
		expect(fraseQueCabe(opciones, 5_000)).toBe(opciones[1]);
		expect(fraseQueCabe(opciones, 300)).toBe(opciones[2]);
	});
});

describe('segundoDeMitad', () => {
	it('redondea hacia abajo y solo desde 10 segundos', () => {
		expect(segundoDeMitad(8)).toBeNull();
		expect(segundoDeMitad(9)).toBeNull();
		expect(segundoDeMitad(10)).toBe(5);
		expect(segundoDeMitad(11)).toBe(5);
		expect(segundoDeMitad(45)).toBe(22);
	});
});
