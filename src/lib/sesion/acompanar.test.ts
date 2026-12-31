// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as fc from 'fast-check';
import { fijarSonido, type ClaveEntrada } from '$lib/sonido/catalogo';
import { semitonosDe, velocidadPara, type Cancion, type Compas } from '$lib/sonido/canciones';
import { establecerMusicaActivada } from '$lib/sonido/musica';
import type { Mesa, OpcionesCancion } from '$lib/sonido/mesa';
import { partituraDeRitmo } from '$lib/sonido/partitura';
import { crearAcompanante, type Acompanante } from './acompanar';

type Registro = {
	t: number;
	nombre: string;
	enMs?: number;
	semitonos?: number;
	opciones?: OpcionesCancion;
	fundidoMs?: number;
	archivo?: string;
	margenMs?: number;
	atenuada?: boolean;
};

function cancion(tempo: number, compases = 4): Cancion {
	return {
		archivo: `cancion-${tempo}.ogg`,
		tempo,
		tonica: 0,
		modo: 'mayor',
		compases
	};
}

function mesaFalsa(opciones: { encender?: () => Promise<void> } = {}) {
	const registros: Registro[] = [];
	const cargas: { archivo: string; resolver: (ok: boolean) => void }[] = [];
	let sonando: OpcionesCancion | null = null;
	let inicio = 0;
	let desfase = 0;
	let fijado: number | null = null;
	const posicion = (): number | null => {
		if (sonando === null) return null;
		if (fijado !== null) return fijado;
		const transcurrido = Math.max(0, Date.now() - inicio) / 1000;
		const bruto = sonando.desde + transcurrido * sonando.velocidad + desfase;
		return ((bruto % sonando.duracion) + sonando.duracion) % sonando.duracion;
	};
	const mesa: Mesa = {
		encender: async () => {
			registros.push({ t: Date.now(), nombre: 'encender' });
			await opciones.encender?.();
		},
		apagar: () => { registros.push({ t: Date.now(), nombre: 'apagar' }); },
		dormir: () => {},
		despertar: () => {},
		golpe: (nombre, enMs, semitonos) => {
			registros.push({ t: Date.now(), nombre, enMs, semitonos });
		},
		cancelarGolpes: (margenMs) => {
			registros.push({ t: Date.now(), nombre: 'cancelar-golpes', margenMs });
		},
		cargarCancion: (archivo) => {
			registros.push({ t: Date.now(), nombre: 'cargar', archivo });
			return new Promise<boolean>((resolver) => { cargas.push({ archivo, resolver }); });
		},
		ponerCancion: (opciones) => {
			registros.push({ t: Date.now(), nombre: 'poner', opciones });
			sonando = opciones;
			inicio = Date.now() + opciones.enMs;
			desfase = 0;
			fijado = null;
			return true;
		},
		segundoDeCancion: posicion,
		atenuarCancion: (atenuada) => {
			registros.push({ t: Date.now(), nombre: 'atenuar', atenuada });
		},
		quitarCancion: (fundidoMs) => {
			registros.push({ t: Date.now(), nombre: 'quitar', fundidoMs });
			sonando = null;
		}
	};
	return {
		mesa,
		registros,
		cargas,
		fijarDesfase: (segundos: number) => { desfase = segundos; fijado = null; },
		fijarSegundo: (valor: number | null) => { fijado = valor; }
	};
}

function montar(
	canciones: readonly Cancion[] = [cancion(120)],
	opciones: { encender?: () => Promise<void> } = {},
) {
	const falsa = mesaFalsa(opciones);
	const acompanante = crearAcompanante({
		mesa: falsa.mesa,
		canciones,
		azar: () => 0,
		ahora: () => Date.now()
	});
	return { ...falsa, acompanante };
}

async function resolverCargas(falsa: ReturnType<typeof mesaFalsa>): Promise<void> {
	await vi.advanceTimersByTimeAsync(0);
	const pendientes = falsa.cargas.splice(0);
	for (const carga of pendientes) carga.resolver(true);
	await vi.advanceTimersByTimeAsync(0);
}

const GOLPES = new Set(['empezar', 'bombo', 'caja', 'caja-suave', 'terminar', 'barrido', 'nota']);

function golpes(registros: Registro[]): Registro[] {
	return registros.filter((r) => GOLPES.has(r.nombre));
}

const RITMO: Compas = { tipo: 'ritmo', segPorRep: 3 };

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(0);
	localStorage.clear();
	establecerMusicaActivada(true);
});

afterEach(() => {
	vi.clearAllTimers();
	vi.useRealTimers();
	localStorage.clear();
});

