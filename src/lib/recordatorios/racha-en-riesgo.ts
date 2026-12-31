import { calcularRacha, inicioDia, inicioSemana } from '$lib/motor/racha';
import { contarProgresoSemana } from '$lib/ui/progreso-semanal';
import type { SesionCompletada } from '$lib/motor/schema';

const MS_DIA = 86_400_000;

export interface RiesgoDeRacha {
	racha: number;
	semanaActual: number;
	semanaCompleta: boolean;
	entrenoHoy: boolean;
	dolorHoy: boolean;
	diaPerdida: number | null;
	diaRiesgo: number | null;
	faltan: number;
	libres: number;
}

export function numeroDeDia(fecha: Date): number {
	return Math.round(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) / MS_DIA);
}

function sumarDias(fecha: Date, dias: number): Date {
	return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias);
}

function diasEntrenadosEn(historial: SesionCompletada[], semana: number): Set<number> {
	const dias = new Set<number>();
	for (const sesion of historial) {
		if (sesion.cancelada_por_dolor) continue;
		if (inicioSemana(sesion.fecha) !== semana) continue;
		dias.add(inicioDia(sesion.fecha));
	}
	return dias;
}

function huboDolorEn(historial: SesionCompletada[], semana: number): boolean {
	return historial.some(
		(s) => s.cancelada_por_dolor && inicioSemana(s.fecha) === semana,
	);
}

function primerDiaDeRiesgo(
	desde: Date,
	hasta: Date,
	faltan: number,
	entrenados: Set<number>,
): number | null {
	if (faltan < 1) return null;
	const cantidad = numeroDeDia(hasta) - numeroDeDia(desde) + 1;
	for (let i = 0; i < cantidad; i++) {
		const fecha = sumarDias(desde, i);
		const inicio = inicioDia(fecha.getTime());
		if (entrenados.has(inicio)) continue;
		let libres = 0;
		for (let j = i; j < cantidad; j++) {
			if (!entrenados.has(inicioDia(sumarDias(desde, j).getTime()))) libres++;
		}
		if (libres === faltan) return inicio;
	}
	return null;
}

function yaHuboRacha(ultimaRacha: number | null, ahora: number, semana: number): boolean {
	return ultimaRacha !== null && ultimaRacha < ahora && inicioSemana(ultimaRacha) === semana;
}

function riesgoEnSemana(
	desde: Date,
	hasta: Date,
	faltan: number,
	entrenados: Set<number>,
): { dia: number | null; faltan: number; libres: number } {
	const candidato = primerDiaDeRiesgo(desde, hasta, faltan, entrenados);
	return candidato === null
		? { dia: null, faltan, libres: 0 }
		: { dia: candidato, faltan, libres: faltan };
}

export function riesgoDeRacha(
	ahora: number,
	historial: SesionCompletada[],
	meta: number,
	avisarRacha: boolean,
	ultimaRacha: number | null,
): RiesgoDeRacha {
	const hoy = new Date(ahora);
	const inicioHoy = inicioDia(ahora);
	const semanaActual = inicioSemana(ahora);
	const lunesActual = new Date(semanaActual);
	const lunesSiguiente = sumarDias(lunesActual, 7);
	const domingoSiguiente = sumarDias(lunesSiguiente, 6);
	const racha = meta > 0 ? calcularRacha(historial, meta, ahora) : 0;
	const hechasSemana = meta > 0 ? contarProgresoSemana(historial, meta, ahora).hechas : 0;
	const semanaCompleta = meta > 0 && hechasSemana >= meta;
	const entrenadosActual = diasEntrenadosEn(historial, semanaActual);
	const semanaSiguiente = inicioSemana(lunesSiguiente.getTime());
	const entrenadosSiguiente = diasEntrenadosEn(historial, semanaSiguiente);
	const entrenoHoy = entrenadosActual.has(inicioHoy);
	const dolorHoy = historial.some((s) => s.cancelada_por_dolor && inicioDia(s.fecha) === inicioHoy);
	const sinDolorSemana = !huboDolorEn(historial, semanaActual);

	const diaPerdida = avisarRacha && racha >= 1 && !semanaCompleta && sinDolorSemana
		? inicioDia(lunesSiguiente.getTime())
		: null;

	let riesgo: { dia: number | null; faltan: number; libres: number } = { dia: null, faltan: 0, libres: 0 };
	if (avisarRacha && racha >= 1) {
		if (!semanaCompleta && sinDolorSemana && !yaHuboRacha(ultimaRacha, ahora, semanaActual)) {
			const desde = sumarDias(lunesActual, Math.max(0, numeroDeDia(hoy) - numeroDeDia(lunesActual)));
			riesgo = riesgoEnSemana(desde, sumarDias(lunesActual, 6), meta - hechasSemana, entrenadosActual);
		} else if (semanaCompleta && !huboDolorEn(historial, semanaSiguiente) &&
			!yaHuboRacha(ultimaRacha, ahora, semanaSiguiente)) {
			riesgo = riesgoEnSemana(lunesSiguiente, domingoSiguiente, meta - entrenadosSiguiente.size, entrenadosSiguiente);
		}
	}

	return {
		racha,
		semanaActual,
		semanaCompleta,
		entrenoHoy,
		dolorHoy,
		diaPerdida,
		diaRiesgo: riesgo.dia,
		faltan: riesgo.faltan,
		libres: riesgo.libres,
	};
}
