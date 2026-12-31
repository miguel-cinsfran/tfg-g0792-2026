// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearMesa, type Mesa } from './mesa';

type Cambio = { metodo: string; valor: number; cuando: number };

class NodoFalso {
	conexiones: unknown[] = [];
	desconectado = false;

	connect(destino: unknown): this {
		this.conexiones.push(destino);
		return this;
	}

	disconnect(): void {
		this.conexiones.length = 0;
		this.desconectado = true;
	}
}

class ParametroFalso {
	readonly inicial: number;
	value: number;
	cambios: Cambio[] = [];
	cancelaciones: number[] = [];

	constructor(valor: number) {
		this.value = valor;
		this.inicial = valor;
	}

	setValueAtTime(valor: number, cuando: number): this {
		this.cambios.push({ metodo: 'valor', valor, cuando });
		this.value = valor;
		return this;
	}

	linearRampToValueAtTime(valor: number, cuando: number): this {
		this.cambios.push({ metodo: 'rampa', valor, cuando });
		this.value = valor;
		return this;
	}

	exponentialRampToValueAtTime(valor: number, cuando: number): this {
		this.cambios.push({ metodo: 'exponencial', valor, cuando });
		this.value = valor;
		return this;
	}

	cancelScheduledValues(cuando: number): this {
		this.cancelaciones.push(cuando);
		this.cambios = this.cambios.filter((cambio) => cambio.cuando < cuando);
		return this;
	}

	valorEn(cuando: number): number {
		let anclaT = 0;
		let anclaV = this.inicial;
		let fin: Cambio | null = null;
		for (const cambio of [...this.cambios].sort((a, b) => a.cuando - b.cuando)) {
			if (cambio.cuando > cuando) break;
			if (cambio.metodo === 'valor') {
				anclaT = cambio.cuando;
				anclaV = cambio.valor;
				fin = null;
			} else {
				fin = cambio;
			}
		}
		if (fin === null || cuando <= anclaT || fin.cuando <= anclaT) return anclaV;
		const avance = Math.max(0, Math.min(1, (cuando - anclaT) / (fin.cuando - anclaT)));
		if (fin.metodo === 'exponencial') {
			return anclaV * Math.pow(fin.valor / anclaV, avance);
		}
		return anclaV + (fin.valor - anclaV) * avance;
	}
}

class FuenteFalsa extends NodoFalso {
	buffer: BufferFalso | null = null;
	loop = false;
	loopStart = 0;
	loopEnd = 0;
	playbackRate = new ParametroFalso(1);
	inicio: { cuando: number; desde: number; duracion?: number } | null = null;
	parada: number | null = null;
	onended: (() => void) | null = null;

	start(cuando: number, desde = 0, duracion?: number): void {
		this.inicio = { cuando, desde, duracion };
	}

	stop(cuando: number): void {
		this.parada = cuando;
	}
}

class GananciaFalso extends NodoFalso {
	gain = new ParametroFalso(1);
}

class FiltroFalso extends NodoFalso {
	type = 'lowpass';
	frequency = new ParametroFalso(20000);
}

class CompresorFalso extends NodoFalso {
	threshold = new ParametroFalso(0);
	knee = new ParametroFalso(30);
	ratio = new ParametroFalso(12);
	attack = new ParametroFalso(0.003);
	release = new ParametroFalso(0.25);
}

class DatosFalso {
	constructor(readonly archivo: string) {}
}

class BufferFalso {
	constructor(readonly archivo: string) {}
}

class ContextoFalso {
	currentTime = 2;
	destination = {};
	fuentes: FuenteFalsa[] = [];
	ganancias: GananciaFalso[] = [];
	filtros: FiltroFalso[] = [];
	compresor: CompresorFalso | null = null;
	compresores: CompresorFalso[] = [];
	reanudaciones = 0;
	suspensiones = 0;
	fallaDecodificacion = false;

	createBufferSource(): FuenteFalsa {
		const fuente = new FuenteFalsa();
		this.fuentes.push(fuente);
		return fuente;
	}

	createGain(): GananciaFalso {
		const ganancia = new GananciaFalso();
		this.ganancias.push(ganancia);
		return ganancia;
	}

	createBiquadFilter(): FiltroFalso {
		const filtro = new FiltroFalso();
		this.filtros.push(filtro);
		return filtro;
	}

