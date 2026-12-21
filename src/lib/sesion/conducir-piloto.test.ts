import { describe, it, expect, vi } from 'vitest';
import { crearPiloto, type EfectosPiloto, type EstadoPiloto } from './conducir-piloto';
import type { TemporizadorPiloto } from './reloj-piloto';
import type { EntradaPiloto } from './piloto';
import type { ModoSesion } from './ajustes-sesion';

// Reloj a mano: cada latido se dispara al avanzar el tiempo simulado.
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
	const registrar = (e: string): void => {
		registro.push({ t: reloj.ahora(), e });
	};
	const efectos: EfectosPiloto = {
		musica: {
			anticipar: () => {}, empezar: () => {}, bajar: () => {}, subir: () => {}, libre: () => {},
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

// Textos anunciados, en el orden en que salieron.
function anuncios(registro: Registro[]): string[] {
	return registro
		.filter((r) => r.e.startsWith('anunciar:'))
		.map((r) => r.e.slice('anunciar:'.length));
}

function instantes(registro: Registro[], e: string): number[] {
	return registro.filter((r) => r.e === e).map((r) => r.t);
}

function entradaTiempo(
	segundos: number,
	opciones: { modo?: ModoSesion; vieneDeDescanso?: boolean; preparacion?: number } = {},
): EntradaPiloto {
	return {
		modo: opciones.modo ?? 'automatico',
		subvista: 'EJERCICIO',
		vieneDeDescanso: opciones.vieneDeDescanso ?? false,
		trasPreparar: false,
		ajustes: { segundosPorRepeticion: 2, segundosDePreparacion: opciones.preparacion ?? 15 },
		esPorTiempo: true,
		segundos,
	};
}

// Un ejercicio por tiempo en automático: el piloto prepara y luego
// sostiene, así la cuenta de la preparación queda sola hasta que termina.
function entradaPreparacion(preparacion: number): EntradaPiloto {
	return {
		modo: 'automatico',
		subvista: 'EJERCICIO',
		vieneDeDescanso: false,
		trasPreparar: false,
		ajustes: { segundosPorRepeticion: 2, segundosDePreparacion: preparacion },
		esPorTiempo: true,
		segundos: 30,
	};
}

function entradaRitmo(repeticiones: number, segundosPorRepeticion: number): EntradaPiloto {
	return {
		modo: 'automatico',
		subvista: 'EJERCICIO',
		vieneDeDescanso: true,
		trasPreparar: false,
		ajustes: { segundosPorRepeticion, segundosDePreparacion: 15 },
		esPorTiempo: false,
		repeticiones,
	};
}

describe('piloto: la cuenta de la preparación', () => {
	for (const preparacion of [15, 5]) {
		it(`preparación de ${preparacion} s: anuncia solo 5 a 1 (sin hitos) y suena los tres últimos`, () => {
			const { piloto, reloj, registro } = montarPiloto();
			piloto.entrar(entradaPreparacion(preparacion), null);
			reloj.avanzar(preparacion * 1000);

			const desde = Math.min(preparacion - 1, 5);
			const esperado = Array.from({ length: desde }, (_, i) => String(desde - i));
			expect(anuncios(registro)).toEqual([...esperado, '¡Empieza!']);
			expect(instantes(registro, 'sonar:cuenta-largada')).toHaveLength(3);
		});
	}
});

describe('piloto: el aviso de la preparación va por avisar', () => {
	it('con texto de preparación avisa por avisar a los 1,5 s y no por la cuenta', async () => {
		vi.useFakeTimers();
		try {
			const { piloto, registro } = montarPiloto();
			piloto.entrar(entradaPreparacion(15), ['Terminaste X. Sigue con Y.']);
			expect(registro.filter((r) => r.e.startsWith('avisar:'))).toHaveLength(0);

			await vi.advanceTimersByTimeAsync(1500);
			expect(registro.filter((r) => r.e === 'avisar:Terminaste X. Sigue con Y.')).toHaveLength(1);
			expect(anuncios(registro)).toEqual([]);
		} finally {
			vi.useRealTimers();
		}
	});

	it('una entrada nueva descarta el aviso que estaba pendiente', async () => {
		vi.useFakeTimers();
		try {
			const { piloto, registro } = montarPiloto();
			piloto.entrar(entradaPreparacion(15), ['Primero']);
			await vi.advanceTimersByTimeAsync(800);
			piloto.entrar(entradaPreparacion(15), ['Segundo']);
			await vi.advanceTimersByTimeAsync(1600);

			expect(registro.filter((r) => r.e.startsWith('avisar:'))).toEqual([
				{ t: 0, e: 'avisar:Segundo' },
			]);
		} finally {
			vi.useRealTimers();
		}
	});
});

describe('piloto: el ejercicio por tiempo anuncia su cuenta y la mitad', () => {
	it('sostener de 45 s: dice "Faltan 10 segundos", 5 a 1, y suena la mitad a los 22', () => {
		const { piloto, reloj, registro } = montarPiloto();
		piloto.entrar(entradaTiempo(45, { vieneDeDescanso: true }), null);
		reloj.avanzar(45_000);

		expect(anuncios(registro)).toEqual(['¡Empieza!', '1', 'Faltan 10 segundos', '5', '4', '3', '2', '1']);
		// A los 23 s de la cuenta quedan 22.
		expect(instantes(registro, 'sonar:mitad-tiempo')).toEqual([23_000]);
	});

	it('sostener de 8 s: no dice el 10, dice 5 a 1 y no suena la mitad', () => {
		const { piloto, reloj, registro } = montarPiloto();
		piloto.entrar(entradaTiempo(8, { vieneDeDescanso: true }), null);
		reloj.avanzar(8_000);

		expect(anuncios(registro)).toEqual(['¡Empieza!', '1', '5', '4', '3', '2', '1']);
		expect(instantes(registro, 'sonar:mitad-tiempo')).toEqual([]);
	});
});

describe('piloto: el primer segundo del ejercicio por tiempo', () => {
	it('un sostén dice "1" a los 1000 ms de "¡Empieza!", en automático y en manual', () => {
		const entradas: EntradaPiloto[] = [
			entradaTiempo(20, { vieneDeDescanso: true }),
			{ ...entradaTiempo(20, { modo: 'manual' }), origen: 'iniciar', trasPreparar: true },
		];
		for (const entrada of entradas) {
			const { piloto, reloj, registro } = montarPiloto();
			piloto.entrar(entrada, null);
			expect(anuncios(registro)).toEqual(['¡Empieza!']);
			reloj.avanzar(1_000);
			expect(anuncios(registro)).toEqual(['¡Empieza!', '1']);
			expect(instantes(registro, 'anunciar:1')).toEqual([1_000]);
		}
	});

	it('si en el primer segundo toca otro aviso se dice ese; el hito del 10 ya no cae ahí', () => {
		const corto = montarPiloto();
		corto.piloto.entrar(entradaTiempo(6, { vieneDeDescanso: true }), null);
		corto.reloj.avanzar(1_000);
		expect(anuncios(corto.registro)).toEqual(['¡Empieza!', '5']);
		expect(corto.registro.filter((r) => r.e === 'anunciar:1')).toHaveLength(0);

		const medio = montarPiloto();
		medio.piloto.entrar(entradaTiempo(15, { vieneDeDescanso: true }), null);
		medio.reloj.avanzar(1_000);
		expect(anuncios(medio.registro)).toEqual(['¡Empieza!', '1']);
		expect(medio.registro.filter((r) => r.e === 'anunciar:1')).toHaveLength(1);
	});

	it('al reanudar un sostén empezado no se repite el "1"', () => {
		const { piloto, reloj, registro } = montarPiloto();
		piloto.entrar(entradaTiempo(20, { vieneDeDescanso: true }), null);
		reloj.avanzar(8_000);
		piloto.pausar();
		const desde = registro.length;
		piloto.reanudar();
		reloj.avanzar(5_000);
		expect(anuncios(registro.slice(desde))).toEqual(['5', '4', '3', '2', '1', '¡Empieza!']);
		reloj.avanzar(1_000);
		expect(anuncios(registro.slice(desde))).toEqual(['5', '4', '3', '2', '1', '¡Empieza!']);
	});
});

describe('piloto: cada repetición del ritmo anuncia su número', () => {
	for (const [repeticiones, segundosPorRepeticion] of [
		[6, 2],
		[3, 1],
	] as const) {
		it(`${repeticiones} repeticiones de ${segundosPorRepeticion} s: "1" a "${repeticiones}"`, () => {
			const { piloto, reloj, registro } = montarPiloto();
			piloto.entrar(entradaRitmo(repeticiones, segundosPorRepeticion), null);
			reloj.avanzar(repeticiones * segundosPorRepeticion * 1000);

			const numeros = Array.from({ length: repeticiones }, (_, i) =>
				i === repeticiones - 2 && segundosPorRepeticion >= 2
					? `${i + 1}, ¡una más!`
					: String(i + 1),
			);
			expect(anuncios(registro)).toEqual(['¡Empieza!', ...numeros]);
		});
	}
});

describe('piloto: la pausa no anuncia la cuenta y la reanudación sigue', () => {
	it('preparación de 15 s: pausa a los 7 s, no anuncia en pausa y sigue 5 a 1 sin saltear', () => {
		const { piloto, reloj, registro } = montarPiloto();
		piloto.entrar(entradaPreparacion(15), null);
		reloj.avanzar(7_000);
		piloto.pausar();
		reloj.avanzar(20_000);
		expect(anuncios(registro)).toEqual([]);

		piloto.reanudar();
		reloj.avanzar(8_000);
		expect(anuncios(registro)).toEqual(['5', '4', '3', '2', '1', '¡Empieza!']);
		expect(registro.filter((r) => r.e.startsWith('anunciar:')).every((r) => r.t >= 27_000)).toBe(true);
	});

	it('sostener de 45 s: pausa a los 5 s, no anuncia en pausa y sigue con el 10 y la mitad', () => {
		const { piloto, reloj, registro } = montarPiloto();
		piloto.entrar(entradaTiempo(45, { vieneDeDescanso: true }), null);
		reloj.avanzar(5_000);
		piloto.pausar();
		reloj.avanzar(20_000);
		expect(anuncios(registro)).toEqual(['¡Empieza!', '1']);
		expect(instantes(registro, 'sonar:mitad-tiempo')).toEqual([]);

		piloto.reanudar();
		reloj.avanzar(45_000);
		expect(anuncios(registro)).toEqual([
			'¡Empieza!', '1', '5', '4', '3', '2', '1', '¡Empieza!', 'Faltan 10 segundos', '5', '4', '3', '2', '1',
		]);
		expect(instantes(registro, 'sonar:mitad-tiempo')).toHaveLength(1);
	});
});

describe('piloto: lo que se conserva al reanudar', () => {
	it('un sostén de 20 pausado a los 8 sigue con 12 y registra 8', () => {
		const { piloto, reloj, estado } = montarPiloto();
		piloto.entrar(entradaTiempo(20, { vieneDeDescanso: true }), null);
		reloj.avanzar(8_000);
		piloto.pausar();
		piloto.reanudar();
		reloj.avanzar(5_000);

		expect(estado()).toEqual(expect.objectContaining({ restantes: 12 }));
		expect(piloto.cantidadAlFinalizar()).toBe(8);
	});

	it('reanudar la repetición 14 dice solo Empieza si el ritmo es corto', () => {
		for (const [segundos, esperado] of [[1, '¡Empieza!'], [3, 'Repetición 14']] as const) {
			const { piloto, reloj, registro } = montarPiloto();
			piloto.entrar(entradaRitmo(15, segundos), null);
			reloj.avanzar(13 * segundos * 1000 + 100);
			piloto.pausar();
			const desde = registro.length;
			piloto.reanudar();
			reloj.avanzar(5_000);

			expect(anuncios(registro.slice(desde))).toEqual(['5', '4', '3', '2', '1', esperado]);
		}
	});

	it('un ritmo de 4 s por repetición reanuda la repetición en curso entera', () => {
		const { piloto, reloj, registro } = montarPiloto();
		piloto.entrar(entradaRitmo(4, 4), null);
		reloj.avanzar(7_000);
		piloto.pausar();
		piloto.reanudar();
		reloj.avanzar(5_000);

		expect(anuncios(registro)).toEqual(['¡Empieza!', '1', '5', '4', '3', '2', '1', 'Repetición 2']);
		reloj.avanzar(4_000);
		expect(anuncios(registro)).toEqual(['¡Empieza!', '1', '5', '4', '3', '2', '1', 'Repetición 2', '2']);
		expect(instantes(registro, 'anunciar:2').at(-1)).toBe(16_000);
	});
});

describe('piloto: el número cuenta la repetición hecha', () => {
	it('5 repeticiones de 3 s: "1" a los 3 s y "5" a los 15 s', () => {
		const { piloto, reloj, registro } = montarPiloto();
		piloto.entrar(entradaRitmo(5, 3), null);

		expect(anuncios(registro)).toEqual(['¡Empieza!']);
		reloj.avanzar(3_000);
		expect(anuncios(registro)).toEqual(['¡Empieza!', '1']);
		reloj.avanzar(6_000);
		expect(anuncios(registro)).toEqual(['¡Empieza!', '1', '2', '3']);
		reloj.avanzar(6_000);
		expect(anuncios(registro)).toEqual(['¡Empieza!', '1', '2', '3', '4, ¡una más!', '5']);
		expect(instantes(registro, 'anunciar:5')).toEqual([15_000]);
		expect(instantes(registro, 'anunciar:4, ¡una más!')).toEqual([12_000]);
	});

	it('la frase de la penúltima cabe solo si el ritmo da tiempo', () => {
		const casos: [number, number, string][] = [
			[5, 1, '4'],
			[5, 1.5, '4, ¡una más!'],
			[15, 1.5, '14'],
			[15, 2, '14, ¡una más!'],
		];
		for (const [repeticiones, segundos, esperado] of casos) {
			const { piloto, reloj, registro } = montarPiloto();
			piloto.entrar(entradaRitmo(repeticiones, segundos), null);
			reloj.avanzar((repeticiones - 1) * segundos * 1000);
			expect(anuncios(registro).at(-1)).toBe(esperado);
		}
	});

	it('una sola repetición no dice "una más"', () => {
		const { piloto, reloj, registro } = montarPiloto();
		piloto.entrar(entradaRitmo(1, 3), null);
		reloj.avanzar(3_000);

		expect(anuncios(registro)).toEqual(['¡Empieza!', '1']);
		expect(registro.some((r) => r.e === 'anunciar:1, ¡una más!')).toBe(false);
	});
});

describe('piloto: la presentación se acorta si no cabe antes del primer número', () => {
	it('con preparación de 10 s dice la opción corta', async () => {
		vi.useFakeTimers();
		try {
			const nombre = 'Plancha abdominal con piernas elevadas y manos apoyadas en el suelo';
			const largo = `Sigue con ${nombre}, 2 series de 12 segundos. Se inicia en 10 segundos.`;
			const medio = `Sigue con ${nombre}, 2 series de 12 segundos.`;
			const corto = `${nombre}, 12 segundos.`;
			const { piloto, registro } = montarPiloto();
			piloto.entrar(entradaPreparacion(10), [largo, medio, corto]);

			expect(registro.filter((r) => r.e.startsWith('avisar:'))).toHaveLength(0);
			await vi.advanceTimersByTimeAsync(1500);
			expect(registro.filter((r) => r.e === `avisar:${corto}`)).toHaveLength(1);
		} finally {
			vi.useRealTimers();
		}
	});
});

describe('piloto: el margen para que el lector arranque', () => {
	it('descarta la frase que solo cabe si el lector empieza a tiempo', async () => {
		vi.useFakeTimers();
		try {
			const medio = 'Sigue con Plancha abdominal, 2 series de 12 segundos.';
			const corto = 'Plancha abdominal, 12 segundos.';
			const { piloto, registro } = montarPiloto();
			piloto.entrar(entradaPreparacion(10), [medio, corto]);

			await vi.advanceTimersByTimeAsync(1500);
			expect(registro.filter((r) => r.e === `avisar:${corto}`)).toHaveLength(1);
		} finally {
			vi.useRealTimers();
		}
	});
});

describe('piloto: el aviso de la preparación pendiente', () => {
	it('pausar antes de 1,5 s descarta el aviso', async () => {
		vi.useFakeTimers();
		try {
			const { piloto, registro } = montarPiloto();
			piloto.entrar(entradaPreparacion(15), ['Terminaste X. Sigue con Y.']);
			await vi.advanceTimersByTimeAsync(800);
			piloto.pausar();
			await vi.advanceTimersByTimeAsync(1600);

			expect(registro.filter((r) => r.e.startsWith('avisar:'))).toEqual([]);
		} finally {
			vi.useRealTimers();
		}
	});

	it('omitir la preparación antes de 1,5 s descarta el aviso', async () => {
		vi.useFakeTimers();
		try {
			const { piloto, registro } = montarPiloto();
			piloto.entrar(entradaPreparacion(15), ['Terminaste X. Sigue con Y.']);
			await vi.advanceTimersByTimeAsync(800);
			piloto.omitirPreparacion();
			await vi.advanceTimersByTimeAsync(1600);

			expect(registro.filter((r) => r.e.startsWith('avisar:'))).toEqual([]);
		} finally {
			vi.useRealTimers();
		}
	});
});
