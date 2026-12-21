// Geometría del personaje sobre el esqueleto: mirada, marco de la cabeza,
// vincha, anteojos y cintas en reposo. El atraso de las cintas entre cuadros
// vive en CabezaPersonaje.

import type { esqueleto } from './esqueleto';
import type { Figura, Punto } from './figuras';
import { ESTILO_PERSONAJE } from './estilo-personaje';

type Esqueleto = ReturnType<typeof esqueleto>;

export type Cinta = {
	inicio: Punto;
	control: Punto;
	fin: Punto;
};

export type LentePerfil = {
	tipo: 'perfil';
	contorno: Punto[];
	reflejo: [Punto, Punto];
	patilla: [Punto, Punto];
};

export type LenteFrente = {
	tipo: 'frente';
	centros: [Punto, Punto];
	reflejos: [Punto, Punto][];
	puente: [Punto, Punto];
};

export type Lente = LentePerfil | LenteFrente;

export type Personaje = {
	mirada: 1 | -1;
	arriba: Punto;
	adelante: Punto;
	vincha: [Punto, Punto];
	puntaTrasera: Punto;
	lente: Lente;
	cintas: Cinta[];
};

export type NivelDetalle = 'chico' | 'mediano' | 'grande';

export function nivelDetalle(ancho: number | null, panel: boolean): NivelDetalle {
	const detalle = ESTILO_PERSONAJE.detalle;
	if (ancho === null) return panel ? 'grande' : 'chico';
	if (ancho < detalle.umbralMediano) return 'chico';
	if (ancho < detalle.umbralGrande) return 'mediano';
	return 'grande';
}

function signo(v: number): 1 | -1 {
	return v < 0 ? -1 : 1;
}

function avanzar(p: Punto, direccion: Punto, largo: number): Punto {
	return [p[0] + largo * direccion[0], p[1] + largo * direccion[1]];
}

export function acercar(actual: Punto, reposo: Punto, dt: number, tau: number): Punto {
	const peso = 1 - Math.exp(-dt / tau);
	const x = actual[0] + (reposo[0] - actual[0]) * peso;
	const y = actual[1] + (reposo[1] - actual[1]) * peso;
	const distancia = Math.hypot(x - reposo[0], y - reposo[1]);
	const maximo = ESTILO_PERSONAJE.atraso.maximo;
	const corte = distancia > maximo ? maximo / distancia : 1;
	return [reposo[0] + (x - reposo[0]) * corte, reposo[1] + (y - reposo[1]) * corte];
}

function miradaDe(z: Esqueleto): 1 | -1 {
	const pierna = z.piernas[0]!;
	const pie = pierna[3][0] - pierna[2][0];
	if (Math.abs(pie) >= ESTILO_PERSONAJE.umbralPie) return signo(pie);
	const cabeza = z.cabeza[0] - z.c[0];
	if (Math.abs(cabeza) >= ESTILO_PERSONAJE.umbralCabeza) return signo(cabeza);
	return 1;
}

function marcoDe(
	z: Esqueleto, mirada: 1 | -1, cara: NonNullable<Figura['cara']>,
): { arriba: Punto; adelante: Punto } {
	const cuello: Punto = [z.cabeza[0] - z.hombro[0], z.cabeza[1] - z.hombro[1]];
	const largoCuello = Math.hypot(...cuello) || 1;
	const arriba: Punto = [cuello[0] / largoCuello, cuello[1] / largoCuello];
	const perpendicular: Punto = [-arriba[1], arriba[0]];
	const componente = cara === 'adelante' ? perpendicular[0] : perpendicular[1];
	let sentido: 1 | -1;
	if (Math.abs(componente) < ESTILO_PERSONAJE.umbralCara) {
		sentido = mirada;
	} else if (cara === 'adelante') {
		sentido = signo(perpendicular[0]) === mirada ? 1 : -1;
	} else {
		const abajo = perpendicular[1] > 0;
		sentido = abajo === (cara === 'abajo') ? 1 : -1;
	}
	return { arriba, adelante: [sentido * perpendicular[0], sentido * perpendicular[1]] };
}

