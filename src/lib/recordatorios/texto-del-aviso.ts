import { M } from '$lib/mensajes/ui';
import { numeroDeDia } from './racha-en-riesgo';

export type ClaseAviso = 'dia' | 'racha' | 'perdida' | 'ultimo';

export interface DatosTexto {
	clase: ClaseAviso;
	fecha: Date;
	duracion: number;
	racha: number;
	faltan: number;
	libres: number;
	kinSeMuestra: boolean;
	nombre: string | null;
}

export interface TextoAviso {
	titulo: string;
	cuerpo: string;
}

function textoDelDia(
	fecha: Date,
	duracion: number,
	kinSeMuestra: boolean,
	nombre: string | null,
): TextoAviso {
	const total = M.recordatorios.notificaciones.dia.cuerposKin.length;
	const rotacion = ((numeroDeDia(fecha) % total) + total) % total;
	return {
		titulo: M.recordatorios.notificaciones.dia.titulo,
		cuerpo: kinSeMuestra
			? M.recordatorios.notificaciones.dia.cuerposKin[rotacion](nombre, duracion)
			: M.recordatorios.notificaciones.dia.cuerpoSinKin(duracion),
	};
}

export function textoDelAviso(datos: DatosTexto): TextoAviso {
	switch (datos.clase) {
		case 'ultimo':
			return {
				titulo: M.recordatorios.notificaciones.ultimo.titulo,
				cuerpo: datos.kinSeMuestra
					? M.recordatorios.notificaciones.ultimo.cuerpoKin(datos.nombre)
					: M.recordatorios.notificaciones.ultimo.cuerpoSinKin,
			};
		case 'perdida':
			return {
				titulo: M.recordatorios.notificaciones.perdida.titulo(datos.racha),
				cuerpo: datos.kinSeMuestra
					? M.recordatorios.notificaciones.perdida.cuerpoKin(datos.nombre)
					: M.recordatorios.notificaciones.perdida.cuerpoSinKin,
			};
		case 'racha': {
			const ultimoDia = datos.faltan === 1 && datos.libres === 1;
			return {
				titulo: M.recordatorios.notificaciones.racha.titulo(datos.racha),
				cuerpo: datos.kinSeMuestra
					? M.recordatorios.notificaciones.racha.cuerpoKin(datos.faltan, datos.libres, ultimoDia, datos.nombre)
					: M.recordatorios.notificaciones.racha.cuerpoSinKin(datos.faltan, datos.libres, ultimoDia),
			};
		}
		case 'dia':
			return textoDelDia(datos.fecha, datos.duracion, datos.kinSeMuestra, datos.nombre);
	}
}
