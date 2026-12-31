import { describe, it, expect } from 'vitest';
import { M } from './ui';
import { KIN_PESTANAS } from './kin-pestanas';
import {
	fallosCitas, fallosFrasesIncompletas, fallosLongitud, fallosPuntosSuspensivos,
	fallosVoseo, literalesDeCodigo, type Entrada,
} from './redaccion-ayudas';

describe('M.progreso - textos de la semana, la racha y el historial', () => {
	it('la semana dice cuántos días entrenados y qué falta', () => {
		expect(M.progreso.semanaTitulo).toBe('Esta semana');
		expect(M.progreso.diasEntrenados(1, 2)).toBe('Días entrenados: 1 de 2.');
		expect(M.progreso.diasEntrenados(3, 2)).toBe('Días entrenados: 3.');
		expect(M.progreso.semanaCompleta).toBe('Semana completa.');
		expect(M.progreso.faltanDias(1)).toBe('Falta 1 día para completar la semana.');
		expect(M.progreso.faltanDias(2)).toBe('Faltan 2 días para completar la semana.');
		expect(M.progreso.semanaPerdida).toBe('Esta semana ya no se completa. El lunes empieza otra.');
		expect(M.progreso.diaRepetido).toBe('Dos sesiones en el mismo día cuentan como un solo día.');
	});

	it('la racha dice la cantidad y explica qué la suma y qué la corta', () => {
		expect(M.progreso.rachaTitulo).toBe('Racha');
		expect(M.progreso.rachaSemanas(0)).toBe('0 semanas');
		expect(M.progreso.rachaSemanas(1)).toBe('1 semana');
		expect(M.progreso.rachaSemanas(3)).toBe('3 semanas seguidas');
		expect(M.progreso.rachaExplicacion(2)).toBe(
			'Cada semana en la que entrenas al menos 2 días suma una. Si una semana no llegas, la racha vuelve a cero.',
		);
		expect(M.progreso.rachaExplicacion(1)).toBe(
			'Cada semana en la que entrenas al menos 1 día suma una. Si una semana no llegas, la racha vuelve a cero.',
		);
	});

	it('los encabezados de semana y las filas con hora se leen enteros', () => {
		const ahora = new Date(2026, 11, 25, 12).getTime();
		const esta = new Date(2026, 11, 21).getTime();
		const pasada = new Date(2026, 11, 14).getTime();
		const vieja = new Date(2025, 11, 1).getTime();
		expect(M.progreso.nombreSemana(esta, ahora)).toBe('Esta semana');
		expect(M.progreso.nombreSemana(pasada, ahora)).toBe('Semana pasada');
		expect(M.progreso.nombreSemana(new Date(2026, 11, 7).getTime(), ahora)).toBe('Semana del 7 de diciembre');
		expect(M.progreso.nombreSemana(vieja, ahora)).toBe('Semana del 1 de diciembre de 2025');
		expect(M.progreso.tituloSemana('Esta semana', 1, 2, false)).toBe('Esta semana, 1 de 2 días');
		expect(M.progreso.tituloSemana('Semana pasada', 2, 2, true)).toBe('Semana pasada, completa');
		expect(M.progreso.tituloSemana('Semana del 7 de diciembre', 1, 2, false)).toBe('Semana del 7 de diciembre, 1 de 2 días');
		expect(M.progreso.tituloFilaConHora('Martes 22 de diciembre', '21:45')).toBe('Martes 22 de diciembre, 21:45');
	});
});