	createDynamicsCompressor(): CompresorFalso {
		const compresor = new CompresorFalso();
		this.compresores.push(compresor);
		this.compresor = compresor;
		return compresor;
	}

	resume(): Promise<void> {
		this.reanudaciones++;
		return Promise.resolve();
	}

	suspend(): Promise<void> {
		this.suspensiones++;
		return Promise.resolve();
	}

	decodeAudioData(datos: unknown): Promise<BufferFalso> {
		if (this.fallaDecodificacion) return Promise.reject(new Error('archivo roto'));
		const archivo = (datos as DatosFalso).archivo;
		return Promise.resolve(new BufferFalso(archivo));
	}
}

function mesaCon(contexto: ContextoFalso): Mesa {
	return crearMesa(() => contexto as unknown as AudioContext);
}

const opciones = {
	archivo: 'a.ogg',
	velocidad: 1,
	duracion: 32,
	desde: 0,
	enMs: 0
};

beforeEach(() => {
	localStorage.clear();
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string) => {
			const archivo = String(url).split('/').pop() ?? '';
			return { ok: true, arrayBuffer: async () => new DatosFalso(archivo) };
		})
	);
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('P1: el golpe se reserva en el reloj del contexto', () => {
	it('un golpe a 1500 ms desde 2 s arranca en 3,5 sin temporizadores', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		const temporizadores = vi.spyOn(globalThis, 'setTimeout');
		const intervalos = vi.spyOn(globalThis, 'setInterval');
		const antes = temporizadores.mock.calls.length + intervalos.mock.calls.length;
		contexto.currentTime = 2;

		mesa.golpe('caja', 1500);

		expect(contexto.fuentes).toHaveLength(1);
		expect(contexto.fuentes[0].inicio?.cuando).toBe(3.5);
		expect(temporizadores.mock.calls.length + intervalos.mock.calls.length).toBe(antes);
	});

	it('un retraso negativo suena en el instante actual', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();

		mesa.golpe('caja', -500);

		expect(contexto.fuentes[0].inicio?.cuando).toBe(2);
	});
});

describe('P2: el bombo lleva una nota encima', () => {
	it('con semitonos reserva el bombo y el tramo de notas en el mismo instante', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();

		mesa.golpe('bombo', 0, -3);

		expect(contexto.fuentes).toHaveLength(2);
		expect(contexto.fuentes[0].buffer?.archivo).toBe('bombo.ogg');
		const nota = contexto.fuentes[1];
		expect(nota.buffer?.archivo).toBe('notas.ogg');
		expect(nota.inicio?.cuando).toBe(2);
		expect(nota.inicio?.desde).toBe(1.25);
	});

	it('sin semitonos suena solo el bombo', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();

		mesa.golpe('bombo', 0);

		expect(contexto.fuentes).toHaveLength(1);
		expect(contexto.fuentes[0].buffer?.archivo).toBe('bombo.ogg');
	});

	it('un semitono fuera de rango se lleva a la octava que entra', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();

		mesa.golpe('nota', 0, 20);

		expect(contexto.fuentes).toHaveLength(1);
		expect(contexto.fuentes[0].buffer?.archivo).toBe('notas.ogg');
		expect(contexto.fuentes[0].inicio?.desde).toBe(15);
	});

	it('la caja suave usa la caja a 0,63 de volumen', async () => {
		localStorage.setItem('volumen-efectos', '0.5');
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();

		mesa.golpe('caja-suave', 0);

		expect(contexto.fuentes[0].buffer?.archivo).toBe('caja.ogg');
		expect(contexto.ganancias[1].gain.cambios[0].valor).toBeCloseTo(0.315, 5);
	});
});

describe('P3: cancelar los golpes que todavía no sonaron', () => {
	it('corta los pendientes y deja terminar los que ya empezaron', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		contexto.currentTime = 2;
		mesa.golpe('caja', 5000);
		mesa.golpe('caja', -1);
		contexto.currentTime = 2.5;

		mesa.cancelarGolpes();

		expect(contexto.fuentes[0].parada).toBe(2.5);
		expect(contexto.fuentes[1].parada).toBeNull();
	});

	it('un barrido que ya sonaba recibe su fundido y un bombo no', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		contexto.currentTime = 2;
		mesa.golpe('barrido', -1);
		contexto.currentTime = 2.9;
		mesa.golpe('bombo', -100);
		contexto.currentTime = 3;

		mesa.cancelarGolpes();

		expect(contexto.fuentes[0].parada).toBeCloseTo(3.08, 5);
		const fundido = contexto.ganancias[1].gain.cambios.at(-1);
		expect(fundido?.valor).toBe(0);
		expect(fundido?.cuando).toBeCloseTo(3.08, 5);
		expect(contexto.fuentes[1].parada).toBeNull();
	});
});

