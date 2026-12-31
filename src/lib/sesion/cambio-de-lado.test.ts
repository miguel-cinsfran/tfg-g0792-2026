import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { crearPiloto, type EfectosPiloto, type EstadoPiloto } from './conducir-piloto';
import { trasTerminarLado, trasTerminarConteo } from './cambio-de-lado';
import { decidirPiloto, type EntradaPiloto } from './piloto';
import { armarEntrada, compasDe } from './entrada-piloto';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { CatalogoSchema } from '$lib/catalogo/schema';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import type { TemporizadorPiloto } from './reloj-piloto';

const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;
const ESTOCADA = 'ej-060-uni-zancada-estatica';
const CRUZADA = 'ej-073-core-extension-cruzada';

function relojSimulado() {
	let ahora = 0;
	let siguienteId = 1;
	const programados: { id: number; latido: () => void; ms: number; proximo: number }[] = [];
	const temporizador: TemporizadorPiloto = {
		programar: (latido, ms) => {
			const id = siguienteId++;
			programados.push({ id, latido: latido as () => void, ms, proximo: ahora + ms });
			return id;
		},
		cancelar: (id) => {
			const i = programados.findIndex((p) => p.id === id);
			if (i >= 0) programados.splice(i, 1);
		},
	};
	function avanzar(ms: number): void {
		const fin = ahora + ms;
		for (;;) {
			let sig: (typeof programados)[number] | null = null;
			for (const p of programados) {
				if (sig === null || p.proximo < sig.proximo) sig = p;
			}
			if (sig === null || sig.proximo > fin) break;
			ahora = sig.proximo;
			sig.proximo += sig.ms;
			sig.latido();
		}
		ahora = fin;
	}
	return { temporizador, avanzar, ahora: () => ahora };
}

type Registro = { t: number; e: string };

function montarPiloto() {
	const reloj = relojSimulado();
	const registro: Registro[] = [];
	let ultimoEstado: EstadoPiloto | null = null;
	const registrar = (e: string): void => { registro.push({ t: reloj.ahora(), e }); };
	const efectos: EfectosPiloto = {
		musica: {
			anticipar: () => registrar('musica:anticipar'),
			empezar: (_golpes, compas, nueva) => registrar(`musica:empezar:${JSON.stringify(compas)}:${nueva}`),
			pausar: () => registrar('musica:pausar'),
			libre: () => {},
		},
		sonar: (evento) => registrar(`sonar:${evento}`),
		vibrar: (tipo) => registrar(`vibrar:${tipo}`),
		anunciar: (texto) => registrar(`anunciar:${texto}`),
		avisar: (texto) => registrar(`avisar:${texto}`),
		anunciarPausa: () => registrar('pausa'),
		alEstado: (e) => { ultimoEstado = e; },
		alSostenerTerminado: () => registrar('sostener-terminado'),
		alRitmoTerminado: () => registrar('ritmo-terminado'),
	};
	const piloto = crearPiloto(efectos, reloj.temporizador);
	return { piloto, reloj, registro, estado: () => ultimoEstado };
}

function hablas(registro: Registro[]): [number, string][] {
	return registro
		.filter((r) => r.e.startsWith('anunciar:'))
		.map((r) => [r.t, r.e.slice('anunciar:'.length)]);
}

function base(sobre: Partial<EntradaPiloto> = {}): Omit<EntradaPiloto, 'esPorTiempo'> {
	return {
		modo: 'automatico',
		subvista: 'EJERCICIO',
		vieneDeDescanso: true,
		trasPreparar: false,
		ajustes: { segundosPorRepeticion: 3, segundosDePreparacion: 15 },
		...sobre,
	} as Omit<EntradaPiloto, 'esPorTiempo'>;
}

function entradaRitmo(repeticiones: number, lados?: 'por-serie' | 'por-repeticion'): EntradaPiloto {
	return { ...base({ lados }), esPorTiempo: false, repeticiones };
}

function entradaTiempo(segundos: number, lados?: 'por-serie'): EntradaPiloto {
	return { ...base({ lados }), esPorTiempo: true, segundos };
}

