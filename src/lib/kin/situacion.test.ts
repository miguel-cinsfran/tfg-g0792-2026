import { describe, it, expect } from 'vitest';
import { inicioDia, inicioSemana } from '$lib/motor/racha';
import type { SesionCompletada } from '$lib/motor/schema';
import { fraseDeKin, situacionDeKin } from './situacion';

const LUNES = new Date(2026, 11, 1);
LUNES.setDate(LUNES.getDate() - ((LUNES.getDay() + 6) % 7));
const AHORA = new Date(LUNES);
AHORA.setDate(AHORA.getDate() + 5);
AHORA.setHours(12, 0, 0, 0);
const HOY = AHORA.getTime();

function diaDeSemana(indice: number): number {
	const fecha = new Date(LUNES);
	fecha.setDate(fecha.getDate() + indice);
	fecha.setHours(12, 0, 0, 0);
	return fecha.getTime();
}

function sesion(fecha: number, cancelada = false): SesionCompletada {
	return {
		id: `s-${fecha}-${cancelada}`,
		fecha,
		tipo: 'FULL_BODY',
		ejercicios: [],
		duracion_minutos: 20,
		cancelada_por_dolor: cancelada,
	};
}

function situacion(
	historial: SesionCompletada[],
	aMedias = false,
	diasSemana = 3,
	ahora = HOY,
) {
	return situacionDeKin({ aMedias, historial, diasSemana, ahora });
}

describe('situacionDeKin - una situación por caso', () => {
	it('aMedias con una sesión en curso, aunque haya entrenado hoy', () => {
		expect(situacion([sesion(HOY)], true, 1)).toBe('aMedias');
	});

	it('trasDolor con una cancelada por dolor como sesión más reciente', () => {
		expect(situacion([sesion(HOY, true)], false, 1)).toBe('trasDolor');
	});

	it('primera sin ninguna sesión completada', () => {
		expect(situacion([])).toBe('primera');
	});

	it('completoHoy con la meta de la semana cubierta hoy', () => {
		expect(situacion([sesion(HOY)], false, 1)).toBe('completoHoy');
	});

	it('entrenoHoy con una sesión hoy sin llegar a la meta', () => {
		expect(situacion([sesion(HOY)], false, 3)).toBe('entrenoHoy');
	});

	it('semanaCompleta con la meta cubierta sin haber entrenado hoy', () => {
		expect(situacion([sesion(diaDeSemana(0)), sesion(diaDeSemana(1))], false, 2)).toBe(
			'semanaCompleta',
		);
	});

	it('volvio con más de siete días desde la última completada', () => {
		expect(situacion([sesion(HOY - 10 * 86_400_000)], false, 3)).toBe('volvio');
	});

	it('faltaUna con una sesión hecha esta semana y una para la meta', () => {
		expect(situacion([sesion(diaDeSemana(0)), sesion(diaDeSemana(1))], false, 3)).toBe(
			'faltaUna',
		);
	});

	it('semanaNueva con una sesión reciente de la semana pasada', () => {
		expect(situacion([sesion(diaDeSemana(-1))], false, 3)).toBe('semanaNueva');
	});

	it('normal con alguna sesión esta semana sin llegar a faltaUna', () => {
		expect(situacion([sesion(diaDeSemana(0))], false, 4)).toBe('normal');
	});
});

describe('situacionDeKin - el orden cuando se cumplen dos', () => {
	it('aMedias precede a trasDolor', () => {
		expect(situacion([sesion(HOY, true)], true, 1)).toBe('aMedias');
	});

	it('trasDolor precede a primera', () => {
		expect(situacion([sesion(HOY, true)], false, 3)).toBe('trasDolor');
	});

	it('completoHoy precede a entrenoHoy', () => {
		expect(situacion([sesion(HOY)], false, 1)).toBe('completoHoy');
	});

	it('volvio precede a faltaUna', () => {
		expect(situacion([sesion(HOY - 10 * 86_400_000), sesion(diaDeSemana(0))], false, 2)).toBe(
			'volvio',
		);
	});
});

describe('fraseDeKin - una frase por día', () => {
	it('entrenaHoy dice lo mismo a las 0:05 y a las 23:55 del mismo día', () => {
		const madrugada = new Date(LUNES);
		madrugada.setDate(madrugada.getDate() + 5);
		madrugada.setHours(0, 5, 0, 0);
		const noche = new Date(madrugada);
		noche.setHours(23, 55, 0, 0);
		expect(fraseDeKin('entrenoHoy', { racha: 0, ahora: madrugada.getTime() })).toBe(
			fraseDeKin('entrenoHoy', { racha: 0, ahora: noche.getTime() }),
		);
	});

	it('normal cambia de frase al día siguiente', () => {
		const hoy = new Date(HOY);
		const manana = new Date(HOY);
		manana.setDate(manana.getDate() + 1);
		expect(fraseDeKin('normal', { racha: 0, ahora: hoy.getTime() })).not.toBe(
			fraseDeKin('normal', { racha: 0, ahora: manana.getTime() }),
		);
	});

	it('faltaUna sin racha no dice la frase de la racha', () => {
		const frase = fraseDeKin('faltaUna', { racha: 0, ahora: HOY });
		expect(frase).not.toContain('racha');
		for (let dia = 1; dia <= 31; dia++) {
			const fecha = new Date(LUNES);
			fecha.setDate(fecha.getDate() + dia);
			expect(fraseDeKin('faltaUna', { racha: 0, ahora: fecha.getTime() })).not.toContain(
				'racha',
			);
		}
	});

	it('faltaUna con racha alterna las dos frases según el día', () => {
		const vistas = new Set<string>();
		for (let dia = 0; dia < 4; dia++) {
			const fecha = new Date(LUNES);
			fecha.setDate(fecha.getDate() + dia);
			vistas.add(fraseDeKin('faltaUna', { racha: 2, ahora: fecha.getTime() }));
		}
		expect(vistas.size).toBe(2);
	});
});

describe('entrenoHoy - la misma señal que sienta a Kin', () => {
	it('cuenta solo las sesiones completadas del día local', () => {
		expect(inicioDia(HOY)).toBe(inicioDia(HOY + 1000));
		expect(situacion([sesion(HOY)], false, 3)).toBe('entrenoHoy');
		expect(situacion([sesion(HOY, true)], false, 3)).not.toBe('entrenoHoy');
	});

	it('inicioSemana agrupa las sesiones del mismo lunes', () => {
		expect(inicioSemana(diaDeSemana(0))).toBe(inicioSemana(HOY));
		expect(inicioSemana(diaDeSemana(-1))).not.toBe(inicioSemana(HOY));
	});
});
