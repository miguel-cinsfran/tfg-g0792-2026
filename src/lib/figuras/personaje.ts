// Geometría del personaje sobre el esqueleto: centro de la cabeza, marco,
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
	centro: Punto;
	ancho: number;
	alto: number;
	angulo: number;
	espejo: 1 | -1;
	contorno: Punto[];
	reflejo: [Punto, Punto];
	patilla: [Punto, Punto];
};

export type LenteFrente = {
	tipo: 'frente';
	centros: [Punto, Punto];
	ancho: number;
	alto: number;
	angulo: number;
	contorno: Punto[][];
	reflejos: [Punto, Punto][];
	puente: [Punto, Punto];
};

export type Lente = LentePerfil | LenteFrente;

export type Personaje = {
	mirada: 1 | -1;
	arriba: Punto;
	adelante: Punto;
	centro: Punto;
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

function normalizar(p: Punto): Punto {
	const largo = Math.hypot(p[0], p[1]) || 1;
	return [p[0] / largo, p[1] / largo];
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
	const cabeza = z.cabeza[0] - z.cadera[0];
	if (Math.abs(cabeza) >= ESTILO_PERSONAJE.umbralCabeza) return signo(cabeza);
	return 1;
}

function marcoDe(
	z: Esqueleto, mirada: 1 | -1, cara: NonNullable<Figura['cara']>,
): { arriba: Punto; adelante: Punto } {
	const cuello: Punto = [z.cabeza[0] - z.hombro[0], z.cabeza[1] - z.hombro[1]];
	const arriba = normalizar(cuello);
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

function pisoDe(f: Figura): number {
	const alturas: number[] = [];
	for (const e of f.entorno) {
		if (e.tipo === 'linea' && e.d.length >= 2 && e.d[0]![1] === e.d[1]![1]) {
			alturas.push(e.d[0]![1]);
		}
	}
	return alturas.length === 0 ? Infinity : Math.min(...alturas);
}

function enMarco(
	centro: Punto, arriba: Punto, adelante: Punto, punto: readonly [number, number], radio: number,
): Punto {
	return [
		centro[0] + punto[0] * adelante[0] * radio + punto[1] * arriba[0] * radio,
		centro[1] + punto[0] * adelante[1] * radio + punto[1] * arriba[1] * radio,
	];
}

function enLente(
	centro: Punto, local: readonly [number, number], angulo: number, espejo: number,
): Punto {
	const cos = Math.cos(angulo);
	const sin = Math.sin(angulo);
	const x = local[0];
	const y = local[1] * espejo;
	return [centro[0] + x * cos - y * sin, centro[1] + x * sin + y * cos];
}

function esquinas(
	centro: Punto, ancho: number, alto: number, angulo: number, espejo: number,
): Punto[] {
	return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) =>
		enLente(centro, [x * ancho / 2, y * alto / 2], angulo, espejo));
}

function cintaDesde(
	inicio: Punto, direccion: Punto, largo: number, piso: number, arriba: Punto, curva: number,
): Cinta {
	const tope = piso - 2.6;
	const finCrudo = avanzar(inicio, direccion, largo);
	const bajada = Math.max(0, finCrudo[1] - tope);
	const fin: Punto = [finCrudo[0] + bajada * Math.sign(arriba[0]), finCrudo[1] - bajada];
	const medio = avanzar(inicio, direccion, largo / 2);
	return {
		inicio,
		control: [medio[0], Math.min(medio[1] - curva, tope)],
		fin,
	};
}

type PuntoEnMarco = (a: number, b: number) => Punto;

function lentePerfilDe(punto: PuntoEnMarco): LentePerfil {
	const perfil = ESTILO_PERSONAJE.lentePerfil;
	const origen = punto(0, 0);
	const adelante = punto(1, 0);
	const arriba = punto(0, 1);
	const ad = normalizar([adelante[0] - origen[0], adelante[1] - origen[1]]);
	const up = normalizar([arriba[0] - origen[0], arriba[1] - origen[1]]);
	const radio = ESTILO_PERSONAJE.radioCabeza;
	const espejo = ad[0] * up[1] - ad[1] * up[0] < 0 ? 1 : -1;
	const angulo = Math.atan2(ad[1], ad[0]);
	const centro = punto(perfil.centro[0], perfil.centro[1]);
	const ancho = perfil.ancho * radio;
	const alto = perfil.alto * radio;
	return {
		tipo: 'perfil',
		centro,
		ancho,
		alto,
		angulo,
		espejo,
		contorno: esquinas(centro, ancho, alto, angulo, espejo),
		reflejo: [
			enLente(centro, perfil.reflejo[0], angulo, espejo),
			enLente(centro, perfil.reflejo[1], angulo, espejo),
		],
		patilla: [
			punto(perfil.patilla[0][0], perfil.patilla[0][1]),
			punto(perfil.patilla[1][0], perfil.patilla[1][1]),
		],
	};
}