describe('cambio de lado: la secuencia completa', () => {
	beforeAll(() => establecerCatalogo(catalogo));
	afterAll(() => establecerCatalogo([]));

	it('estocada de 2 repeticiones: primer lado, ¡Cambia de lado!, 3 2 1, segundo lado y un solo fin', () => {
		const { piloto, reloj, registro, estado } = montarPiloto();
		piloto.entrar(entradaRitmo(2, 'por-serie'), null);
		expect(estado()?.lado).toBe('primero');
		reloj.avanzar(6_000);

		expect(hablas(registro)).toEqual([
			[0, '¡Empieza!'],
			[3_000, '1, ¡una más!'],
			[6_000, '¡Cambia de lado!'],
		]);
		expect(registro.filter((r) => r.e === 'ritmo-terminado')).toHaveLength(0);
		expect(registro.filter((r) => r.e === 'musica:pausar')).toHaveLength(1);
		expect(estado()).toEqual(expect.objectContaining({ accion: 'cambio', restantes: 5, enPausa: false }));
		expect(registro.filter((r) => r.e === 'vibrar:largo').map((r) => r.t)).toEqual([0, 6_000]);

		reloj.avanzar(1_000);
		expect(registro.filter((r) => r.e === 'musica:anticipar')).toEqual([{ t: 7_000, e: 'musica:anticipar' }]);
		expect(hablas(registro).at(-1)).toEqual([6_000, '¡Cambia de lado!']);

		reloj.avanzar(3_000);
		expect(hablas(registro).slice(3)).toEqual([
			[8_000, '3'], [9_000, '2'], [10_000, '1'],
		]);
		expect(registro.filter((r) => r.e === 'sonar:cuenta-largada').map((r) => r.t))
			.toEqual([8_000, 9_000, 10_000]);
		expect(registro.filter((r) => r.e === 'vibrar:corto').map((r) => r.t))
			.toEqual([8_000, 9_000, 10_000]);

		reloj.avanzar(1_000);
		expect(estado()?.lado).toBe('segundo');
		expect(hablas(registro).slice(6)).toEqual([[11_000, '¡Empieza!']]);
		expect(registro.filter((r) => r.e.startsWith('musica:empezar:'))).toHaveLength(2);
		expect(registro.filter((r) => r.e.startsWith('musica:empezar:'))[1]?.e).toContain(':false');

		reloj.avanzar(6_000);
		expect(hablas(registro).slice(7)).toEqual([[14_000, '1, ¡una más!'], [17_000, '2']]);
		expect(registro.filter((r) => r.e === 'ritmo-terminado')).toEqual([{ t: 17_000, e: 'ritmo-terminado' }]);
		expect(registro.filter((r) => r.e === 'sostener-terminado')).toHaveLength(0);
		expect(estado()).toBeNull();
	});

	it('plancha lateral de 15 s: cambio de 5 s y un solo fin', () => {
		const { piloto, reloj, registro, estado } = montarPiloto();
		piloto.entrar(entradaTiempo(15, 'por-serie'), null);
		reloj.avanzar(15_000);

		expect(hablas(registro)).toEqual([
			[0, '¡Empieza!'], [1_000, '1'], [5_000, 'Faltan 10 segundos'],
			[10_000, '5'], [11_000, '4'], [12_000, '3'], [13_000, '2'], [14_000, '1'],
			[15_000, '¡Cambia de lado!'],
		]);
		expect(registro.filter((r) => r.e === 'sostener-terminado')).toHaveLength(0);
		expect(estado()).toEqual(expect.objectContaining({ accion: 'cambio', restantes: 5 }));

		reloj.avanzar(1_000);
		expect(hablas(registro).slice(9)).toEqual([]);
		expect(registro.filter((r) => r.e === 'musica:anticipar')).toEqual([{ t: 16_000, e: 'musica:anticipar' }]);

		reloj.avanzar(3_000);
		expect(hablas(registro).slice(9)).toEqual([[17_000, '3'], [18_000, '2'], [19_000, '1']]);
		expect(registro.filter((r) => r.e === 'sonar:cuenta-largada').map((r) => r.t))
			.toEqual([17_000, 18_000, 19_000]);

		reloj.avanzar(1_000);
		expect(estado()).toEqual(expect.objectContaining({ accion: 'sostener', restantes: 15, lado: 'segundo' }));
		reloj.avanzar(15_000);
		expect(hablas(registro).slice(12)).toEqual([
			[20_000, '¡Empieza!'], [21_000, '1'], [25_000, 'Faltan 10 segundos'],
			[30_000, '5'], [31_000, '4'], [32_000, '3'], [33_000, '2'], [34_000, '1'],
		]);
		expect(registro.filter((r) => r.e === 'sostener-terminado'))
			.toEqual([{ t: 35_000, e: 'sostener-terminado' }]);
		expect(registro.filter((r) => r.e.startsWith('musica:empezar:'))).toHaveLength(2);
	});

	it('plancha lateral en manual tras tocar Iniciar hace los dos lados', () => {
		const { piloto, reloj, registro } = montarPiloto();
		const entrada: EntradaPiloto = {
			...base({ modo: 'manual', origen: 'iniciar', lados: 'por-serie' }),
			esPorTiempo: true,
			segundos: 15,
		};
		piloto.entrar(entrada, null);
		expect(hablas(registro)).toEqual([[0, '5']]);
		reloj.avanzar(5_000);
		expect(hablas(registro).at(-1)).toEqual([5_000, '¡Empieza!']);
		reloj.avanzar(15_000);
		expect(hablas(registro).at(-1)).toEqual([20_000, '¡Cambia de lado!']);
		expect(registro.filter((r) => r.e === 'sostener-terminado')).toHaveLength(0);
		reloj.avanzar(5_000);
		expect(hablas(registro).at(-1)).toEqual([25_000, '¡Empieza!']);
		reloj.avanzar(15_000);
		expect(registro.filter((r) => r.e === 'sostener-terminado'))
			.toEqual([{ t: 40_000, e: 'sostener-terminado' }]);
	});

	it('las repeticiones en manual no cambian de lado', () => {
		const { piloto, reloj, registro } = montarPiloto();
		const entrada = armarEntrada(
			{ ejercicio_id: ESTOCADA, series: 2, reps_objetivo: 2 },
			{ modo: 'manual', segPorRep: 3, prep: 15 },
			false, 'iniciar',
		);
		expect(decidirPiloto(entrada)).toEqual({ tipo: 'nada' });
		piloto.entrar(entrada, null);
		reloj.avanzar(10_000);
		expect(hablas(registro)).toEqual([]);
		expect(registro.some((r) => r.e === 'anunciar:¡Cambia de lado!')).toBe(false);
	});

	it('extensión cruzada: entra con el doble de segundos y la canción con ese mismo valor', () => {
		const ajustes = { modo: 'automatico' as const, segPorRep: 3, prep: 15 };
		const slot = { ejercicio_id: CRUZADA, series: 2, reps_objetivo: 2 };
		const entrada = armarEntrada(slot, ajustes, true);
		expect(entrada.ajustes.segundosPorRepeticion).toBe(6);
		expect(compasDe(slot, ajustes)).toEqual({ tipo: 'ritmo', segPorRep: 6 });

		const { piloto, reloj, registro } = montarPiloto();
		piloto.entrar(entrada, null);
		expect(registro[0]?.e).toContain('{"tipo":"ritmo","segPorRep":6}');
		reloj.avanzar(6_000);
		expect(hablas(registro)).toEqual([[0, '¡Empieza!'], [6_000, '1, ¡una más!']]);
		reloj.avanzar(6_000);
		expect(hablas(registro)).toEqual([[0, '¡Empieza!'], [6_000, '1, ¡una más!'], [12_000, '2']]);
		expect(registro.filter((r) => r.e === 'ritmo-terminado')).toEqual([{ t: 12_000, e: 'ritmo-terminado' }]);
	});
});

