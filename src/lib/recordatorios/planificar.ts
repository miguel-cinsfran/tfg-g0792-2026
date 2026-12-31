import { inicioDia, inicioSemana } from '$lib/motor/racha';
import type { Perfil, SesionCompletada } from '$lib/motor/schema';
import { riesgoDeRacha, type RiesgoDeRacha } from './racha-en-riesgo';
import { textoDelAviso, type ClaseAviso } from './texto-del-aviso';

export type { ClaseAviso };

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

function diaDeSemana(fecha: Date): number {
	return fecha.getDay() === 0 ? 7 : fecha.getDay();
}

function claseDelDia(
	offset: number,
	fecha: Date,
	cuando: number,
	dias: number[],
	riesgo: RiesgoDeRacha,
	sesionSinTerminar: boolean,
): ClaseAviso | null {
	if (offset === 14) return 'ultimo';
	if (offset === 0 && (riesgo.entrenoHoy || sesionSinTerminar || riesgo.dolorHoy)) return null;
	if (inicioSemana(cuando) === riesgo.semanaActual && riesgo.semanaCompleta) return null;
	const inicio = inicioDia(cuando);
	if (riesgo.diaPerdida !== null && inicio === riesgo.diaPerdida) return 'perdida';
	if (riesgo.diaRiesgo !== null && inicio === riesgo.diaRiesgo) return 'racha';
	if (dias.includes(diaDeSemana(fecha))) return 'dia';
	return null;
}

export function planificar(datos: DatosPlanificar): AvisoPlanificado[] {
	const { ahora, dias, hora, historial, perfil, sesionSinTerminar, kinSeMuestra, avisarRacha, ultimaRacha } = datos;
	if (dias.length === 0) return [];
	const [horas, minutos] = hora.split(':').map(Number);
	const meta = perfil?.dias_semana ?? 0;
	const nombre = perfil?.nombre ?? null;
	const duracion = perfil?.duracion_sesion_min ?? 30;
	const riesgo = riesgoDeRacha(ahora, historial, meta, avisarRacha, ultimaRacha);
	const hoy = new Date(ahora);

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
		const clase = claseDelDia(offset, fecha, cuando, dias, riesgo, sesionSinTerminar);
		if (clase === null) continue;
		const texto = textoDelAviso({
			clase,
			fecha,
			duracion,
			racha: riesgo.racha,
			faltan: riesgo.faltan,
			libres: riesgo.libres,
			kinSeMuestra,
			nombre,
		});
		avisos.push({ id: 100 + offset, cuando: fecha, ...texto, clase });
	}
	return avisos;
}