function lenteFrenteDe(punto: PuntoEnMarco): LenteFrente {
	const frente = ESTILO_PERSONAJE.lenteFrente;
	const radio = ESTILO_PERSONAJE.radioCabeza;
	const ancho = frente.ancho * radio;
	const alto = frente.alto * radio;
	const origen = punto(0, 0);
	const adelante = punto(1, 0);
	const angulo = Math.atan2(adelante[1] - origen[1], adelante[0] - origen[0]);
	const centros: [Punto, Punto] = [
		punto(frente.centros[0], frente.altura),
		punto(frente.centros[1], frente.altura),
	];
	return {
		tipo: 'frente',
		centros,
		ancho,
		alto,
		angulo,
		contorno: centros.map((centro) => esquinas(centro, ancho, alto, angulo, 1)),
		reflejos: centros.map((centro) => [
			[centro[0] + frente.reflejo[0][0], centro[1] + frente.reflejo[0][1]] as Punto,
			[centro[0] + frente.reflejo[1][0], centro[1] + frente.reflejo[1][1]] as Punto,
		]),
		puente: [
			punto(frente.puente[0][0], frente.puente[0][1]),
			punto(frente.puente[1][0], frente.puente[1][1]),
		],
	};
}

function lenteDe(punto: PuntoEnMarco, f: Figura): Lente {
	return f.frente || f.lateral ? lenteFrenteDe(punto) : lentePerfilDe(punto);
}

export function personaje(z: Esqueleto, f: Figura): Personaje {
	const mirada = miradaDe(z);
	const marco = f.frente
		? { arriba: [0, -1] as Punto, adelante: [1, 0] as Punto }
		: marcoDe(z, mirada, f.cara!);
	const radio = ESTILO_PERSONAJE.radioCabeza;
	const direccion = normalizar([z.cabeza[0] - z.hombro[0], z.cabeza[1] - z.hombro[1]]);
	const distancia = ESTILO_PERSONAJE.cabeza.cuello + radio;
	const crudo: Punto = [
		z.hombro[0] + direccion[0] * distancia,
		z.hombro[1] + direccion[1] * distancia,
	];
	const tope = pisoDe(f) - ESTILO_PERSONAJE.cabeza.pisoMargen - radio;
	const centro: Punto = [crudo[0], Math.min(crudo[1], tope)];
	const punto = (a: number, b: number): Punto =>
		enMarco(centro, marco.arriba, marco.adelante, [a, b], radio);
	const hv = ESTILO_PERSONAJE.cabeza.alturaVincha;
	const mitad = Math.sqrt(1 - hv ** 2) - ESTILO_PERSONAJE.vincha.margen;
	const vincha: [Punto, Punto] = [punto(-mitad, hv), punto(mitad, hv)];
	const piezas = f.animo ? ESTILO_PERSONAJE.cintas.animo[f.animo] : ESTILO_PERSONAJE.cintas.piezas;
	const cintas = f.frente || f.lateral ? [] : piezas.map((pieza) => {
		const direccionCinta = 'caida' in pieza
			? normalizar([
				-marco.adelante[0] - pieza.caida * marco.arriba[0],
				-marco.adelante[1] - pieza.caida * marco.arriba[1],
			])
			: normalizar([Math.sign(-marco.adelante[0]) * pieza.atras, pieza.abajo]);
		const curva = 'curva' in pieza ? pieza.curva : ESTILO_PERSONAJE.cintas.curvaControl;
		return cintaDesde(vincha[0], direccionCinta, pieza.largo * radio, pisoDe(f), marco.arriba, curva);
	});
	return {
		mirada,
		...marco,
		centro,
		vincha,
		puntaTrasera: vincha[0],
		lente: lenteDe(punto, f),
		cintas,
	};
}
