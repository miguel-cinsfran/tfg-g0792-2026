import { describe, it, expect } from 'vitest';
import { anuncioDeCuenta, segundoDeMitad, restantesParaLector } from './cuenta-hablada';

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

describe('restantesParaLector', () => {
	it('una cuenta larga baja de diez en diez y se queda en diez', () => {
		const vistos = Array.from({ length: 45 }, (_, i) => 45 - i).map((r) => restantesParaLector(45, r, false));
		expect([...new Set(vistos)]).toEqual([45, 40, 30, 20, 10]);
	});

	it('una cuenta de diez o menos se queda en su total', () => {
		for (const total of [5, 10]) {
			const vistos = Array.from({ length: total }, (_, i) => total - i).map((r) =>
				restantesParaLector(total, r, false),
			);
			expect([...new Set(vistos)]).toEqual([total]);
		}
	});

	it('en pausa dice los segundos exactos', () => {
		expect(restantesParaLector(45, 27, true)).toBe(27);
		expect(restantesParaLector(5, 3, true)).toBe(3);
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