describe('P4: la canción arranca a la hora y en compases enteros', () => {
	it('arranca en desde, a la velocidad pedida y con bucle de 0 a duración', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		expect(await mesa.cargarCancion('a.ogg')).toBe(true);

		expect(
			mesa.ponerCancion({
				...opciones,
				velocidad: 1.0286,
				desde: 8
			})
		).toBe(true);

		const fuente = contexto.fuentes[0];
		expect(fuente.inicio?.cuando).toBe(2);
		expect(fuente.inicio?.desde).toBe(8);
		expect(fuente.loop).toBe(true);
		expect(fuente.loopStart).toBe(0);
		expect(fuente.loopEnd).toBe(32);
		expect(fuente.playbackRate.value).toBeCloseTo(1.0286, 4);
	});

	it('segundoDeCancion cuenta la velocidad y da la vuelta al pasar la duración', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		mesa.ponerCancion({ ...opciones, velocidad: 1.0286, desde: 8 });
		contexto.currentTime = 12;

		expect(mesa.segundoDeCancion()).toBeCloseTo(18.286, 3);

		mesa.ponerCancion({ ...opciones, archivo: 'a.ogg', duracion: 10, desde: 0 });
		contexto.currentTime = 14;

		expect(mesa.segundoDeCancion()).toBeCloseTo(2, 5);
	});

	it('la anterior se apaga después del fundido y una canción no cargada no la toca', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		await mesa.cargarCancion('b.ogg');
		mesa.ponerCancion(opciones);
		contexto.currentTime = 3;

		mesa.ponerCancion({ ...opciones, archivo: 'b.ogg', enMs: 1000 });
		const anterior = contexto.fuentes[0];
		expect(anterior.parada).toBeCloseTo(4.03, 5);

		expect(mesa.ponerCancion({ ...opciones, archivo: 'no-cargada.ogg' })).toBe(false);
		expect(contexto.fuentes).toHaveLength(2);
	});

	it('la canción que suena no se descarta al cargar las dos siguientes', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		mesa.ponerCancion(opciones);
		await mesa.cargarCancion('b.ogg');
		await mesa.cargarCancion('c.ogg');

		expect(mesa.ponerCancion({ ...opciones, archivo: 'a.ogg' })).toBe(true);
	});
});

describe('el fundido de entrada no se come el primer pulso', () => {
	it('desde el segundo 0 arranca a volumen sin rampa', async () => {
		localStorage.setItem('volumen-musica', '0.2');
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');

		mesa.ponerCancion(opciones);

		const cambios = contexto.ganancias[1].gain.cambios;
		expect(cambios).toHaveLength(1);
		expect(cambios[0].metodo).toBe('valor');
		expect(cambios[0].valor).toBe(1);
		expect(cambios[0].cuando).toBe(2);
		expect(contexto.ganancias[0].gain.valorEn(2.35)).toBeCloseTo(0.234, 5);
	});

	it('desde otro punto sube en 5 ms', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');

		mesa.ponerCancion({ ...opciones, desde: 8 });

		expect(contexto.ganancias[1].gain.cambios.at(-1)).toMatchObject({
			metodo: 'rampa',
			valor: 1,
			cuando: 2.005
		});
	});
});

