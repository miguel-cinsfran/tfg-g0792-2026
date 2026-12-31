import { calcularRacha, inicioDia, inicioSemana } from '$lib/motor/racha';
import { contarProgresoSemana } from '$lib/ui/progreso-semanal';
import { M } from '$lib/mensajes/ui';
import type { Perfil, SesionCompletada } from '$lib/motor/schema';

export type ClaseAviso = 'dia' | 'racha' | 'perdida' | 'ultimo';

export interface AvisoPlanificado {
	id: number;
	cuando: Date;
	titulo: string;
	cuerpo: string;
	clase: ClaseAviso;
}

export interface DatosPlanificar {
	ahora: number;
	dias: number[];
	hora: string;
	historial: SesionCompletada[];
	perfil: Perfil | null;
	sesionSinTerminar: boolean;
	kinSeMuestra: boolean;
	avisarRacha: boolean;
	ultimaRacha: number | null;
}

const MS_DIA = 86_400_000;

function numeroDeDia(fecha: Date): number {
	return Math.round(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) / MS_DIA);
}

function diaDeSemana(fecha: Date): number {
	return fecha.getDay() === 0 ? 7 : fecha.getDay();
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

function sumarDias(fecha: Date, dias: number): Date {
	return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias);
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

export function planificar(datos: DatosPlanificar): AvisoPlanificado[] {
	const { ahora, dias, hora, historial, perfil, sesionSinTerminar, kinSeMuestra, avisarRacha, ultimaRacha } = datos;
	if (dias.length === 0) return [];
	const [horas, minutos] = hora.split(':').map(Number);
	const meta = perfil?.dias_semana ?? 0;
	const nombre = perfil?.nombre ?? null;
	const duracion = perfil?.duracion_sesion_min ?? 30;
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
	const entrenadosSiguiente = diasEntrenadosEn(historial, inicioSemana(lunesSiguiente.getTime()));

	const entrenoHoy = entrenadosActual.has(inicioHoy);
	const dolorHoy = historial.some((s) => s.cancelada_por_dolor && inicioDia(s.fecha) === inicioHoy);
	const sinDolorSemana = !huboDolorEn(historial, semanaActual);

	const diaPerdida = avisarRacha && racha >= 1 && !semanaCompleta && sinDolorSemana
		? inicioDia(lunesSiguiente.getTime())
		: null;

	let diaRiesgo: number | null = null;
	let faltanRiesgo = 0;
	let libresRiesgo = 0;
	if (avisarRacha && racha >= 1) {
		if (!semanaCompleta && sinDolorSemana && !yaHuboRacha(ultimaRacha, ahora, semanaActual)) {
			const desde = sumarDias(lunesActual, Math.max(0, numeroDeDia(hoy) - numeroDeDia(lunesActual)));
			const domingo = sumarDias(lunesActual, 6);
			faltanRiesgo = meta - hechasSemana;
			const candidato = primerDiaDeRiesgo(desde, domingo, faltanRiesgo, entrenadosActual);
			if (candidato !== null) {
				diaRiesgo = candidato;
				libresRiesgo = faltanRiesgo;
			}
		} else if (semanaCompleta && !huboDolorEn(historial, inicioSemana(lunesSiguiente.getTime())) &&
			!yaHuboRacha(ultimaRacha, ahora, inicioSemana(lunesSiguiente.getTime()))) {
			faltanRiesgo = meta - entrenadosSiguiente.size;
			const candidato = primerDiaDeRiesgo(lunesSiguiente, domingoSiguiente, faltanRiesgo, entrenadosSiguiente);
			if (candidato !== null) {
				diaRiesgo = candidato;
				libresRiesgo = faltanRiesgo;
			}
		}
	}

	const avisos: AvisoPlanificado[] = [];
	for (let offset = 0; offset <= 14; offset++) {
		const fecha = new Date(
			hoy.getFullYear(),
			hoy.getMonth(),
			hoy.getDate() + offset,
			horas,
			minutos,
			0,
			0,
		);
		const cuando = fecha.getTime();
		if (cuando < ahora) continue;
		const id = 100 + offset;
		const inicio = inicioDia(cuando);

		if (offset === 14) {
			avisos.push({
				id,
				cuando: fecha,
				titulo: M.recordatorios.notificaciones.ultimo.titulo,
				cuerpo: kinSeMuestra ? M.recordatorios.notificaciones.ultimo.cuerpoKin(nombre) : M.recordatorios.notificaciones.ultimo.cuerpoSinKin,
				clase: 'ultimo',
			});
			continue;
		}
		if (offset === 0 && (entrenoHoy || sesionSinTerminar || dolorHoy)) continue;
		if (inicioSemana(cuando) === semanaActual && semanaCompleta) continue;

		if (diaPerdida !== null && inicio === diaPerdida) {
			avisos.push({
				id,
				cuando: fecha,
				titulo: M.recordatorios.notificaciones.perdida.titulo(racha),
				cuerpo: kinSeMuestra ? M.recordatorios.notificaciones.perdida.cuerpoKin(nombre) : M.recordatorios.notificaciones.perdida.cuerpoSinKin,
				clase: 'perdida',
			});
			continue;
		}
		if (diaRiesgo !== null && inicio === diaRiesgo) {
			const ultimoDia = faltanRiesgo === 1 && libresRiesgo === 1;
			avisos.push({
				id,
				cuando: fecha,
				titulo: M.recordatorios.notificaciones.racha.titulo(racha),
				cuerpo: kinSeMuestra
					? M.recordatorios.notificaciones.racha.cuerpoKin(faltanRiesgo, libresRiesgo, ultimoDia, nombre)
					: M.recordatorios.notificaciones.racha.cuerpoSinKin(faltanRiesgo, libresRiesgo, ultimoDia),
				clase: 'racha',
			});
			continue;
		}
		if (dias.includes(diaDeSemana(fecha))) {
			const rotacion = ((numeroDeDia(fecha) % M.recordatorios.notificaciones.dia.cuerposKin.length) + M.recordatorios.notificaciones.dia.cuerposKin.length) %
				M.recordatorios.notificaciones.dia.cuerposKin.length;
			avisos.push({
				id,
				cuando: fecha,
				titulo: M.recordatorios.notificaciones.dia.titulo,
				cuerpo: kinSeMuestra
					? M.recordatorios.notificaciones.dia.cuerposKin[rotacion](nombre, duracion)
					: M.recordatorios.notificaciones.dia.cuerpoSinKin(duracion),
				clase: 'dia',
			});
		}
	}
	return avisos;
}
