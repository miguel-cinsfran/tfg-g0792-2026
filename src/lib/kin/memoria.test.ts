import { describe, it, expect } from 'vitest';
import { memoriaDeKin } from './memoria';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import { AHORA, DIA_MS } from '../../../tests/fixtures/ahora';
import { inicioSemana } from '$lib/motor/racha';

const LUNES = inicioSemana(AHORA);

function enSemana(antesSemanas: number, dia = 0, hora = 12): number {
	return new Date(new Date(LUNES).setDate(new Date(LUNES).getDate() - antesSemanas * 7 + dia))
		.setHours(hora, 0, 0, 0);
}

const NOMBRES: Record<string, string> = {
	'ejs-1': 'Flexión en pared',
	'ejs-2': 'Sentadilla',
};
const nombreDeEjercicio = (id: string): string | undefined => NOMBRES[id];

function sesionCon(fecha: number, ejercicios: [string, number][], cancelada = false) {
	return sesionBase({
		id: `s-${fecha}-${ejercicios.length}-${cancelada}`,
		fecha,
		cancelada_por_dolor: cancelada,
		duracion_minutos: 20,
		ejercicios: ejercicios.map(([ejercicio_id, series_completadas]) => ({
			ejercicio_id,
			series_completadas,
			series_planificadas: 3,
			reps_planificadas: 10,
			reps_reales: [],
			rir_declarado: [],
			zonas_dolor_reportadas: [],
		})),
	});
}

describe('memoriaDeKin - los datos reales de las frases', () => {
	it('cuenta sesiones completadas y tiempo sin las cortadas por dolor', () => {
		const memoria = memoriaDeKin({
			perfil: perfilBase({ dias_semana: 3 }),
			historial: [
				sesionCon(enSemana(0, 2), [['ejs-1', 3]], true),
				sesionCon(enSemana(0, 1), [['ejs-1', 2]]),
				sesionCon(enSemana(0, 0), [['ejs-2', 3]]),
			],
			ahora: AHORA,
			nombreDeEjercicio,
		});
		expect(memoria.sesiones).toBe(2);
		expect(memoria.tiempoMinutos).toBe(40);
		expect(memoria.hechasSemana).toBe(2);
		expect(memoria.meta).toBe(3);
		expect(memoria.faltanSemana).toBe(1);
	});

	it('suma series de todo el historial, también de las sesiones cortadas, y desempata por la más reciente', () => {
		const memoria = memoriaDeKin({
			perfil: perfilBase(),
			historial: [
				sesionCon(enSemana(0, 2), [['ejs-2', 2], ['ejs-1', 3]], true),
				sesionCon(enSemana(0, 1), [['ejs-1', 2], ['ejs-2', 3]]),
			],
			ahora: AHORA,
			nombreDeEjercicio,
		});
		expect(memoria.ejercicioMasHecho).toEqual({ nombre: 'Sentadilla', series: 5 });
	});

	it('ignora los ids que ya no están en el catálogo y no inventa ejercicio sin series', () => {
		const conViejo = memoriaDeKin({
			perfil: perfilBase(),
			historial: [sesionCon(enSemana(0, 0), [['ejs-fantasma', 20]])],
			ahora: AHORA,
			nombreDeEjercicio,
		});
		expect(conViejo.ejercicioMasHecho).toBeNull();

		const sinSeries = memoriaDeKin({
			perfil: perfilBase(),
			historial: [],
			ahora: AHORA,
			nombreDeEjercicio,
		});
		expect(sinSeries.ejercicioMasHecho).toBeNull();
		expect(sinSeries.sesiones).toBe(0);
		expect(sinSeries.semanasDesdeCorte).toBeNull();
	});

	it('el domingo sin sesión deja un día para entrenar; con sesión hecha hoy deja cero', () => {
		const domingo = new Date(LUNES);
		domingo.setDate(domingo.getDate() + 6);
		domingo.setHours(12, 0, 0, 0);
		const sinHoy = memoriaDeKin({
			perfil: perfilBase(),
			historial: [sesionCon(domingo.getTime() - DIA_MS, [['ejs-1', 2]])],
			ahora: domingo.getTime(),
			nombreDeEjercicio,
		});
		expect(sinHoy.diasRestantes).toBe(1);
		const conHoy = memoriaDeKin({
			perfil: perfilBase(),
			historial: [sesionCon(domingo.getTime(), [['ejs-1', 2]])],
			ahora: domingo.getTime(),
			nombreDeEjercicio,
		});
		expect(conHoy.diasRestantes).toBe(0);
		expect(conHoy.terminoHoy).toBe(true);
	});

	it('cuenta una semana desde el corte si falló la semana pasada y cinco si falló hace cinco', () => {
		const una = memoriaDeKin({
			perfil: perfilBase({ dias_semana: 1 }),
			historial: [sesionCon(enSemana(2, 0), [['ejs-1', 2]])],
			ahora: AHORA,
			nombreDeEjercicio,
		});
		expect(una.semanasDesdeCorte).toBe(1);

		const cinco = memoriaDeKin({
			perfil: perfilBase({ dias_semana: 1 }),
			historial: [sesionCon(enSemana(6, 0), [['ejs-1', 2]])],
			ahora: AHORA,
			nombreDeEjercicio,
		});
		expect(cinco.semanasDesdeCorte).toBe(5);

		const conRacha = memoriaDeKin({
			perfil: perfilBase({ dias_semana: 1 }),
			historial: [sesionCon(enSemana(0, 0), [['ejs-1', 2]])],
			ahora: AHORA,
			nombreDeEjercicio,
		});
		expect(conRacha.semanasDesdeCorte).toBeNull();
	});

	it('la fecha de la primera sesión sale de la ficha o de la más antigua del historial', () => {
		const primera = enSemana(4, 0);
		const conFicha = memoriaDeKin({
			perfil: perfilBase({ fecha_primera_sesion: primera }),
			historial: [sesionCon(enSemana(0, 0), [['ejs-1', 2]])],
			ahora: AHORA,
			nombreDeEjercicio,
		});
		expect(conFicha.fechaPrimeraSesion).toBe(primera);
		const sinFicha = memoriaDeKin({
			perfil: perfilBase({ fecha_primera_sesion: null }),
			historial: [sesionCon(enSemana(0, 0), [['ejs-1', 2]])],
			ahora: AHORA,
			nombreDeEjercicio,
		});
		expect(sinFicha.fechaPrimeraSesion).toBe(enSemana(0, 0));
	});
});