describe('P5: la canción mantiene un solo volumen', () => {
	it('usa volumenMusica por 1,17 y deja el filtro en 20000', async () => {
		localStorage.setItem('volumen-musica', '0.2');
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		mesa.ponerCancion(opciones);

		expect(contexto.ganancias[0].gain.cambios.at(-1)?.valor).toBeCloseTo(0.234, 5);
		expect(contexto.filtros[0].frequency.value).toBe(20000);
	});

	it('no baja ni cierra el filtro al pasar el tiempo', async () => {
		localStorage.setItem('volumen-musica', '0.2');
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		mesa.ponerCancion(opciones);
		contexto.currentTime = 2.35;

		expect(contexto.ganancias[0].gain.valorEn(2.35)).toBeCloseTo(0.234, 5);
		expect(contexto.filtros[0].frequency.value).toBe(20000);
		expect(contexto.filtros[0].frequency.cambios).toEqual([]);
	});

	it('los golpes y la canción pasan por el compresor final', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		mesa.golpe('caja', 0);
		await mesa.cargarCancion('a.ogg');
		mesa.ponerCancion(opciones);

		const compresor = contexto.compresor;
		expect(compresor).not.toBeNull();
		expect(compresor?.threshold.value).toBe(-3);
		expect(compresor?.knee.value).toBe(0);
		expect(compresor?.ratio.value).toBe(20);
		expect(compresor?.attack.value).toBeCloseTo(0.002, 5);
		expect(compresor?.release.value).toBeCloseTo(0.1, 5);
		expect(contexto.ganancias[1].conexiones[0]).toBe(compresor);
		expect(contexto.ganancias[0].conexiones[0]).toBe(compresor);
		expect(contexto.ganancias[2].conexiones[0]).toBe(contexto.filtros[0]);
		expect(contexto.filtros[0].conexiones[0]).toBe(contexto.ganancias[0]);
		expect(compresor?.conexiones[0]).toBe(contexto.destination);
	});
});

describe('volumen único de la canción', () => {
	it('al cambiar de canción no cambia la ganancia ni el filtro, y atenuar baja a la mitad', async () => {
		localStorage.setItem('volumen-musica', '0.2');
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		await mesa.cargarCancion('b.ogg');
		mesa.ponerCancion(opciones);
		const tramo = contexto.ganancias[0];
		const filtro = contexto.filtros[0];

		mesa.ponerCancion({ ...opciones, archivo: 'b.ogg', enMs: 1000 });
		contexto.currentTime = 3.1;

		expect(tramo.gain.valorEn(3.1)).toBeCloseTo(0.234, 5);
		expect(filtro.frequency.value).toBe(20000);
		expect(filtro.frequency.cambios).toEqual([]);
		mesa.atenuarCancion(true);
		expect(tramo.gain.valorEn(3.45)).toBeCloseTo(0.117, 5);
	});
});

describe('P6: la app en segundo plano', () => {
	it('dormir suspende y despertar reanuda sin cortar la canción', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		mesa.ponerCancion(opciones);

		mesa.dormir();

		expect(contexto.suspensiones).toBe(1);
		expect(contexto.fuentes[0].parada).toBeNull();
		mesa.despertar();
		expect(contexto.reanudaciones).toBe(2);
	});

	it('despertar una mesa apagada o nunca encendida no hace nada', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);

		mesa.despertar();

		expect(contexto.reanudaciones).toBe(0);
		await mesa.encender();
		mesa.apagar();
		mesa.despertar();
		expect(contexto.reanudaciones).toBe(1);
	});
});

describe('P7: ninguna llamada lanza', () => {
	it('sin AudioContext la mesa sigue en silencio', async () => {
		vi.stubGlobal('AudioContext', undefined);
		const mesa = crearMesa();

		await expect(mesa.encender()).resolves.toBeUndefined();
		expect(() => mesa.golpe('caja', 0)).not.toThrow();
		expect(() => mesa.cancelarGolpes()).not.toThrow();
		expect(mesa.ponerCancion(opciones)).toBe(false);
		expect(mesa.segundoDeCancion()).toBeNull();
		expect(() => mesa.atenuarCancion(true)).not.toThrow();
		expect(() => mesa.quitarCancion(100)).not.toThrow();
		expect(() => mesa.apagar()).not.toThrow();
		await expect(mesa.cargarCancion('a.ogg')).resolves.toBe(false);
	});

	it('un fetch que falla deja la mesa en silencio sin rechazar', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => {
				throw new Error('sin red');
			})
		);
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);

		await expect(mesa.encender()).resolves.toBeUndefined();
		await expect(mesa.cargarCancion('a.ogg')).resolves.toBe(false);
		expect(contexto.fuentes).toHaveLength(0);
	});

	it('un archivo que no se puede decodificar no lanza y los demás siguen', async () => {
		const contexto = new ContextoFalso();
		contexto.fallaDecodificacion = true;
		const mesa = mesaCon(contexto);

		await expect(mesa.encender()).resolves.toBeUndefined();
		await expect(mesa.cargarCancion('a.ogg')).resolves.toBe(false);
		expect(() => mesa.golpe('caja', 0)).not.toThrow();
	});
});

