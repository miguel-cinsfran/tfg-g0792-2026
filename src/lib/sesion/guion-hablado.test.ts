// Propiedades del guion hablado de la sesión: el conductor y la función del
// descanso corren de verdad con el reloj falso de vitest. La prueba no
// reescribe ninguna regla: solo observa cuándo se dice cada frase y con qué
// duración, según duracionHablada.

import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import * as fc from 'fast-check';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { establecerCatalogo } from '$lib/catalogo/estado';
import { crearPiloto, type EfectosPiloto } from '$lib/sesion/conducir-piloto';
import { armarEntrada, opcionesDePreparacion } from '$lib/sesion/entrada-piloto';
import { avisoDelDescanso, type DatosSiguiente } from '$lib/sesion/anuncios-de-serie';
import { duracionHablada } from '$lib/sesion/cuenta-hablada';
import { grupoDePatron } from '$lib/motor/evaluacion';
import { formatearCantidad } from '$lib/mensajes/formato';
import type { EntradaPiloto } from '$lib/sesion/piloto';
import type { EjercicioValidado } from '$lib/catalogo/schema';

type Habla = { texto: string; inicio: number; fin: number };

const ejercicios = catalogoRaw.ejercicios as unknown as EjercicioValidado[];

// El descanso entre ejercicios corre con pares del mismo grupo del catálogo.
const paresMismoGrupo = ejercicios.flatMap((actual) =>
	ejercicios
		.filter((siguiente) =>
			siguiente.id !== actual.id &&
			grupoDePatron(siguiente.patron) === grupoDePatron(actual.patron))
		.map((siguiente) => [actual, siguiente] as const),
);

const arbCaso = fc.record({
	preparacion: fc.integer({ min: 2, max: 12 }).map((n) => n * 5),
	segPorRep: fc.integer({ min: 2, max: 16 }).map((n) => n / 2),
	repeticiones: fc.integer({ min: 1, max: 30 }),
	sostener: fc.integer({ min: 6, max: 120 }),
	descanso: fc.integer({ min: 20, max: 300 }),
	pares: fc.constantFrom(...paresMismoGrupo),
	series: fc.integer({ min: 1, max: 4 }),
	modo: fc.constantFrom('automatico', 'manual') as fc.Arbitrary<'automatico' | 'manual'>,
});

function datosDe(ejercicio: EjercicioValidado, series: number): DatosSiguiente {
	const unidad = ejercicio.medido_en === 'segundos' ? 'segundos' : 'repeticiones';
	return {
		nombre: ejercicio.nombre,
		serie: 1,
		total: series,
		cantidad: ejercicio.reps_iniciales,
		unidad,
	};
}

function numerosDelRitmo(hablas: Habla[], desde: number, hasta: number): number[] {
	return hablas
		.filter((h) => h.inicio >= desde && h.inicio <= hasta)
		.map((h) => /^(\d+)(?:, ¡una más!)?$/.exec(h.texto))
		.filter((m): m is RegExpExecArray => m !== null)
		.map((m) => Number(m[1]));
}

