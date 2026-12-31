// Lo que recuerda Kin de la persona: puro, recibe los datos y devuelve
// las cifras que dicen las frases.

import { DIA_MS } from '$lib/motor/dias';
import { calcularMejorRacha, calcularRacha, inicioDia, inicioSemana } from '$lib/motor/racha';
import type { Perfil, SesionCompletada } from '$lib/motor/schema';
import { contarProgresoSemana } from '$lib/ui/progreso-semanal';

/** Día corrido del calendario local: cambia a medianoche, sin repetir al cruzar mes. */
export function diaCorrido(ahora: number): number {
	const fecha = new Date(ahora);
	return Math.floor(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) / DIA_MS);
}

export type MemoriaKin = {
	nombre: string;
	ahora: number;
	sesiones: number;
	tiempoMinutos: number;
	hechasSemana: number;
	meta: number;
	faltanSemana: number;
	semanaCompleta: boolean;
	diasRestantes: number;
	ejercicioMasHecho: { nombre: string; series: number } | null;
	fechaPrimeraSesion: number | null;
	ultimaSesion: number | null;
	semanasDesdeCorte: number | null;
	racha: number;
	mejorRacha: number;
	terminoHoy: boolean;
};

function semanasCumplidas(
	historial: readonly SesionCompletada[],
	diasSemana: number,
): Map<number, number> {
	const diasPorSemana = new Map<number, Set<number>>();
	for (const sesion of historial) {
		if (sesion.cancelada_por_dolor) continue;
		const semana = inicioSemana(sesion.fecha);
		let dias = diasPorSemana.get(semana);
		if (!dias) {
			dias = new Set();
			diasPorSemana.set(semana, dias);
		}
		dias.add(inicioDia(sesion.fecha));
	}
	const cumplidas = new Map<number, number>();
	for (const [semana, dias] of diasPorSemana) {
		if (dias.size >= diasSemana) cumplidas.set(semana, dias.size);
	}
	return cumplidas;
}

function semanasDesdeElCorte(
	historial: readonly SesionCompletada[],
	diasSemana: number,
	ahora: number,
	racha: number,
	mejorRacha: number,
): number | null {
	if (racha >= 1 || mejorRacha < 1) return null;
	const cumplidas = semanasCumplidas(historial, diasSemana);
	const semanaActual = inicioSemana(ahora);
	const anteriores = [...cumplidas.keys()].filter((s) => s <= semanaActual);
	if (anteriores.length === 0) return null;
	const ultimaCumplida = Math.max(...anteriores);
	const primeraFallida = new Date(ultimaCumplida);
	primeraFallida.setDate(primeraFallida.getDate() + 7);
	let semanas = 0;
	const cursor = new Date(primeraFallida);
	while (cursor.getTime() < semanaActual) {
		semanas += 1;
		cursor.setDate(cursor.getDate() + 7);
	}
	return semanas > 0 ? semanas : null;
}

function ejercicioMasRepetido(
	historial: readonly SesionCompletada[],
	nombreDeEjercicio: (id: string) => string | undefined,
): { nombre: string; series: number } | null {
	const totales = new Map<string, number>();
	for (const sesion of historial) {
		for (const ej of sesion.ejercicios) {
			if (nombreDeEjercicio(ej.ejercicio_id) === undefined) continue;
			totales.set(ej.ejercicio_id, (totales.get(ej.ejercicio_id) ?? 0) + ej.series_completadas);
		}
	}
	const maximo = Math.max(0, ...totales.values());
	if (maximo === 0) return null;
	for (const sesion of historial) {
		for (const ej of sesion.ejercicios) {
			if (totales.get(ej.ejercicio_id) === maximo) {
				return { nombre: nombreDeEjercicio(ej.ejercicio_id)!, series: maximo };
			}
		}
	}
	return null;
}

export function memoriaDeKin({
	perfil,
	historial,
	ahora,
	nombreDeEjercicio,
}: {
	perfil: Perfil;
	historial: readonly SesionCompletada[];
	ahora: number;
	nombreDeEjercicio: (id: string) => string | undefined;
}): MemoriaKin {
	const completadas = historial.filter((s) => !s.cancelada_por_dolor);
	const { hechas, meta } = contarProgresoSemana([...historial], perfil.dias_semana, ahora);
	const terminoHoy = completadas.some((s) => inicioDia(s.fecha) === inicioDia(ahora));
	const diaDeLaSemana = (new Date(ahora).getDay() + 6) % 7;
	const racha = calcularRacha([...historial], perfil.dias_semana, ahora);
	const mejorRacha = calcularMejorRacha([...historial], perfil.dias_semana, ahora);
	const primeraDelHistorial = completadas.length > 0
		? Math.min(...completadas.map((s) => s.fecha))
		: null;
	return {
		nombre: perfil.nombre ?? '',
		ahora,
		sesiones: completadas.length,
		tiempoMinutos: completadas.reduce((total, s) => total + s.duracion_minutos, 0),
		hechasSemana: hechas,
		meta,
		faltanSemana: Math.max(0, meta - hechas),
		semanaCompleta: hechas >= meta,
		diasRestantes: 7 - diaDeLaSemana - (terminoHoy ? 1 : 0),
		ejercicioMasHecho: ejercicioMasRepetido(historial, nombreDeEjercicio),
		fechaPrimeraSesion: perfil.fecha_primera_sesion ?? primeraDelHistorial,
		ultimaSesion: completadas[0]?.fecha ?? null,
		semanasDesdeCorte: semanasDesdeElCorte(historial, perfil.dias_semana, ahora, racha, mejorRacha),
		racha,
		mejorRacha,
		terminoHoy,
	};
}