describe('cambio de lado: pausa, omitir y finalizar antes', () => {
	beforeAll(() => establecerCatalogo(catalogo));
	afterAll(() => establecerCatalogo([]));

	it('pausar y reanudar en el segundo lado sigue en el mismo lado', () => {
		const { piloto, reloj, registro, estado } = montarPiloto();
		piloto.entrar(entradaRitmo(2, 'por-serie'), null);
		reloj.avanzar(12_000);
		piloto.pausar();
		reloj.avanzar(20_000);
		expect(estado()).toEqual(expect.objectContaining({ enPausa: true, lado: 'segundo' }));
		piloto.reanudar();
		expect(estado()?.lado).toBe('segundo');
		reloj.avanzar(5_000);
		expect(hablas(registro).slice(-6)).toEqual([
			[32_000, '5'], [33_000, '4'], [34_000, '3'], [35_000, '2'], [36_000, '1'], [37_000, 'Repetición 1'],
		]);
		reloj.avanzar(6_000);
		expect(registro.filter((r) => r.e === 'ritmo-terminado')).toHaveLength(1);
		expect(registro.filter((r) => r.e === 'anunciar:¡Cambia de lado!')).toHaveLength(1);
	});

	it('pausar y reanudar durante el cambio sigue en el cambio y no repite el aviso', () => {
		const { piloto, reloj, registro, estado } = montarPiloto();
		piloto.entrar(entradaRitmo(2, 'por-serie'), null);
		reloj.avanzar(8_000);
		piloto.pausar();
		reloj.avanzar(20_000);
		expect(estado()).toEqual(expect.objectContaining({ accion: 'cambio', restantes: 3, enPausa: true }));
		piloto.reanudar();
		reloj.avanzar(3_000);
		expect(hablas(registro).slice(-3)).toEqual([
			[29_000, '2'], [30_000, '1'], [31_000, '¡Empieza!'],
		]);
		expect(registro.filter((r) => r.e === 'anunciar:¡Cambia de lado!')).toHaveLength(1);
	});

	it('omitir el cambio de 5 s pasa al segundo lado enseguida', () => {
		const { piloto, reloj, registro } = montarPiloto();
		piloto.entrar(entradaRitmo(2, 'por-serie'), null);
		reloj.avanzar(7_000);
		piloto.omitirPreparacion();
		expect(hablas(registro).slice(-1)).toEqual([[7_000, '¡Empieza!']]);
		reloj.avanzar(6_000);
		expect(registro.filter((r) => r.e === 'ritmo-terminado')).toHaveLength(1);
	});

	it('omitir el cambio de la plancha pasa al segundo lado enseguida', () => {
		const { piloto, reloj, registro } = montarPiloto();
		piloto.entrar(entradaTiempo(15, 'por-serie'), null);
		reloj.avanzar(17_000);
		piloto.omitirPreparacion();
		expect(hablas(registro).slice(-1)).toEqual([[17_000, '¡Empieza!']]);
		reloj.avanzar(15_000);
		expect(registro.filter((r) => r.e === 'sostener-terminado'))
			.toEqual([{ t: 32_000, e: 'sostener-terminado' }]);
	});

	it('finalizar antes registra lo del último lado con trabajo, nunca la suma', () => {
		const casos = [
			{ nombre: 'primer lado', repeticiones: 2, hasta: 3_000, esperado: 1 },
			{ nombre: 'cambio', repeticiones: 2, hasta: 8_000, esperado: 2 },
			{ nombre: 'segundo lado sin trabajo', repeticiones: 2, hasta: 11_000, esperado: 2 },
			{ nombre: 'segundo lado con 3', repeticiones: 4, hasta: 26_000, esperado: 3 },
		];
		for (const caso of casos) {
			const { piloto, reloj } = montarPiloto();
			piloto.entrar(entradaRitmo(caso.repeticiones, 'por-serie'), null);
			reloj.avanzar(caso.hasta);
			expect(piloto.cantidadAlFinalizar(), caso.nombre).toBe(caso.esperado);
		}
	});

	it('finalizar en el primer lado con cero registra cero', () => {
		const { piloto } = montarPiloto();
		piloto.entrar(entradaTiempo(15, 'por-serie'), null);
		expect(piloto.cantidadAlFinalizar()).toBe(0);
	});
});

describe('cambio de lado: decisiones puras', () => {
	it('el cambio dura 5 en todos los ejercicios por serie y solo tras el primer lado', () => {
		expect(trasTerminarLado('por-serie', 'primero')).toEqual({ tipo: 'cambio', segundos: 5 });
		expect(trasTerminarLado('por-serie', 'segundo')).toEqual({ tipo: 'fin' });
		expect(trasTerminarLado(undefined, 'primero')).toEqual({ tipo: 'fin' });
		expect(trasTerminarLado('por-repeticion', 'primero')).toEqual({ tipo: 'fin' });
	});

	it('tras la cuenta del cambio toca el segundo lado', () => {
		expect(trasTerminarConteo('cambio', 'segundo')).toBe('segundo');
		expect(trasTerminarConteo('preparar', 'primero')).toBe('primero');
	});
});