describe('acompañamiento de la sesión', () => {
	it('P1: la serie arranca con canción y cada golpe cae en su pulso', async () => {
		const falso = montar();
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		await resolverCargas(falso);
		falso.acompanante.empezar(partituraDeRitmo(2, 3), RITMO, true);
		await vi.advanceTimersByTimeAsync(6500);

		const pedidos = golpes(falso.registros);
		expect(pedidos.map((g) => g.nombre)).toEqual([
			'empezar', 'caja', 'bombo', 'caja', 'bombo'
		]);
		expect(pedidos.map((g) => g.t + (g.enMs ?? 0))).toEqual([30, 1530, 3030, 4530, 6030]);
		const puesta = falso.registros.filter((r) => r.nombre === 'poner').at(-1);
		expect(puesta?.opciones).toMatchObject({
			archivo: 'cancion-120.ogg', desde: 0, enMs: 30, velocidad: 1
		});
		expect(puesta?.opciones).not.toHaveProperty('nivel');
	});

	it('la canción suena igual al empezar, pausar y detener', async () => {
		const falso = montar();
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		await resolverCargas(falso);
		falso.acompanante.empezar(partituraDeRitmo(2, 3), RITMO, true);
		falso.acompanante.pausar();
		falso.acompanante.empezar(partituraDeRitmo(2, 3, 1), RITMO, false);
		falso.acompanante.cerrar(false, 2);

		expect(falso.registros.filter((r) => r.nombre === 'nivel')).toEqual([]);
		for (const puesta of falso.registros.filter((r) => r.nombre === 'poner')) {
			expect(puesta.opciones).not.toHaveProperty('nivel');
		}
		expect(falso.registros.filter((r) => r.nombre === 'atenuar')).toEqual([]);
	});

	it('P2 y P3: la pausa calla los golpes y al seguir vuelve el mismo compás', async () => {
		const falso = montar();
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		await resolverCargas(falso);
		falso.acompanante.empezar(partituraDeRitmo(2, 3), RITMO, true);
		await vi.advanceTimersByTimeAsync(4000);
		falso.acompanante.pausar();
		await vi.advanceTimersByTimeAsync(1000);

		expect(golpes(falso.registros).filter((g) => g.t >= 4000)).toEqual([]);
		expect(falso.registros.filter((r) => r.nombre === 'poner').at(-1)?.opciones)
			.not.toHaveProperty('nivel');

		falso.acompanante.empezar(partituraDeRitmo(2, 3, 1), RITMO, false);
		await vi.advanceTimersByTimeAsync(3100);
		const puesta = falso.registros.filter((r) => r.nombre === 'poner').at(-1);
		expect(puesta?.opciones?.archivo).toBe('cancion-120.ogg');
		expect((puesta?.opciones?.desde ?? -1) % 2).toBe(0);
		expect(golpes(falso.registros).some((g) => g.t >= 5000 && g.nombre === 'bombo')).toBe(true);
	});

	it('P4: el barrido anticipa el momento pedido', () => {
		const falso = montar();
		falso.acompanante.entrar();
		falso.acompanante.anticipar(5000);
		expect(golpes(falso.registros)).toEqual([
			{ t: 0, nombre: 'barrido', enMs: 1996, semitonos: undefined }
		]);
	});

	it('P5: el cierre sube tres notas y en la última apaga la canción', async () => {
		const falso = montar();
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		await resolverCargas(falso);
		falso.acompanante.empezar(partituraDeRitmo(2, 3), RITMO, true);
		await vi.advanceTimersByTimeAsync(1000);
		falso.acompanante.cerrar(false, 1);

		const finales = golpes(falso.registros).filter((g) => g.nombre === 'terminar' || g.nombre === 'nota');
		expect(finales.map((g) => g.enMs)).toEqual([500, 750, 1000, 1250]);
		expect(finales.map((g) => g.semitonos)).toEqual([undefined, 0, 7, 12]);
		expect(falso.registros.filter((r) => r.nombre === 'poner').at(-1)?.opciones)
			.not.toHaveProperty('nivel');
		expect(falso.registros.some((r) => r.nombre === 'quitar')).toBe(false);

		const ultima = montar();
		ultima.acompanante.entrar();
		ultima.acompanante.preparar(RITMO);
		await resolverCargas(ultima);
		ultima.acompanante.empezar(partituraDeRitmo(2, 3), RITMO, true);
		ultima.acompanante.cerrar(true, 2);
		const sonidos = golpes(ultima.registros);
		expect(sonidos.map((g) => g.nombre)).toEqual(['empezar', 'terminar']);
		expect(sonidos.find((g) => g.nombre === 'terminar')?.enMs).toBe(1000);
		expect(ultima.registros.find((r) => r.nombre === 'quitar')?.fundidoMs).toBe(2500);
	});

	it('P6: la canción que llega tarde entra en el compás siguiente', async () => {
		const falso = montar();
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		falso.acompanante.empezar(partituraDeRitmo(2, 3), RITMO, true);
		await vi.advanceTimersByTimeAsync(3200);

		falso.cargas.at(-1)!.resolver(true);
		await vi.advanceTimersByTimeAsync(0);
		const puesta = falso.registros.filter((r) => r.nombre === 'poner').at(-1);
		expect(puesta?.opciones?.desde).toBe(0);
		expect((puesta?.t ?? -1) + (puesta?.opciones?.enMs ?? 0)).toBe(4030);
	});

	it('P7: con la música apagada suenan los golpes y se enciende en plena serie', async () => {
		establecerMusicaActivada(false);
		const falso = montar();
		falso.acompanante.entrar();
		falso.acompanante.empezar(partituraDeRitmo(2, 3), RITMO, true);
		await vi.advanceTimersByTimeAsync(1000);
		expect(falso.registros.some((r) => r.nombre === 'poner')).toBe(false);

		falso.acompanante.cambiarMusica(true);
		await resolverCargas(falso);
		await vi.advanceTimersByTimeAsync(200);
		const puesta = falso.registros.filter((r) => r.nombre === 'poner').at(-1);
		expect(puesta?.opciones?.enMs).toBe(1030);
		expect(puesta?.opciones).not.toHaveProperty('nivel');

		falso.acompanante.cambiarMusica(false);
		expect(falso.registros.find((r) => r.nombre === 'quitar')?.fundidoMs).toBe(200);
		const antes = golpes(falso.registros).length;
		await vi.advanceTimersByTimeAsync(2200);
		expect(golpes(falso.registros).length).toBeGreaterThan(antes);
	});

	it('P8: la canción se reacomoda solo si el desfase pasa de 60 ms', async () => {
		const falso = montar([cancion(120, 1)]);
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		await resolverCargas(falso);
		falso.acompanante.empezar(partituraDeRitmo(2, 3), RITMO, true);
		falso.fijarDesfase(-0.2);
		await vi.advanceTimersByTimeAsync(2900);
		const corregidas = falso.registros.filter((r) => r.nombre === 'poner');
		expect(corregidas).toHaveLength(3);
		expect(corregidas[2].opciones?.enMs).toBe(0);
		expect(corregidas[2].opciones?.desde).toBeCloseTo(((2100 - 30) / 1000) % 2, 2);

		const leve = montar([cancion(120, 1)]);
		leve.acompanante.entrar();
		leve.acompanante.preparar(RITMO);
		await resolverCargas(leve);
		leve.acompanante.empezar(partituraDeRitmo(2, 3), RITMO, true);
		leve.fijarDesfase(-0.02);
		await vi.advanceTimersByTimeAsync(2900);
		expect(leve.registros.filter((r) => r.nombre === 'poner')).toHaveLength(2);

		const vuelta = montar([cancion(120, 1)]);
		vuelta.acompanante.entrar();
		vuelta.acompanante.preparar(RITMO);
		await resolverCargas(vuelta);
		vuelta.acompanante.empezar([{ ms: 2200, tipo: 'bombo', grado: null }], RITMO, true);
		await vi.advanceTimersByTimeAsync(1900);
		vuelta.fijarSegundo(0.01);
		await vi.advanceTimersByTimeAsync(200);
		expect(vuelta.registros.filter((r) => r.nombre === 'poner')).toHaveLength(2);
	});

	it('A1: entrar toma la preferencia de música', async () => {
		const encendida = montar();
		encendida.acompanante.entrar();
		encendida.acompanante.preparar(RITMO);
		await vi.advanceTimersByTimeAsync(0);
		expect(encendida.cargas).toHaveLength(1);

		establecerMusicaActivada(false);
		const apagada = montar();
		apagada.acompanante.entrar();
		apagada.acompanante.preparar(RITMO);
		await vi.advanceTimersByTimeAsync(0);
		expect(apagada.cargas).toHaveLength(0);
	});

	it('A2: el reloj de fábrica conserva el contexto', () => {
		vi.useRealTimers();
		const original = Object.getOwnPropertyDescriptor(performance, 'now');
		const estricto = function (this: unknown): number {
			if (this !== performance) throw new Error('Illegal invocation');
			return 0;
		};
		Object.defineProperty(performance, 'now', { configurable: true, value: estricto });
		try {
			const falso = mesaFalsa();
			const acompanante = crearAcompanante({ mesa: falso.mesa });
			expect(() => acompanante.empezar([], { tipo: 'libre' }, true)).not.toThrow();
		} finally {
			if (original !== undefined) Object.defineProperty(performance, 'now', original);
		}
	});

	it('A3: la primera carga espera a encender y se cancela al salir', async () => {
		function lento() {
			let resolver: (() => void) | null = null;
			const falso = montar([cancion(120)], {
				encender: () => new Promise<void>((termina) => { resolver = termina; })
			});
			return { ...falso, encender: () => resolver?.() };
		}
		const falso = lento();
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		expect(falso.cargas).toHaveLength(0);
		falso.encender();
		await vi.advanceTimersByTimeAsync(0);
		expect(falso.cargas).toHaveLength(1);

		const salido = lento();
		salido.acompanante.entrar();
		salido.acompanante.preparar(RITMO);
		salido.acompanante.salir();
		salido.encender();
		await vi.advanceTimersByTimeAsync(0);
		expect(salido.cargas).toHaveLength(0);
	});

	it('A4: cerrar cancela con margen sin cortar el último bombo', async () => {
		const entero = montar();
		entero.acompanante.entrar();
		entero.acompanante.preparar(RITMO);
		await resolverCargas(entero);
		entero.acompanante.empezar(partituraDeRitmo(2, 3), RITMO, true);
		await vi.advanceTimersByTimeAsync(6030);
		const antes = entero.registros.filter((r) => r.nombre === 'cancelar-golpes').length;
		entero.acompanante.cerrar(false, 2);
		const cancelados = entero.registros.filter((r) => r.nombre === 'cancelar-golpes');
		expect(cancelados).toHaveLength(antes + 1);
		expect(cancelados.at(-1)?.margenMs).toBe(150);
		const bombo = golpes(entero.registros).find(
			(g) => g.nombre === 'bombo' && g.t + (g.enMs ?? 0) >= 6000
		);
		expect(bombo, 'el último bombo suena').toBeDefined();
		const final = golpes(entero.registros).find((g) => g.nombre === 'terminar');
		expect((final?.t ?? -1) + (final?.enMs ?? 0)).toBe(7030);

		const resto = montar();
		resto.acompanante.entrar();
		resto.acompanante.empezar(partituraDeRitmo(2, 3), RITMO, true);
		await vi.advanceTimersByTimeAsync(1000);
		const previos = resto.registros.filter((r) => r.nombre === 'cancelar-golpes').length;
		resto.acompanante.cerrar(false, 2);
		expect(resto.registros.filter((r) => r.nombre === 'cancelar-golpes')).toHaveLength(previos + 1);
	});

	it('A5: antes del inicio de la canción no se reacomoda', async () => {
		const falso = montar();
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		falso.acompanante.empezar([{ ms: 2000, tipo: 'bombo', grado: 1 }], RITMO, true);
		await vi.advanceTimersByTimeAsync(1030);
		await vi.advanceTimersByTimeAsync(0);
		falso.cargas[0].resolver(true);
		await vi.advanceTimersByTimeAsync(0);
		await vi.advanceTimersByTimeAsync(800);
		expect(golpes(falso.registros).some(
		(g) => g.nombre === 'bombo' && g.t + (g.enMs ?? 0) >= 1800
	)).toBe(true);
		expect(falso.registros.filter((r) => r.nombre === 'poner')).toHaveLength(1);
	});

	it('A6: una carga que termina en pausa entra al reanudar', async () => {
		const falso = montar();
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		falso.acompanante.empezar(partituraDeRitmo(2, 3), RITMO, true);
		await vi.advanceTimersByTimeAsync(1000);
		falso.acompanante.pausar();
		await vi.advanceTimersByTimeAsync(0);
		falso.cargas[0].resolver(true);
		await vi.advanceTimersByTimeAsync(0);
		expect(falso.registros.filter((r) => r.nombre === 'poner')).toHaveLength(0);

		falso.acompanante.empezar([], RITMO, false);
		await vi.advanceTimersByTimeAsync(0);
		const puesta = falso.registros.filter((r) => r.nombre === 'poner').at(-1);
		expect(puesta?.opciones).toMatchObject({ desde: 0, enMs: 30 });
		expect(puesta?.opciones).not.toHaveProperty('nivel');
	});

	it('A7: la anterior vuelve al compás con la velocidad nueva', async () => {
		const previo: Compas = { tipo: 'ritmo', segPorRep: 2.5 };
		const nuevo: Compas = { tipo: 'ritmo', segPorRep: 4 };
		const falso = montar();
		falso.acompanante.entrar();
		falso.acompanante.libre();
		await resolverCargas(falso);
		falso.acompanante.empezar([], previo, false);
		falso.acompanante.preparar(nuevo);
		await vi.advanceTimersByTimeAsync(0);
		falso.acompanante.empezar([], nuevo, true);
		const puestas = falso.registros.filter((r) => r.nombre === 'poner');
		expect(puestas.at(-2)?.opciones?.velocidad).toBeCloseTo(velocidadPara(cancion(120), previo), 2);
		expect(puestas.at(-1)?.opciones?.velocidad).toBeCloseTo(velocidadPara(cancion(120), nuevo), 2);
		expect((puestas.at(-1)?.opciones?.desde ?? -1) % 2).toBeCloseTo(0, 2);
	});

	it('A8: libre usa la canción preparada', async () => {
		const lista = montar();
		lista.acompanante.entrar();
		lista.acompanante.preparar(RITMO);
		await resolverCargas(lista);
		lista.acompanante.libre();
		const puesta = lista.registros.filter((r) => r.nombre === 'poner').at(-1);
		expect(puesta?.opciones?.archivo).toBe('cancion-120.ogg');
		expect(puesta?.opciones).not.toHaveProperty('nivel');
		expect(lista.cargas).toHaveLength(0);

		const cargando = montar();
		cargando.acompanante.entrar();
		cargando.acompanante.preparar(RITMO);
		await vi.advanceTimersByTimeAsync(0);
		cargando.acompanante.libre();
		expect(cargando.cargas).toHaveLength(1);
		await resolverCargas(cargando);
		expect(cargando.registros.filter((r) => r.nombre === 'poner')).toHaveLength(1);
	});

	it('A9: encender en libre y en pausa mantiene la canción igual', async () => {
		const libre = montar();
		libre.acompanante.entrar();
		libre.acompanante.libre();
		await resolverCargas(libre);
		libre.acompanante.cambiarMusica(false);
		libre.acompanante.cambiarMusica(true);
		await resolverCargas(libre);
		expect(libre.registros.filter((r) => r.nombre === 'poner').at(-1)?.opciones)
			.not.toHaveProperty('nivel');

		const pausa = montar();
		pausa.acompanante.entrar();
		pausa.acompanante.preparar(RITMO);
		await resolverCargas(pausa);
		pausa.acompanante.empezar(partituraDeRitmo(2, 3), RITMO, true);
		pausa.acompanante.pausar();
		pausa.acompanante.cambiarMusica(false);
		pausa.acompanante.cambiarMusica(true);
		await resolverCargas(pausa);
		expect(pausa.registros.filter((r) => r.nombre === 'poner').at(-1)?.opciones)
			.not.toHaveProperty('nivel');
	});

	it('A10: pausar y cerrar no cambian la canción que llega', async () => {
		async function cargando() {
			const falso = montar();
			falso.acompanante.entrar();
			falso.acompanante.libre();
			await vi.advanceTimersByTimeAsync(0);
			return falso;
		}
		const bajado = await cargando();
		bajado.acompanante.pausar();
		await resolverCargas(bajado);
		expect(bajado.registros.filter((r) => r.nombre === 'poner').at(-1)?.opciones)
			.not.toHaveProperty('nivel');

		const cerrado = await cargando();
		cerrado.acompanante.cerrar(false, 2);
		await resolverCargas(cerrado);
		expect(cerrado.registros.filter((r) => r.nombre === 'poner').at(-1)?.opciones)
			.not.toHaveProperty('nivel');

		const ultimo = await cargando();
		ultimo.acompanante.cerrar(true, 2);
		await resolverCargas(ultimo);
		expect(ultimo.registros.filter((r) => r.nombre === 'poner')).toHaveLength(0);
	});

	const casos: {
		nombre: string;
		clave: ClaveEntrada | null;
		calladas: string[];
		sonoras: string[];
	}[] = [
		{
			nombre: 'largada apagada', clave: 'largada',
			calladas: ['barrido', 'empezar'], sonoras: ['caja', 'bombo', 'terminar', 'nota']
		},
		{
			nombre: 'repeticion apagada', clave: 'repeticion',
			calladas: ['bombo', 'caja'], sonoras: ['barrido', 'empezar', 'terminar', 'nota']
		},
		{
			nombre: 'serie-completada apagada', clave: 'serie-completada',
			calladas: ['terminar', 'nota'], sonoras: ['barrido', 'empezar', 'caja', 'bombo']
		},
		{
			nombre: 'sonidos apagados', clave: null,
			calladas: ['barrido', 'empezar', 'caja', 'bombo', 'terminar', 'nota'], sonoras: []
		}
	];

	it.each(casos)('A11: $nombre', async ({ clave, calladas, sonoras }) => {
		establecerMusicaActivada(false);
		if (clave === null) localStorage.setItem('sonidos-activados', '0');
		else fijarSonido(clave, false);
		const falso = montar();
		falso.acompanante.entrar();
		falso.acompanante.anticipar(5000);
		falso.acompanante.empezar(partituraDeRitmo(2, 3), RITMO, true);
		await vi.advanceTimersByTimeAsync(6500);
		falso.acompanante.cerrar(false, 1);
		const nombres = golpes(falso.registros).map((g) => g.nombre);
		for (const nombre of calladas) expect(nombres).not.toContain(nombre);
		for (const nombre of sonoras) expect(nombres).toContain(nombre);
	});

	it('propiedad: sin golpes repetidos ni pedidos después de pausar', async () => {
		await fc.assert(fc.asyncProperty(
			fc.integer({ min: 1, max: 4 }),
			fc.integer({ min: 2, max: 6 }),
			fc.integer({ min: 0, max: 2500 }),
			async (repeticiones, segPorRep, pausa) => {
				vi.clearAllTimers();
				vi.setSystemTime(0);
				const falso = montar();
				falso.acompanante.entrar();
				const compas: Compas = { tipo: 'ritmo', segPorRep };
				falso.acompanante.empezar(partituraDeRitmo(repeticiones, segPorRep), compas, true);
				await vi.advanceTimersByTimeAsync(pausa);
				falso.acompanante.pausar();
				await vi.advanceTimersByTimeAsync(1500);
				const pedidos = golpes(falso.registros);
				const momentos = pedidos.map((g) => g.t + (g.enMs ?? 0));
				expect(new Set(momentos).size).toBe(momentos.length);
				expect(pedidos.filter((g) => g.t > pausa)).toEqual([]);
			}
		), { numRuns: 40 });
	});

	it('P1: al empezar suena la canción nueva antes de repartir y el primer bombo va afinado con ella', async () => {
		const anterior = { ...cancion(120), archivo: 'anterior.ogg', tonica: 0 };
		const nueva = { ...cancion(120), archivo: 'nueva.ogg', tonica: 7 };
		const falso = montar([anterior, nueva]);
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		await resolverCargas(falso);
		falso.acompanante.empezar([], RITMO, true);
		falso.acompanante.pausar();
		falso.acompanante.preparar(RITMO);
		await resolverCargas(falso);
		falso.acompanante.empezar([{ ms: 100, tipo: 'bombo', grado: 0 }], RITMO, true);

		const bombo = golpes(falso.registros).find((g) => g.nombre === 'bombo');
		expect(bombo?.semitonos).toBe(semitonosDe(nueva, 0, velocidadPara(nueva, RITMO)));
		expect(bombo?.semitonos).not.toBe(semitonosDe(anterior, 0));
		expect(falso.registros.filter((r) => r.nombre === 'poner').at(-1)?.opciones?.archivo)
			.toBe('nueva.ogg');
	});

	it('P2: una canción que no carga deja paso a otra y no se vuelve a intentar', async () => {
		const falla = { ...cancion(120), archivo: 'falla.ogg' };
		const sirve = { ...cancion(160), archivo: 'sirve.ogg' };
		const falso = montar([falla, sirve]);
		const carga = vi.spyOn(falso.mesa, 'cargarCancion')
			.mockImplementation(async (archivo) => archivo !== 'falla.ogg');
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		for (let i = 0; i < 4; i += 1) await vi.advanceTimersByTimeAsync(0);

		expect(carga.mock.calls.map((c) => c[0])).toEqual(['falla.ogg', 'sirve.ogg']);
		falso.acompanante.empezar([], RITMO, true);
		expect(falso.registros.filter((r) => r.nombre === 'poner').at(-1)?.opciones?.archivo)
			.toBe('sirve.ogg');

		falso.acompanante.preparar(RITMO);
		for (let i = 0; i < 4; i += 1) await vi.advanceTimersByTimeAsync(0);
		expect(carga.mock.calls.map((c) => c[0]))
			.toEqual(['falla.ogg', 'sirve.ogg', 'sirve.ogg']);
		expect(carga.mock.calls.slice(1).map((c) => c[0])).not.toContain('falla.ogg');
	});

	it('P2: sin ninguna canción que sirva la serie va sin canción nueva', async () => {
		const falso = montar([{ ...cancion(120), archivo: 'falla.ogg' }]);
		const carga = vi.spyOn(falso.mesa, 'cargarCancion').mockImplementation(async () => false);
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		for (let i = 0; i < 4; i += 1) await vi.advanceTimersByTimeAsync(0);
		falso.acompanante.empezar([], RITMO, true);

		expect(carga.mock.calls.map((c) => c[0])).toEqual(['falla.ogg']);
		expect(falso.registros.some((r) => r.nombre === 'poner')).toBe(false);
	});

	it('P2: una carga anulada no cuenta como falla y puede volver a pedirse', async () => {
		const falso = montar([{ ...cancion(120), archivo: 'falla.ogg' }]);
		const carga = vi.spyOn(falso.mesa, 'cargarCancion').mockImplementation(async () => false);
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		falso.acompanante.cambiarMusica(false);
		for (let i = 0; i < 4; i += 1) await vi.advanceTimersByTimeAsync(0);
		expect(carga).not.toHaveBeenCalled();

		falso.acompanante.cambiarMusica(true);
		for (let i = 0; i < 4; i += 1) await vi.advanceTimersByTimeAsync(0);
		expect(carga.mock.calls.map((c) => c[0])).toEqual(['falla.ogg']);
	});

	it('P2: una canción fallida vuelve a intentarse al entrar de nuevo', async () => {
		const falso = montar([
			{ ...cancion(120), archivo: 'falla.ogg' },
			{ ...cancion(120), archivo: 'otra.ogg' }
		]);
		const carga = vi.spyOn(falso.mesa, 'cargarCancion')
			.mockImplementation(async (archivo) => archivo !== 'falla.ogg');
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		for (let i = 0; i < 4; i += 1) await vi.advanceTimersByTimeAsync(0);
		expect(carga.mock.calls.map((c) => c[0])).toEqual(['falla.ogg', 'otra.ogg']);

		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		for (let i = 0; i < 4; i += 1) await vi.advanceTimersByTimeAsync(0);
		expect(carga.mock.calls.map((c) => c[0]))
			.toEqual(['falla.ogg', 'otra.ogg', 'falla.ogg', 'otra.ogg']);
	});

	it('P6: terminar apaga con el fundido final y luego encender no pone canción', async () => {
		const falso = montar();
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		await resolverCargas(falso);
		falso.acompanante.empezar(partituraDeRitmo(2, 3), RITMO, true);
		(falso.acompanante as Acompanante & { terminar(): void }).terminar();

		expect(falso.registros.find((r) => r.nombre === 'quitar')?.fundidoMs).toBe(2500);
		expect(golpes(falso.registros).some((g) => g.nombre === 'nota')).toBe(false);
		const puestas = falso.registros.filter((r) => r.nombre === 'poner').length;
		falso.acompanante.cambiarMusica(true);
		await resolverCargas(falso);
		expect(falso.registros.filter((r) => r.nombre === 'poner')).toHaveLength(puestas);
		expect(falso.cargas).toHaveLength(0);

		falso.acompanante.cambiarMusica(false);
		expect(falso.registros.filter((r) => r.nombre === 'quitar')).toHaveLength(1);
		falso.acompanante.entrar();
		falso.acompanante.cambiarMusica(true);
		await resolverCargas(falso);
		expect(falso.registros.filter((r) => r.nombre === 'poner')).toHaveLength(puestas + 1);
	});

	it('P2: el reintento conserva el momento del pedido que falló', async () => {
		const falso = montar([
			{ ...cancion(120), archivo: 'falla.ogg' },
			{ ...cancion(120), archivo: 'otra.ogg' }
		]);
		const carga = vi.spyOn(falso.mesa, 'cargarCancion')
			.mockImplementation(async (archivo) => archivo !== 'falla.ogg');
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		falso.acompanante.libre();
		falso.acompanante.pausar();
		for (let i = 0; i < 6; i += 1) await vi.advanceTimersByTimeAsync(0);

		expect(carga.mock.calls.map((c) => c[0])).toEqual(['falla.ogg', 'otra.ogg']);
		expect(falso.registros.filter((r) => r.nombre === 'poner').at(-1)?.opciones)
			.not.toHaveProperty('nivel');
	});

	it('P6: terminar en fin no vuelve a cancelar el golpe de cierre', async () => {
		const falso = montar();
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		await resolverCargas(falso);
		falso.acompanante.empezar(partituraDeRitmo(2, 3), RITMO, true);
		falso.acompanante.cerrar(true, 2);
		const antes = falso.registros.filter((r) => r.nombre === 'cancelar-golpes').length;

		(falso.acompanante as Acompanante & { terminar(): void }).terminar();

		expect(falso.registros.filter((r) => r.nombre === 'cancelar-golpes')).toHaveLength(antes);
		expect(golpes(falso.registros).filter((g) => g.nombre === 'terminar')).toHaveLength(1);
	});

	it('el bombo y las notas finales suenan afinados con la velocidad de la canción', async () => {
		const compas: Compas = { tipo: 'ritmo', segPorRep: 2 };
		const falso = montar([cancion(170)]);
		falso.acompanante.entrar();
		falso.acompanante.preparar(compas);
		await resolverCargas(falso);
		falso.acompanante.empezar(partituraDeRitmo(1, 2), compas, true);
		await vi.advanceTimersByTimeAsync(2000);
		falso.acompanante.cerrar(false, 1);

		const sonidos = golpes(falso.registros);
		expect(sonidos.find((g) => g.nombre === 'bombo')?.semitonos).toBe(1);
		expect(sonidos.filter((g) => g.nombre === 'nota').map((g) => g.semitonos))
			.toEqual([1, 8, 13]);
	});

	it('P6: encender en el descanso y en el descanso en pausa deja la canción igual', async () => {
		function enDescanso() {
			const falso = montar();
			falso.acompanante.entrar();
			falso.acompanante.preparar(RITMO);
			return falso;
		}
		function cerrar(falso: ReturnType<typeof enDescanso>): void {
			falso.acompanante.empezar(partituraDeRitmo(2, 3), RITMO, true);
			falso.acompanante.cerrar(false, 2);
		}

		const suelto = enDescanso();
		await resolverCargas(suelto);
		cerrar(suelto);
		suelto.acompanante.cambiarMusica(false);
		suelto.acompanante.cambiarMusica(true);
		await resolverCargas(suelto);
		expect(suelto.registros.filter((r) => r.nombre === 'poner').at(-1)?.opciones)
			.not.toHaveProperty('nivel');

		const pausado = enDescanso();
		await resolverCargas(pausado);
		cerrar(pausado);
		pausado.acompanante.pausar();
		pausado.acompanante.cambiarMusica(false);
		pausado.acompanante.cambiarMusica(true);
		await resolverCargas(pausado);
		expect(pausado.registros.filter((r) => r.nombre === 'poner').at(-1)?.opciones)
			.not.toHaveProperty('nivel');
	});

	it('P1: la canción que termina de cargar después de cerrar suena igual', async () => {
		const falso = montar();
		falso.acompanante.entrar();
		falso.acompanante.libre();
		await vi.advanceTimersByTimeAsync(0);
		falso.acompanante.cerrar(false, 2);

		await resolverCargas(falso);

		expect(falso.registros.filter((r) => r.nombre === 'poner').at(-1)?.opciones)
			.not.toHaveProperty('nivel');
	});

	it('atenuar llega a la mesa', () => {
		const falso = montar();

		falso.acompanante.atenuar(true);
		falso.acompanante.atenuar(false);

		expect(falso.registros.filter((r) => r.nombre === 'atenuar')).toEqual([
			expect.objectContaining({ nombre: 'atenuar', atenuada: true }),
			expect.objectContaining({ nombre: 'atenuar', atenuada: false })
		]);
	});

	describe('compás visible para la figura', () => {
		it('no hay compás hasta que empieza la serie y entonces trae el cero y los golpes', () => {
			const falso = montar();
			falso.acompanante.entrar();
			expect(falso.acompanante.compasVisible()).toBeNull();
			falso.acompanante.preparar(RITMO);
			expect(falso.acompanante.compasVisible()).toBeNull();

			const partitura = partituraDeRitmo(2, 3);
			falso.acompanante.empezar(partitura, RITMO, true);
			expect(falso.acompanante.compasVisible()).toEqual({ ceroMs: 30, golpes: partitura });
		});

		it('el compás desaparece al pausar, cerrar, liberar y salir', () => {
			for (const accion of ['pausar', 'cerrar', 'libre', 'salir'] as const) {
				const falso = montar();
				falso.acompanante.entrar();
				falso.acompanante.empezar(partituraDeRitmo(2, 3), RITMO, true);
				expect(falso.acompanante.compasVisible(), accion).not.toBeNull();
				if (accion === 'cerrar') falso.acompanante.cerrar(false, 1);
				else falso.acompanante[accion]();
				expect(falso.acompanante.compasVisible(), accion).toBeNull();
			}
		});
	});

	it('P1: en la preparación suena la canción apenas carga, sin esperar a empezar', async () => {
		const falso = montar();
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		await resolverCargas(falso);

		const puesta = falso.registros.filter((r) => r.nombre === 'poner').at(-1);
		expect(puesta?.opciones).toMatchObject({
			archivo: 'cancion-120.ogg', desde: 0
		});
		expect(puesta?.opciones).not.toHaveProperty('nivel');
	});

	it('P2: al empezar sigue la misma canción en un compás entero, sin volver al principio', async () => {
		const falso = montar();
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		await resolverCargas(falso);
		await vi.advanceTimersByTimeAsync(14_000);
		const antes = falso.registros.filter((r) => r.nombre === 'poner').length;

		falso.acompanante.empezar([], RITMO, true);

		const puesta = falso.registros.filter((r) => r.nombre === 'poner').at(-1);
		expect(puesta?.opciones?.archivo).toBe('cancion-120.ogg');
		if (falso.registros.filter((r) => r.nombre === 'poner').length > antes) {
			expect(puesta?.opciones?.desde).toBeGreaterThan(0);
			expect((puesta?.opciones?.desde ?? 0) % 2).toBe(0);
		}
	});

	it('P3: con una canción sonando, preparar no la vuelve a poner', async () => {
		const falso = montar();
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		await resolverCargas(falso);
		falso.acompanante.empezar([], RITMO, true);
		falso.acompanante.cerrar(false, 2);
		const antes = falso.registros.filter((r) => r.nombre === 'poner').length;

		falso.acompanante.preparar(RITMO);
		await resolverCargas(falso);

		expect(falso.registros.filter((r) => r.nombre === 'poner')).toHaveLength(antes);
	});

	it('P4: en una serie manual por repeticiones la canción de la preparación sigue', async () => {
		const falso = montar();
		falso.acompanante.entrar();
		falso.acompanante.preparar(RITMO);
		await resolverCargas(falso);
		await vi.advanceTimersByTimeAsync(3_000);
		const antes = falso.registros.filter((r) => r.nombre === 'poner').length;

		falso.acompanante.libre();
		await resolverCargas(falso);

		expect(falso.registros.filter((r) => r.nombre === 'poner')).toHaveLength(antes);
	});

	it('P5: la canción de la preparación cuenta una sola vez como sonada', async () => {
		const falso = montar([cancion(120), cancion(160), cancion(200)]);
		falso.acompanante.entrar();
		for (let serie = 0; serie < 4; serie += 1) {
			falso.acompanante.preparar(RITMO);
			await resolverCargas(falso);
			falso.acompanante.empezar([], RITMO, true);
			falso.acompanante.cerrar(false, 2);
		}

		const archivos = falso.registros.filter((r) => r.nombre === 'poner')
			.map((r) => r.opciones?.archivo);
		expect(archivos.at(0)).toBe('cancion-120.ogg');
		expect(archivos.at(-1)).toBe('cancion-120.ogg');
		expect(new Set(archivos).size).toBe(3);
	});
});