function frasesDeKinEnProgreso(): Entrada[] {
	const p = KIN_PESTANAS.progreso;
	const c = p.conRacha;
	const r = p.rachaPerdida;
	const t = p.retomando;
	const s = p.sinRachaAun;
	const n = p.sinSesiones;
	const d = p.trasDolor;
	return [
		{ clave: 'M.kin.progreso.baldosaNoLlega', valor: p.baldosaNoLlega('Ana') },
		{ clave: 'M.kin.progreso.conRacha.saludo(1)', valor: c.saludo(1, 'Ana') },
		{ clave: 'M.kin.progreso.conRacha.saludo(3)', valor: c.saludo(3, 'Ana') },
		{ clave: 'M.kin.progreso.conRacha.saludo(9)', valor: c.saludo(9, 'Ana') },
		{ clave: 'M.kin.progreso.conRacha.semana(1)', valor: c.semana(1, 3, 'Ana') },
		{ clave: 'M.kin.progreso.conRacha.semana(0)', valor: c.semana(0, 3, 'Ana') },
		{ clave: 'M.kin.progreso.conRacha.lejos', valor: c.lejos('2 horas y 5 minutos', 'Ana') },
		{ clave: 'M.kin.progreso.conRacha.tantear', valor: c.tantear(3) },
		{ clave: 'M.kin.progreso.conRacha.festejar(mejor)', valor: c.festejar(3, 5, 'Ana', true) },
		{ clave: 'M.kin.progreso.conRacha.festejar(igual)', valor: c.festejar(3, 3, 'Ana', false) },
		{ clave: 'M.kin.progreso.rachaPerdida.saludo', valor: r.saludo('Ana') },
		{ clave: 'M.kin.progreso.rachaPerdida.suspirar(1)', valor: r.suspirar(1) },
		{ clave: 'M.kin.progreso.rachaPerdida.suspirar(5)', valor: r.suspirar(5) },
		{ clave: 'M.kin.progreso.rachaPerdida.buscar', valor: r.buscar(8, 'Ana') },
		{ clave: 'M.kin.progreso.rachaPerdida.animarse(varias)', valor: r.animarse(2, 3, 'Ana') },
		{ clave: 'M.kin.progreso.rachaPerdida.animarse(una)', valor: r.animarse(1, 2, 'Ana') },
		{ clave: 'M.kin.progreso.rachaPerdida.animarse(no)', valor: r.animarse(3, 1, 'Ana') },
		{ clave: 'M.kin.progreso.retomando.saludo', valor: t.saludo(1, 3, true, 'Ana') },
		{ clave: 'M.kin.progreso.retomando.saludo(no)', valor: t.saludo(1, 3, false, 'Ana') },
		{ clave: 'M.kin.progreso.retomando.contar(varias)', valor: t.contar(4) },
		{ clave: 'M.kin.progreso.retomando.contar(una)', valor: t.contar(1) },
		{ clave: 'M.kin.progreso.retomando.sesiones', valor: t.sesiones(12, 'Ana') },
		{ clave: 'M.kin.progreso.sinRachaAun.saludo', valor: s.saludo(true, 'Ana') },
		{ clave: 'M.kin.progreso.sinRachaAun.saludo(no)', valor: s.saludo(false, 'Ana') },
		{ clave: 'M.kin.progreso.sinRachaAun.contar', valor: s.contar(1, 3, 'Ana') },
		{ clave: 'M.kin.progreso.sinRachaAun.rascar', valor: s.rascar('45 minutos') },
		{ clave: 'M.kin.progreso.sinSesiones.saludo', valor: n.saludo('Ana') },
		{ clave: 'M.kin.progreso.sinSesiones.contar(3)', valor: n.contar(3) },
		{ clave: 'M.kin.progreso.sinSesiones.contar(1)', valor: n.contar(1) },
		{ clave: 'M.kin.progreso.sinSesiones.animarse', valor: n.animarse('Ana') },
		{ clave: 'M.kin.progreso.trasDolor.saludo', valor: d.saludo('Ana') },
		{ clave: 'M.kin.progreso.trasDolor.saludar', valor: d.saludar },
	];
}

describe('redacción de las frases de Kin en Progreso', () => {
	it('las citas nombran texto de la app', () => {
		const lits = literalesDeCodigo();
		expect(lits.size).toBeGreaterThan(0);
		expect(fallosCitas(frasesDeKinEnProgreso(), lits)).toEqual([]);
	});

	it('usa puntos suspensivos con un solo carácter', () => {
		expect(fallosPuntosSuspensivos(frasesDeKinEnProgreso())).toEqual([]);
	});

	it('no usa voseo, inválid, incorrect, clic, arriba ni abajo', () => {
		expect(fallosVoseo(frasesDeKinEnProgreso())).toEqual([]);
	});

	it('ninguna oración pasa de 40 palabras', () => {
		expect(fallosLongitud(frasesDeKinEnProgreso())).toEqual([]);
	});

	it('sin llaves, sin undefined, sin espacios dobles ni coma suelta, y con mayúscula inicial', () => {
		expect(fallosFrasesIncompletas(frasesDeKinEnProgreso())).toEqual([]);
	});
});