describe('encendido que no espera al gesto', () => {
	it('encender no espera a que resume termine', async () => {
		const contexto = new ContextoFalso();
		contexto.resume = () => new Promise<void>(() => {});
		const mesa = mesaCon(contexto);

		const encendiendo = mesa.encender();

		expect(contexto.compresor).not.toBeNull();
		await encendiendo;
	});

	it('apagar mientras bajan los golpes deja la mesa apagada', async () => {
		const contexto = new ContextoFalso();
		let liberar!: () => void;
		const espera = new Promise<void>((resolver) => {
			liberar = resolver;
		});
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => {
				await espera;
				return { ok: true, arrayBuffer: async () => new DatosFalso('caja.ogg') };
			})
		);
		const mesa = mesaCon(contexto);
		const encendiendo = mesa.encender();

		mesa.apagar();
		liberar();
		await encendiendo;

		mesa.golpe('caja', 0);
		expect(contexto.fuentes).toHaveLength(0);
	});
});

describe('la lista de golpes no crece durante la serie', () => {
	it('un golpe que termina deja de contar como pendiente', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		contexto.currentTime = 2;
		mesa.golpe('caja', 5000);
		const fuente = contexto.fuentes[0];

		expect(fuente.onended).toBeTypeOf('function');
		fuente.onended?.();
		contexto.currentTime = 7;
		mesa.cancelarGolpes();
		expect(fuente.parada).toBeNull();
	});
});

describe('los cambios de volumen no dejan rampas viejas', () => {
	it('atenuar y desatenuar cancela la rampa anterior', async () => {
		localStorage.setItem('volumen-musica', '0.2');
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		mesa.ponerCancion(opciones);
		mesa.atenuarCancion(true);
		contexto.currentTime = 2.1;

		mesa.atenuarCancion(false);

		expect(contexto.ganancias[0].gain.cancelaciones).toContain(2.1);
		expect(
			contexto.ganancias[0].gain.cambios.some(
				(cambio) => cambio.metodo === 'rampa' && Math.abs(cambio.valor - 0.117) < 1e-9
			)
		).toBe(false);
	});

	it('el relevo y la quita cancelan lo que quedaba programado', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		await mesa.cargarCancion('b.ogg');
		mesa.ponerCancion(opciones);
		mesa.atenuarCancion(true);
		contexto.currentTime = 2.1;

		mesa.ponerCancion({ ...opciones, archivo: 'b.ogg', enMs: 100 });
		expect(contexto.ganancias[0].gain.cancelaciones).toContain(2.2);

		contexto.currentTime = 2.2;
		mesa.quitarCancion(100);
		expect(contexto.ganancias[2].gain.cancelaciones).toContain(2.2);
	});
});

describe('P3: al salir no queda nada sonando en la sesión siguiente', () => {
	it('apagar desconecta el compresor y el fundido de la canción llega a cero', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		mesa.ponerCancion(opciones);
		const compresor = contexto.compresor;
		const tramo = contexto.ganancias[0];
		const propia = contexto.ganancias[1];
		contexto.currentTime = 3;

		mesa.quitarCancion(2500);

		expect(tramo.gain.valorEn(5.5)).toBeCloseTo(0, 5);
		expect(propia.gain.valorEn(5.5)).toBeCloseTo(0, 5);
		expect(contexto.fuentes[0].parada).toBeCloseTo(5.5, 5);

		mesa.apagar();

		expect(compresor?.desconectado).toBe(true);
		expect(contexto.compresores).toHaveLength(1);
		await mesa.encender();
		expect(contexto.compresores).toHaveLength(2);
		expect(contexto.compresor).not.toBe(compresor);
		expect(mesa.segundoDeCancion()).toBeNull();
		expect(contexto.fuentes).toHaveLength(1);
	});

	it('un golpe que ya empezó tampoco llega a la salida', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		contexto.currentTime = 2;
		mesa.golpe('barrido', -1);
		mesa.golpe('caja', 5000);
		const compresor = contexto.compresor;

		mesa.apagar();

		expect(contexto.fuentes[1].parada).toBe(2);
		expect(compresor?.desconectado).toBe(true);
	});
});

