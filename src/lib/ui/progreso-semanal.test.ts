import { describe, it, expect } from 'vitest';
import { contarProgresoSemana, diasRestantes, estadoDeLaSemana } from './progreso-semanal';
import { sesionBase } from '../../../tests/fixtures/sesion-base';

// AHORA del proyecto: miércoles 10 jun 2026 12:00 local. Para que los
// límites de semana (lunes a domingo, hora local) queden explicitos, las
// fechas se construyen con el constructor local. Mismo criterio que
// racha.test.ts: si la regla del motor cambia, este test queda anclado
// al mismo `ahora`.
const AHORA = new Date(2026, 5, 10, 12).getTime();

function sesionEl(anio: number, mesIndice: number, dia: number, hora = 10, id?: string) {
	return sesionBase({
		id: id ?? `sesion-${anio}-${mesIndice}-${dia}-${hora}`,
		fecha: new Date(anio, mesIndice, dia, hora).getTime(),
	});
}

describe('contarProgresoSemana', () => {
	it('sin sesiones devuelve 0 de N', () => {
		expect(contarProgresoSemana([], 3, AHORA)).toEqual({ hechas: 0, meta: 3 });
	});

	it('cuenta solo sesiones de la semana en curso (lunes a domingo local)', () => {
		// Semana actual: lunes 8 jun a domingo 14 jun. AHORA es miércoles 10.
		const sesiones = [
			sesionEl(2026, 5, 8), // lunes
			sesionEl(2026, 5, 9), // martes
			sesionEl(2026, 5, 10, 9), // miércoles
		];
		expect(contarProgresoSemana(sesiones, 3, AHORA)).toEqual({ hechas: 3, meta: 3 });
	});

	it('ignora sesiones de semanas anteriores', () => {
		const sesiones = [
			sesionEl(2026, 5, 1), // semana del 1 al 7 de junio
			sesionEl(2026, 5, 3), // semana del 1 al 7 de junio
			sesionEl(2026, 5, 5), // semana del 1 al 7 de junio
			sesionEl(2026, 5, 8), // lunes de la semana actual
			sesionEl(2026, 5, 10, 9), // miércoles
		];
		expect(contarProgresoSemana(sesiones, 3, AHORA)).toEqual({ hechas: 2, meta: 3 });
	});

	it('ignora sesiones canceladas por dolor', () => {
		const sesiones = [
			sesionEl(2026, 5, 8),
			sesionEl(2026, 5, 9),
			sesionBase({
				id: 'cancelada-mie',
				fecha: new Date(2026, 5, 10, 9).getTime(),
				cancelada_por_dolor: true,
			}),
		];
		expect(contarProgresoSemana(sesiones, 3, AHORA)).toEqual({ hechas: 2, meta: 3 });
	});

	it('la frontera de semana cae en lunes 00:00 local', () => {
		// Domingo 14 jun 23:59 pertenece a la semana actual; lunes 15 jun
		// 00:00 ya es la siguiente semana.
		const sesiones = [
			sesionEl(2026, 5, 14, 23), // domingo, semana actual
			sesionEl(2026, 5, 15, 0), // lunes, semana nueva
		];
		expect(contarProgresoSemana(sesiones, 5, AHORA)).toEqual({ hechas: 1, meta: 5 });
	});

	it('cuenta dias distintos: dos turnos el mismo dia es un dia', () => {
		// dias_semana = 3; el usuario entrenó 3 días distintos, con un
		// turno extra el mismo miércoles. Cuentan los días, no los
		// turnos: el compromiso semanal es por días de entrenamiento.
		const sesiones = [
			sesionEl(2026, 5, 8), // lunes
			sesionEl(2026, 5, 9), // martes
			sesionEl(2026, 5, 10, 9), // miércoles
			sesionEl(2026, 5, 10, 18), // mismo miércoles, dos turnos: un solo día
		];
		expect(contarProgresoSemana(sesiones, 3, AHORA)).toEqual({ hechas: 3, meta: 3 });
	});

	it('puede superar la meta (mas dias que la meta en la misma semana)', () => {
		// dias_semana = 3 pero el usuario entrenó 4 días distintos esta
		// semana: el conteo refleja lo hecho, no se recorta a la meta.
		const sesiones = [
			sesionEl(2026, 5, 8),
			sesionEl(2026, 5, 9),
			sesionEl(2026, 5, 10, 9),
			sesionEl(2026, 5, 11), // jueves, día distinto
		];
		expect(contarProgresoSemana(sesiones, 3, AHORA)).toEqual({ hechas: 4, meta: 3 });
	});

	it('devuelve la meta del perfil (dias_semana) tal cual', () => {
		expect(contarProgresoSemana([], 2, AHORA).meta).toBe(2);
		expect(contarProgresoSemana([], 5, AHORA).meta).toBe(5);
	});
});

