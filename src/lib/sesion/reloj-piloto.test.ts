import { describe, it, expect } from 'vitest';
import { crearRelojPiloto } from './reloj-piloto';
import type { TemporizadorPiloto } from './reloj-piloto';

function crearSimulado() {
	let siguiente = 1;
	const latidos = new Map<number, () => void>();
	const temporizador: TemporizadorPiloto = {
		programar: (latido: () => void, _ms: number): unknown => {
			const id = siguiente++;
			latidos.set(id, latido);
			return id;
		},
		cancelar: (id: unknown): void => {
			latidos.delete(id as number);
		},
	};
	return {
		temporizador,
		latir: (veces = 1): void => {
			for (let i = 0; i < veces; i++) {
				for (const latido of [...latidos.values()]) latido();
			}
		},
		activos: (): number => latidos.size,
	};
}

describe('preparar', () => {
	it('cuenta hacia atrás por segundo y termina', () => {
		const sim = crearSimulado();
		const segundos: number[] = [];
		let termino = 0;
		const reloj = crearRelojPiloto(
			{ alSegundo: (r) => segundos.push(r), alTerminar: () => termino++ },
			sim.temporizador,
		);
		reloj.iniciar({ tipo: 'preparar', segundos: 3 });
		sim.latir(1);
		expect(segundos).toEqual([2]);
		sim.latir(2);
		expect(segundos).toEqual([2, 1, 0]);
		expect(termino).toBe(1);
	});

	it('avisa en cada uno de los tres últimos segundos', () => {
		const sim = crearSimulado();
		const ultimos: number[] = [];
		const reloj = crearRelojPiloto({ alUltimosTres: (s) => ultimos.push(s) }, sim.temporizador);
		reloj.iniciar({ tipo: 'preparar', segundos: 5 });
		sim.latir(2);
		expect(ultimos).toEqual([3]);
		sim.latir(2);
		expect(ultimos).toEqual([3, 2, 1]);
		sim.latir(1);
		expect(ultimos).toEqual([3, 2, 1]);
	});
});

describe('sostener', () => {
	it('cuenta por segundo sin aviso de últimos tres y termina', () => {
		const sim = crearSimulado();
		const segundos: number[] = [];
		const ultimos: number[] = [];
		let termino = 0;
		const reloj = crearRelojPiloto(
			{
				alSegundo: (r) => segundos.push(r),
				alUltimosTres: (s) => ultimos.push(s),
				alTerminar: () => termino++,
			},
			sim.temporizador,
		);
		reloj.iniciar({ tipo: 'sostener', segundos: 2 });
		sim.latir(2);
		expect(segundos).toEqual([1, 0]);
		expect(ultimos).toEqual([]);
		expect(termino).toBe(1);
	});
});

describe('ritmo', () => {
	it('anuncia cada repetición al completarla, la última antes de terminar', () => {
		const sim = crearSimulado();
		const repeticiones: number[] = [];
		let termino = 0;
		const reloj = crearRelojPiloto(
			{ alRepeticion: (n) => repeticiones.push(n), alTerminar: () => termino++ },
			sim.temporizador,
		);
		reloj.iniciar({ tipo: 'ritmo', repeticiones: 3, segundosPorRepeticion: 2 });
		expect(repeticiones).toEqual([]);
		sim.latir(4);
		expect(repeticiones).toEqual([1]);
		sim.latir(4);
		expect(repeticiones).toEqual([1, 2]);
		sim.latir(4);
		expect(repeticiones).toEqual([1, 2, 3]);
		expect(termino).toBe(1);
	});
});

describe('pausa', () => {
	it('pausar a mitad de una preparación sigue donde quedó', () => {
		const sim = crearSimulado();
		const segundos: number[] = [];
		let termino = 0;
		const reloj = crearRelojPiloto(
			{ alSegundo: (r) => segundos.push(r), alTerminar: () => termino++ },
			sim.temporizador,
		);
		reloj.iniciar({ tipo: 'preparar', segundos: 5 });
		sim.latir(2);
		expect(segundos).toEqual([4, 3]);
		reloj.pausar();
		sim.latir(5);
		expect(segundos).toEqual([4, 3]);
		expect(termino).toBe(0);
		reloj.reanudar();
		sim.latir(3);
		expect(segundos).toEqual([4, 3, 2, 1, 0]);
		expect(termino).toBe(1);
	});

	it('pausar a mitad de un ritmo no repite ni suma repeticiones', () => {
		const sim = crearSimulado();
		const repeticiones: number[] = [];
		let termino = 0;
		const reloj = crearRelojPiloto(
			{ alRepeticion: (n) => repeticiones.push(n), alTerminar: () => termino++ },
			sim.temporizador,
		);
		reloj.iniciar({ tipo: 'ritmo', repeticiones: 4, segundosPorRepeticion: 2 });
		sim.latir(6);
		expect(repeticiones).toEqual([1]);
		reloj.pausar();
		sim.latir(10);
		expect(repeticiones).toEqual([1]);
		expect(termino).toBe(0);
		reloj.reanudar();
		sim.latir(10);
		expect(repeticiones).toEqual([1, 2, 3, 4]);
		expect(termino).toBe(1);
	});

	it('reanudar sin pausar no reinicia la cuenta', () => {
		const sim = crearSimulado();
		const segundos: number[] = [];
		const reloj = crearRelojPiloto({ alSegundo: (r) => segundos.push(r) }, sim.temporizador);
		reloj.iniciar({ tipo: 'sostener', segundos: 3 });
		sim.latir(1);
		reloj.reanudar();
		sim.latir(1);
		expect(segundos).toEqual([2, 1]);
	});
});

describe('reiniciarRepeticion', () => {
	it('la repetición en curso vuelve a durar entera al reanudar', () => {
		const sim = crearSimulado();
		const repeticiones: number[] = [];
		const reloj = crearRelojPiloto({ alRepeticion: (n) => repeticiones.push(n) }, sim.temporizador);
		reloj.iniciar({ tipo: 'ritmo', repeticiones: 3, segundosPorRepeticion: 4 });
		sim.latir(6);
		expect(repeticiones).toEqual([]);
		reloj.pausar();
		reloj.reiniciarRepeticion();
		sim.latir(7);
		expect(repeticiones).toEqual([]);
		sim.latir(1);
		expect(repeticiones).toEqual([1]);
	});
});

describe('detener', () => {
	it('detenido no avisa más ni termina', () => {
		const sim = crearSimulado();
		const segundos: number[] = [];
		let termino = 0;
		const reloj = crearRelojPiloto(
			{ alSegundo: (r) => segundos.push(r), alTerminar: () => termino++ },
			sim.temporizador,
		);
		reloj.iniciar({ tipo: 'preparar', segundos: 3 });
		sim.latir(1);
		reloj.detener();
		sim.latir(5);
		expect(segundos).toEqual([2]);
		expect(termino).toBe(0);
		expect(sim.activos()).toBe(0);
	});
});