function enMarco(
	cabeza: Punto, arriba: Punto, adelante: Punto, punto: readonly [number, number],
): Punto {
	return [
		cabeza[0] + punto[0] * adelante[0] + punto[1] * arriba[0],
		cabeza[1] + punto[0] * adelante[1] + punto[1] * arriba[1],
	];
}

function cintaDesde(inicio: Punto, largo: number, angulo: number, mirada: 1 | -1): Cinta {
	const direccion: Punto = [-Math.cos(angulo) * mirada, Math.sin(angulo)];
	const medio = avanzar(inicio, direccion, largo / 2);
	return {
		inicio,
		control: [medio[0], medio[1] - ESTILO_PERSONAJE.cintas.curvaControl],
		fin: avanzar(inicio, direccion, largo),
	};
}

function lenteDe(punto: (a: number, b: number) => Punto, f: Figura): Lente {
	const estiloPerfil = ESTILO_PERSONAJE.lentePerfil;
	const estiloFrente = ESTILO_PERSONAJE.lenteFrente;
	return f.frente
		? {
			tipo: 'frente',
			centros: [
				punto(-estiloFrente.separacion, estiloFrente.alto),
				punto(estiloFrente.separacion, estiloFrente.alto),
			],
			reflejos: [-1, 1].map((lado) => [
				punto(
					lado * estiloFrente.separacion + estiloFrente.reflejo[0][0],
					estiloFrente.alto + estiloFrente.reflejo[0][1],
				),
				punto(
					lado * estiloFrente.separacion + estiloFrente.reflejo[1][0],
					estiloFrente.alto + estiloFrente.reflejo[1][1],
				),
			]),
			puente: [
				punto(estiloFrente.puente[0][0], estiloFrente.puente[0][1]),
				punto(estiloFrente.puente[1][0], estiloFrente.puente[1][1]),
			],
		}
		: {
			tipo: 'perfil',
			contorno: estiloPerfil.contorno.map((q) => punto(q[0], q[1])),
			reflejo: [
				punto(estiloPerfil.reflejo[0][0], estiloPerfil.reflejo[0][1]),
				punto(estiloPerfil.reflejo[1][0], estiloPerfil.reflejo[1][1]),
			],
			patilla: [
				punto(estiloPerfil.patilla[0][0], estiloPerfil.patilla[0][1]),
				punto(estiloPerfil.patilla[1][0], estiloPerfil.patilla[1][1]),
			],
		};
}

export function personaje(z: Esqueleto, f: Figura): Personaje {
	const mirada = miradaDe(z);
	const marco = f.frente
		? { arriba: [0, -1] as Punto, adelante: [1, 0] as Punto }
		: marcoDe(z, mirada, f.cara!);
	const punto = (a: number, b: number): Punto =>
		enMarco(z.cabeza, marco.arriba, marco.adelante, [a, b]);
	const vincha = ESTILO_PERSONAJE.vincha;
	const medioLargo = Math.sqrt(ESTILO_PERSONAJE.radioCabeza ** 2 - vincha.subida ** 2)
		- vincha.grosor / 2 + vincha.margenBorde;
	const extremos: [Punto, Punto] = [
		punto(-medioLargo, vincha.subida),
		punto(medioLargo, vincha.subida),
	];
	const puntaTrasera = extremos[0];
	const cintas = f.frente ? [] : ESTILO_PERSONAJE.cintas.piezas.map((pieza) =>
		cintaDesde(puntaTrasera, pieza.largo, (pieza.angulo * Math.PI) / 180, mirada));
	const lente = lenteDe(punto, f);
	return { mirada, ...marco, vincha: extremos, puntaTrasera, lente, cintas };
}