describe('diasRestantes', () => {
	it('del viernes al domingo deja tres días, y dos si hoy ya se entrenó', () => {
		const viernes = new Date(2026, 11, 25, 12).getTime();
		expect(diasRestantes(viernes, false)).toBe(3);
		expect(diasRestantes(viernes, true)).toBe(2);
	});

	it('el domingo deja un día, y cero si hoy ya se entrenó', () => {
		const domingo = new Date(2026, 11, 27, 12).getTime();
		expect(diasRestantes(domingo, false)).toBe(1);
		expect(diasRestantes(domingo, true)).toBe(0);
	});
});

describe('estadoDeLaSemana', () => {
	const VIERNES = new Date(2026, 11, 25, 12).getTime();
	const DOMINGO = new Date(2026, 11, 27, 12).getTime();
	const martes22 = () => sesionEl(2026, 11, 22, 9);
	const martes22Tarde = () => sesionEl(2026, 11, 22, 21);

	it('dos sesiones el martes con meta 2: un día hecho, falta uno, alcanza y hubo día repetido', () => {
		expect(estadoDeLaSemana([martes22(), martes22Tarde()], 2, VIERNES)).toEqual({
			hechas: 1,
			meta: 2,
			faltan: 1,
			estado: 'en-curso',
			diaRepetido: true,
		});
	});

	it('las mismas dos sesiones con meta 5: ya no alcanzan', () => {
		expect(estadoDeLaSemana([martes22(), martes22Tarde()], 5, VIERNES)).toEqual({
			hechas: 1,
			meta: 5,
			faltan: 4,
			estado: 'perdida',
			diaRepetido: true,
		});
	});

	it('el domingo con dos días y meta 3 no alcanza; con meta 2 queda completa', () => {
		const sesiones = [martes22(), sesionEl(2026, 11, 27, 10)];
		expect(estadoDeLaSemana(sesiones, 3, DOMINGO)).toEqual({
			hechas: 2,
			meta: 3,
			faltan: 1,
			estado: 'perdida',
			diaRepetido: false,
		});
		expect(estadoDeLaSemana(sesiones, 2, DOMINGO)).toEqual({
			hechas: 2,
			meta: 2,
			faltan: 0,
			estado: 'completa',
			diaRepetido: false,
		});
	});

	it('una sesión interrumpida por dolor no suma ni cuenta como día repetido', () => {
		const cancelada = sesionBase({
			id: 'martes-dolor',
			fecha: new Date(2026, 11, 22, 18).getTime(),
			cancelada_por_dolor: true,
		});
		expect(estadoDeLaSemana([martes22(), cancelada, sesionEl(2026, 11, 24, 10)], 3, VIERNES)).toEqual({
			hechas: 2,
			meta: 3,
			faltan: 1,
			estado: 'en-curso',
			diaRepetido: false,
		});
		expect(estadoDeLaSemana([cancelada, sesionBase({
			id: 'martes-dolor-2',
			fecha: new Date(2026, 11, 22, 19).getTime(),
			cancelada_por_dolor: true,
		})], 1, VIERNES).diaRepetido).toBe(false);
	});

	it('con más días de los del plan faltan nunca es negativo y la semana es completa', () => {
		const sesiones = [
			sesionEl(2026, 11, 21),
			sesionEl(2026, 11, 22),
			sesionEl(2026, 11, 23),
		];
		expect(estadoDeLaSemana(sesiones, 2, VIERNES)).toEqual({
			hechas: 3,
			meta: 2,
			faltan: 0,
			estado: 'completa',
			diaRepetido: false,
		});
	});
});
