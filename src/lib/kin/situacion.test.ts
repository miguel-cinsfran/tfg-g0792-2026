import { describe, it, expect } from 'vitest';
import { inicioDia, inicioSemana } from '$lib/motor/racha';
import type { SesionCompletada } from '$lib/motor/schema';
import { SALUDOS_KIN, type DatosSaludoKin } from '$lib/mensajes/saludos-kin';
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

function datos(overrides: Partial<DatosSaludoKin> = {}): DatosSaludoKin {
	return {
		nombre: 'Ana',
		ahora: HOY,
		diasSemana: 3,
		meta: 3,
		hechasSemana: 1,
		faltanSemana: 2,
		racha: 0,
		ejercicio: 'flexión en pared',
		aMediasFaltan: 3,
		diaUltima: 'martes',
		saludoTemporal: 'Buenas tardes',
		...overrides,
	};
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

	it('semanaNueva solo el lunes, con una sesión reciente de la semana pasada', () => {
		expect(situacion([sesion(diaDeSemana(-1))], false, 3, diaDeSemana(0))).toBe('semanaNueva');
	});

	it('semanaSinEmpezar de martes a domingo sin sesiones esta semana', () => {
		for (let dia = 1; dia < 7; dia += 1) {
			expect(situacion([sesion(diaDeSemana(-1))], false, 3, diaDeSemana(dia)))
				.toBe('semanaSinEmpezar');
		}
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

describe('fraseDeKin - una frase por día corrido', () => {
	it('entrenaHoy dice lo mismo a las 0:05 y a las 23:55 del mismo día', () => {
		const madrugada = new Date(LUNES);
		madrugada.setDate(madrugada.getDate() + 5);
		madrugada.setHours(0, 5, 0, 0);
		const noche = new Date(madrugada);
		noche.setHours(23, 55, 0, 0);
		expect(fraseDeKin('entrenoHoy', datos({ ahora: madrugada.getTime() }))).toBe(
			fraseDeKin('entrenoHoy', datos({ ahora: noche.getTime() })),
		);
	});

	it('normal cambia de frase al día siguiente', () => {
		const hoy = new Date(HOY);
		const manana = new Date(HOY);
		manana.setDate(manana.getDate() + 1);
		expect(fraseDeKin('normal', datos({ ahora: hoy.getTime() }))).not.toBe(
			fraseDeKin('normal', datos({ ahora: manana.getTime() })),
		);
	});

	it('los 366 días de un año bisiesto no repiten frase dos días seguidos en ninguna situación con más de una', () => {
		const inicio = new Date(2024, 0, 1, 12);
		for (const situacionActual of Object.keys(SALUDOS_KIN) as (keyof typeof SALUDOS_KIN)[]) {
			const q = SALUDOS_KIN[situacionActual].length;
			if (q <= 1) continue;
			let anterior: string | null = null;
			for (let dia = 0; dia < 366; dia += 1) {
				const fecha = new Date(inicio);
				fecha.setDate(fecha.getDate() + dia);
				const frase = fraseDeKin(situacionActual, datos({
					ahora: fecha.getTime(),
					racha: situacionActual === 'faltaUna' ? 2 : 0,
				}));
				if (anterior !== null) {
					expect(frase, `${situacionActual} el ${fecha.toDateString()}`).not.toBe(anterior);
				}
				anterior = frase;
			}
		}
	});

	it('tampoco repite al cambiar de mes ni de año', () => {
		const fechas = [
			new Date(2026, 9, 30, 12),
			new Date(2026, 9, 31, 12),
			new Date(2026, 10, 1, 12),
			new Date(2026, 10, 2, 12),
			new Date(2026, 11, 31, 12),
			new Date(2027, 0, 1, 12),
		];
		let anterior: string | null = null;
		for (const fecha of fechas) {
			const frase = fraseDeKin('aMedias', datos({ ahora: fecha.getTime() }));
			if (anterior !== null) expect(frase).not.toBe(anterior);
			anterior = frase;
		}
	});

	it('sin ejercicio disponible no sale ninguna frase que lo nombre', () => {
		for (const situacionActual of ['aMedias', 'normal', 'semanaSinEmpezar'] as const) {
			for (let dia = 0; dia < 40; dia += 1) {
				const fecha = new Date(HOY);
				fecha.setDate(fecha.getDate() + dia);
				expect(fraseDeKin(situacionActual, datos({ ahora: fecha.getTime(), ejercicio: '' })))
					.not.toContain('flexión en pared');
			}
		}
	});

	it('aMedias con cero ejercicios pendientes no dice «Nos faltan 0 ejercicios»', () => {
		expect(SALUDOS_KIN.aMedias[0]!(datos({ aMediasFaltan: 0 }))).toBe('');
		expect(fraseDeKin('aMedias', datos({ aMediasFaltan: 0, ejercicio: 'flexión en pared' })))
			.toBe('¡Dale, que se te enfrían los músculos! Íbamos por flexión en pared, cuando quieras continuar.');
		expect(fraseDeKin('aMedias', datos({ aMediasFaltan: 0, ejercicio: '' })))
			.toBe('Justo estaba calentando. ¿Te sumas?');
	});

	it('normal dice el día de la semana de la última sesión', () => {
		expect(SALUDOS_KIN.normal[1]!(datos({ diaUltima: 'martes' })))
			.toBe('La última vez fue el martes, Ana. ¿Hacemos otra?');
		expect(SALUDOS_KIN.normal[1]!(datos({ diaUltima: 'ayer' })))
			.toBe('La última vez fue ayer, Ana. ¿Hacemos otra?');
	});

	it('faltaUna sin racha no dice la frase de la racha', () => {
		const frase = fraseDeKin('faltaUna', datos({ racha: 0 }));
		expect(frase).not.toContain('racha');
	});

	it('faltaUna con racha alterna las dos frases según el día', () => {
		const vistas = new Set<string>();
		for (let dia = 0; dia < 4; dia += 1) {
			const fecha = new Date(LUNES);
			fecha.setDate(fecha.getDate() + dia);
			vistas.add(fraseDeKin('faltaUna', datos({ racha: 2, ahora: fecha.getTime() })));
		}
		expect(vistas.size).toBe(2);
	});
});

describe('fraseDeKin - nombre, vacío y solo espacios', () => {
	it('cada frase se lee completa y bien puntuada con el nombre y sin él', () => {
		for (const situacionActual of Object.keys(SALUDOS_KIN) as (keyof typeof SALUDOS_KIN)[]) {
			for (const nombre of ['Ana', '', '   ']) {
				for (const ejercicio of ['flexión en pared', '']) {
					const fecha = new Date(HOY);
					const frase = fraseDeKin(situacionActual, datos({
						nombre,
						ejercicio,
						ahora: fecha.getTime(),
						racha: situacionActual === 'faltaUna' ? 2 : 0,
					}));
					expect(frase, `${situacionActual} / "${nombre}"`).not.toContain('{');
					expect(frase).not.toContain('}');
					expect(frase).not.toContain('undefined');
					expect(frase).not.toMatch(/ {2}/);
					expect(frase).not.toMatch(/,\s*[.!?…]/);
					expect(frase.match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/)?.[0] ?? '').toMatch(/[A-ZÁÉÍÓÚÜÑ]/);
					if (nombre.trim() === '') {
						expect(frase).not.toContain('Ana');
					}
				}
			}
		}
	});

	it('las tres frases que abren con el nombre pierden solo el nombre y mantienen la puntuación', () => {
		expect(SALUDOS_KIN.primera[1]!(datos({ nombre: '' })))
			.toBe('Todavía no entrenamos nunca. ¡Tengo muchas ganas de entrenar contigo!');
		expect(SALUDOS_KIN.volvio[1]!(datos({ nombre: '   ' })))
			.toBe('¡Cuánto tiempo! Te guardé la sesión que seguía.');
		expect(SALUDOS_KIN.volvio[1]!(datos({ nombre: 'Ana' })))
			.toBe('¡Ana! ¡Cuánto tiempo! Te guardé la sesión que seguía.');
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