describe('guion hablado de la sesión', () => {
	beforeAll(() => establecerCatalogo(ejercicios));
	afterAll(() => establecerCatalogo([]));

	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('ninguna frase se pisa, cada serie arranca una vez y el ritmo cuenta lo hecho', () => {
		let primerFallo: unknown;
		fc.assert(
			fc.property(arbCaso, (caso) => {
				try {
				const hablas: Habla[] = [];
				const largadas: number[] = [];
				const ejercicio = caso.pares[0];
				const datos = datosDe(ejercicio, caso.series);
				const datosSiguientes = datosDe(caso.pares[1], 1);
				const porTiempo = datos.unidad === 'segundos';
				const cantidad = porTiempo ? caso.sostener : caso.repeticiones;
				const registrar = (texto: string): void => {
					const inicio = Date.now();
					hablas.push({ texto, inicio, fin: inicio + duracionHablada(texto) });
				};
				const efectos: EfectosPiloto = {
					musica: {
						anticipar: () => {},
						empezar: () => { largadas.push(Date.now()); },
						pausar: () => {},
						libre: () => {},
					},
					sonar: () => {},
					vibrar: () => {},
					anunciar: registrar,
					avisar: registrar,
					anunciarPausa: () => {},
					alEstado: () => {},
					alSostenerTerminado: () => {},
					alRitmoTerminado: () => {},
				};
				const piloto = crearPiloto(efectos);
				const opciones = [
					`${datos.nombre}, ${caso.series} series de ${formatearCantidad(cantidad, datos.unidad)}. Se inicia en ${caso.preparacion} segundos.`,
					`${datos.nombre}, ${caso.series} series de ${formatearCantidad(cantidad, datos.unidad)}.`,
					`${datos.nombre}, ${formatearCantidad(cantidad, datos.unidad)}.`,
					`${datos.nombre}.`,
				];
				const entrada = (vieneDeDescanso: boolean): EntradaPiloto => ({
					modo: caso.modo,
					subvista: 'EJERCICIO',
					vieneDeDescanso,
					trasPreparar: false,
					ajustes: { segundosPorRepeticion: caso.segPorRep, segundosDePreparacion: caso.preparacion },
					...(porTiempo
						? { esPorTiempo: true as const, segundos: cantidad }
						: { esPorTiempo: false as const, repeticiones: cantidad }),
				});
				const avanzar = (ms: number): void => {
					vi.advanceTimersByTime(ms);
				};

				const series = 2;
				for (let s = 0; s < series; s++) {
					if (caso.modo === 'automatico') {
						piloto.entrar(entrada(s > 0), opciones);
						avanzar(caso.preparacion * 1000);
						avanzar(cantidad * caso.segPorRep * 1000 + 1000);
						piloto.detener();
					}
					// Descanso real, segundo a segundo, con la función pura.
					for (let corridos = 1; corridos <= caso.descanso; corridos++) {
						avanzar(1000);
						const texto = avisoDelDescanso(
							caso.descanso, caso.descanso - corridos, corridos, datosSiguientes, true,
						);
						if (texto !== null) registrar(texto);
					}
				}

				const fallos: string[] = [];
				// Ninguna frase empieza antes de que termine la anterior.
				// Los números de la cuenta regresiva pueden solaparse entre sí.
				const esDeCuenta = (texto: string): boolean => /^[1-5]$/.test(texto);
				for (let i = 1; i < hablas.length; i++) {
					if (esDeCuenta(hablas[i].texto) && esDeCuenta(hablas[i - 1].texto)) continue;
					if (hablas[i].inicio < hablas[i - 1].fin) {
						fallos.push(`se pisan "${hablas[i - 1].texto}" y "${hablas[i].texto}"`);
					}
				}

				if (caso.modo === 'automatico') {
					// Exactamente un «¡Empieza!» por serie, en el instante de su largada.
					const empiezas = hablas.filter((h) => h.texto === '¡Empieza!');
					if (empiezas.length !== series || empiezas.some((e) => !largadas.includes(e.inicio))) {
						fallos.push(`Empiezas: ${empiezas.length}, largadas: ${largadas.join(',')}`);
					}
					if (!porTiempo) {
						// Los números son 1 a N, uno por repetición, y el último
						// cae cuando termina la serie.
						const duracionAccion = caso.repeticiones * caso.segPorRep * 1000;
						const porSerie = empiezas.flatMap((e) =>
							numerosDelRitmo(hablas, e.inicio, e.inicio + duracionAccion),
						);
						const esperado = Array.from({ length: series }, () =>
							Array.from({ length: caso.repeticiones }, (_, i) => i + 1),
						).flat();
						if (JSON.stringify(porSerie) !== JSON.stringify(esperado)) {
							fallos.push(`números: ${porSerie.join(',')}`);
						}
					}
				}

				// Todo descanso de 50 s o más dice lo que sigue una sola vez.
				const loQueSigue = hablas.filter((h) => h.texto.startsWith('Faltan 20 segundos.'));
				if (loQueSigue.length !== (caso.descanso >= 50 ? series : 0)) {
					fallos.push(`lo que sigue: ${loQueSigue.length}`);
				}
				if (fallos.length > 0 && primerFallo === undefined) {
					primerFallo = `${fallos.join('; ')} | ${JSON.stringify(hablas.map((h) => [h.texto, h.inicio]))}`;
				}
				} catch (error) {
					if (primerFallo === undefined) primerFallo = error;
				}
				return true;
			}),
			{ seed: 154, numRuns: 300 },
		);
		expect(primerFallo).toBeUndefined();
	});

	it('ninguna frase nueva pisa a la siguiente en los nueve ejercicios de dos lados', () => {
		const ajustes = { modo: 'automatico' as const, segPorRep: 3, prep: 10 };
		const fallos: string[] = [];
		for (const ejercicio of ejercicios.filter((e) => e.lados !== undefined)) {
			vi.clearAllTimers();
			const hablas: Habla[] = [];
			const registrar = (texto: string): void => {
				const inicio = Date.now();
				hablas.push({ texto, inicio, fin: inicio + duracionHablada(texto) });
			};
			const efectos: EfectosPiloto = {
				musica: { anticipar: () => {}, empezar: () => {}, pausar: () => {}, libre: () => {} },
				sonar: () => {},
				vibrar: () => {},
				anunciar: registrar,
				avisar: registrar,
				anunciarPausa: () => {},
				alEstado: () => {},
				alSostenerTerminado: () => {},
				alRitmoTerminado: () => {},
			};
			const piloto = crearPiloto(efectos);
			const slot = {
				ejercicio_id: ejercicio.id,
				series: 2,
				reps_objetivo: ejercicio.medido_en === 'segundos' ? 15 : 2,
			};
			const opciones = opcionesDePreparacion(slot, ajustes, false, null, true);
			piloto.entrar(armarEntrada(slot, ajustes, false), opciones);
			vi.advanceTimersByTime(60_000);
			piloto.detener();

			const esDeCuenta = (texto: string): boolean => /^[1-5]$/.test(texto);
			for (let i = 1; i < hablas.length; i++) {
				if (esDeCuenta(hablas[i].texto) && esDeCuenta(hablas[i - 1].texto)) continue;
				if (hablas[i].inicio < hablas[i - 1].fin) {
					fallos.push(`${ejercicio.id}: "${hablas[i - 1].texto}" y "${hablas[i].texto}"`);
				}
			}
			const cambios = hablas.filter((h) => h.texto === '¡Cambia de lado!');
			const esperados = ejercicio.lados === 'por-serie' ? 1 : 0;
			if (cambios.length !== esperados) {
				fallos.push(`${ejercicio.id}: ${cambios.length} avisos de cambio`);
			}
			if (ejercicio.lados === 'por-repeticion' &&
				!opciones.some((o) => o.includes('¡Dos lados por repetición!'))) {
				fallos.push(`${ejercicio.id}: falta el aviso de la extensión cruzada`);
			}
		}
		expect(fallos).toEqual([]);
	});
});