describe('P4: pausar o quitar la música calla lo que suena y lo que entra', () => {
	it('el tramo común mantiene el volumen elegido al poner otra canción', async () => {
		localStorage.setItem('volumen-musica', '0.2');
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		await mesa.cargarCancion('b.ogg');
		mesa.ponerCancion(opciones);
		const tramo = contexto.ganancias[0];
		const propia = contexto.ganancias[1];

		expect(tramo.gain.valorEn(2)).toBeCloseTo(0.234, 5);
		mesa.ponerCancion({ ...opciones, archivo: 'b.ogg', enMs: 1000 });
		expect(tramo.gain.valorEn(2.35)).toBeCloseTo(0.234, 5);
		expect(propia.gain.valorEn(3.03)).toBeCloseTo(0, 5);
	});

	it('la que entra fija el volumen del tramo en su instante y la que sale baja la suya', async () => {
		localStorage.setItem('volumen-musica', '0.2');
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		await mesa.cargarCancion('b.ogg');
		mesa.ponerCancion(opciones);
		const tramo = contexto.ganancias[0];
		const queSale = contexto.ganancias[1];

		mesa.ponerCancion({ ...opciones, archivo: 'b.ogg', enMs: 1000 });

		expect(tramo.gain.cancelaciones).toContain(3);
		expect(tramo.gain.valorEn(3)).toBeLessThanOrEqual(0.234);
		expect(queSale.gain.valorEn(3.03)).toBeCloseTo(0, 5);
		expect(contexto.ganancias[2].gain.valorEn(3)).toBeCloseTo(1, 5);
	});

	it('quitar la música baja el tramo común en el fundido pedido', async () => {
		localStorage.setItem('volumen-musica', '0.2');
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		mesa.ponerCancion(opciones);

		mesa.quitarCancion(200);

		expect(contexto.ganancias[0].gain.valorEn(2.2)).toBeCloseTo(0, 5);
	});
});

describe('la canción nueva arranca en el mismo volumen desde el primer instante', () => {
	it('el tramo y el filtro siguen iguales cuando entra la nueva', async () => {
		localStorage.setItem('volumen-musica', '0.2');
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		await mesa.cargarCancion('b.ogg');
		mesa.ponerCancion(opciones);
		mesa.ponerCancion({ ...opciones, archivo: 'b.ogg', enMs: 1000 });
		const tramo = contexto.ganancias[0];
		const filtro = contexto.filtros[0];

		expect(tramo.gain.valorEn(2.999)).toBeCloseTo(0.234, 5);
		expect(filtro.frequency.valorEn(2.999)).toBeCloseTo(20000, 5);
		expect(tramo.gain.valorEn(3)).toBeCloseTo(0.234, 5);
		expect(filtro.frequency.valorEn(3)).toBeCloseTo(20000, 5);
	});

	it('tras quitarCancion conserva el silencio hasta que entra y fija el volumen', async () => {
		localStorage.setItem('volumen-musica', '0.2');
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		mesa.ponerCancion(opciones);
		mesa.quitarCancion(200);
		contexto.currentTime = 3.1;
		mesa.ponerCancion({ ...opciones, enMs: 1000 });

		expect(contexto.ganancias[0].gain.valorEn(4.099)).toBeCloseTo(0, 5);
		expect(contexto.ganancias[0].gain.valorEn(4.1)).toBeCloseTo(0.234, 5);
	});
});

describe('atenuar la canción', () => {
	it('baja a la mitad con el fundido de nivel y sin tocar el filtro', async () => {
		localStorage.setItem('volumen-musica', '0.2');
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		mesa.ponerCancion(opciones);
		const filtro = contexto.filtros[0];
		const cambiosFiltro = filtro.frequency.cambios.length;
		contexto.currentTime = 2.1;

		mesa.atenuarCancion(true);

		const volumen = contexto.ganancias[0].gain.cambios.at(-1);
		expect(volumen?.valor).toBeCloseTo(0.117, 5);
		expect(volumen?.cuando).toBeCloseTo(2.45, 5);
		expect(filtro.frequency.cambios).toHaveLength(cambiosFiltro);
		expect(filtro.frequency.value).toBe(20000);
	});

	it('atenuar deja el filtro en 20000', async () => {
		localStorage.setItem('volumen-musica', '0.2');
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		mesa.ponerCancion(opciones);
		const filtro = contexto.filtros[0];
		const cambiosFiltro = filtro.frequency.cambios.length;

		mesa.atenuarCancion(true);

		expect(contexto.ganancias[0].gain.cambios.at(-1)?.valor).toBeCloseTo(0.117, 5);
		expect(filtro.frequency.cambios).toHaveLength(cambiosFiltro);
		expect(filtro.frequency.value).toBe(20000);
	});

	it('desatenuar vuelve al volumen elegido', async () => {
		localStorage.setItem('volumen-musica', '0.2');
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		mesa.ponerCancion(opciones);

		mesa.atenuarCancion(true);
		mesa.atenuarCancion(false);

		expect(contexto.ganancias[0].gain.cambios.at(-1)?.valor).toBeCloseTo(0.234, 5);
		expect(contexto.filtros[0].frequency.value).toBe(20000);
	});

	it('una canción nueva entra en el volumen atenuado sin cambiar el filtro', async () => {
		localStorage.setItem('volumen-musica', '0.2');
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		await mesa.cargarCancion('b.ogg');
		mesa.ponerCancion(opciones);
		mesa.atenuarCancion(true);
		contexto.currentTime = 3;

		mesa.ponerCancion({ ...opciones, archivo: 'b.ogg', enMs: 1000 });

		const cambio = contexto.ganancias[0].gain.cambios.at(-1);
		expect(cambio).toMatchObject({ metodo: 'valor', cuando: 4 });
		expect(cambio?.valor).toBeCloseTo(0.117, 5);
		expect(contexto.filtros[0].frequency.value).toBe(20000);
	});

	it('apagar y encender suelta la atenuación y la canción entra al volumen elegido', async () => {
		localStorage.setItem('volumen-musica', '0.2');
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		mesa.ponerCancion(opciones);
		mesa.atenuarCancion(true);

		mesa.apagar();
		await mesa.encender();
		const tramo = contexto.ganancias.at(-1) as GananciaFalso;
		await mesa.cargarCancion('a.ogg');
		mesa.ponerCancion(opciones);

		expect(tramo.gain.value).toBeCloseTo(0.234, 5);
	});

	it('atenuar sin canción y durante el fundido no cancela ni mueve la ganancia del tramo', async () => {
		localStorage.setItem('volumen-musica', '0.2');
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		const tramo = contexto.ganancias[0];

		mesa.atenuarCancion(true);

		expect(tramo.gain.cancelaciones).toEqual([]);
		expect(tramo.gain.cambios).toEqual([]);
		mesa.ponerCancion(opciones);
		mesa.quitarCancion(200);
		const cancelaciones = tramo.gain.cancelaciones.length;
		const cambios = tramo.gain.cambios.length;
		contexto.currentTime = 2.1;

		mesa.atenuarCancion(false);

		expect(tramo.gain.cancelaciones).toHaveLength(cancelaciones);
		expect(tramo.gain.cambios).toHaveLength(cambios);
		expect(tramo.gain.valorEn(2.2)).toBeCloseTo(0, 5);
	});
});

describe('P5: como mucho dos canciones decodificadas', () => {
	it('al relevar una canción se suelta la anterior y queda la que suena con la última cargada', async () => {
		const contexto = new ContextoFalso();
		const mesa = mesaCon(contexto);
		await mesa.encender();
		await mesa.cargarCancion('a.ogg');
		mesa.ponerCancion(opciones);
		await mesa.cargarCancion('b.ogg');
		mesa.ponerCancion({ ...opciones, archivo: 'b.ogg' });

		const peticiones = vi.mocked(fetch);
		peticiones.mockClear();
		expect(await mesa.cargarCancion('a.ogg')).toBe(true);
		expect(peticiones).toHaveBeenCalledTimes(1);

		await mesa.cargarCancion('c.ogg');
		peticiones.mockClear();
		expect(await mesa.cargarCancion('b.ogg')).toBe(true);
		expect(peticiones).not.toHaveBeenCalled();
	});
});
