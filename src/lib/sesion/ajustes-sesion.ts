import { rules } from '$lib/motor/reglas';

export type ModoSesion = 'manual' | 'automatico';

const CLAVE_MODO = 'modo-sesion';
const CLAVE_SEG_POR_REP = 'sesion-seg-por-rep';
const CLAVE_PREPARACION = 'sesion-preparacion-seg';

export const MODO_POR_DEFECTO: ModoSesion = 'manual';

export const SEG_POR_REP_MINIMO = 1;
export const SEG_POR_REP_MAXIMO = 8;
export const SEG_POR_REP_PASO = 0.5;

export const PREPARACION_MINIMA = 10;
export const PREPARACION_MAXIMA = 60;
export const PREPARACION_PASO = 5;

function esModo(valor: string | null): valor is ModoSesion {
	return valor === 'manual' || valor === 'automatico';
}

export function leerModoSesion(): ModoSesion {
	try {
		const crudo = localStorage.getItem(CLAVE_MODO);
		if (esModo(crudo)) return crudo;
		return MODO_POR_DEFECTO;
	} catch {
		return MODO_POR_DEFECTO;
	}
}

export function guardarModoSesion(modo: ModoSesion): void {
	if (!esModo(modo)) return;
	try {
		localStorage.setItem(CLAVE_MODO, modo);
	} catch {
		// Sin persistencia el modo queda solo para esta corrida.
	}
}

export function segundosPorRepeticionPorDefecto(): number {
	return rules.presupuesto['RULE-PRESUPUESTO-SEG-POR-REPETICION'];
}

export function segundosDePreparacionPorDefecto(): number {
	return rules.sesion['RULE-SESION-PREPARACION-SEG'];
}

// El doble redondea el error de binario al sumar pasos de 0,5.
function esMultiploDeMedio(valor: number): boolean {
	return Math.abs(valor * 2 - Math.round(valor * 2)) < 1e-9;
}

function esSegPorRepValido(valor: number): boolean {
	if (!Number.isFinite(valor)) return false;
	if (valor < SEG_POR_REP_MINIMO || valor > SEG_POR_REP_MAXIMO) return false;
	return esMultiploDeMedio(valor);
}

function esPreparacionValida(valor: number): boolean {
	if (!Number.isFinite(valor)) return false;
	if (!Number.isInteger(valor)) return false;
	if (valor < PREPARACION_MINIMA || valor > PREPARACION_MAXIMA) return false;
	return valor % PREPARACION_PASO === 0;
}

// Los valores guardados con un mínimo más bajo se suben al mínimo actual.
function normalizarPreparacion(valor: number): number {
	if (
		Number.isInteger(valor) &&
		valor >= PREPARACION_PASO &&
		valor < PREPARACION_MINIMA &&
		valor % PREPARACION_PASO === 0
	) {
		return PREPARACION_MINIMA;
	}
	return valor;
}

export function leerSegundosPorRepeticion(): number {
	const defecto = segundosPorRepeticionPorDefecto();
	try {
		const crudo = localStorage.getItem(CLAVE_SEG_POR_REP);
		if (crudo === null) return defecto;
		const valor = Number(crudo);
		if (!esSegPorRepValido(valor)) return defecto;
		return valor;
	} catch {
		return defecto;
	}
}

export function guardarSegundosPorRepeticion(valor: number): void {
	if (!esSegPorRepValido(valor)) return;
	try {
		localStorage.setItem(CLAVE_SEG_POR_REP, String(valor));
	} catch {
		// Sin persistencia el valor queda solo para esta corrida.
	}
}

export function subirSegundosPorRepeticion(): number {
	const actual = leerSegundosPorRepeticion();
	const siguiente = Math.min(
		SEG_POR_REP_MAXIMO,
		Math.round((actual + SEG_POR_REP_PASO) * 2) / 2,
	);
	guardarSegundosPorRepeticion(siguiente);
	return siguiente;
}

export function bajarSegundosPorRepeticion(): number {
	const actual = leerSegundosPorRepeticion();
	const siguiente = Math.max(
		SEG_POR_REP_MINIMO,
		Math.round((actual - SEG_POR_REP_PASO) * 2) / 2,
	);
	guardarSegundosPorRepeticion(siguiente);
	return siguiente;
}

export function leerSegundosDePreparacion(): number {
	const defecto = segundosDePreparacionPorDefecto();
	try {
		const crudo = localStorage.getItem(CLAVE_PREPARACION);
		if (crudo === null) return defecto;
		const valor = normalizarPreparacion(Number(crudo));
		if (!esPreparacionValida(valor)) return defecto;
		return valor;
	} catch {
		return defecto;
	}
}

export function guardarSegundosDePreparacion(valor: number): void {
	if (!esPreparacionValida(valor)) return;
	try {
		localStorage.setItem(CLAVE_PREPARACION, String(valor));
	} catch {
		// Sin persistencia el valor queda solo para esta corrida.
	}
}

export function subirSegundosDePreparacion(): number {
	const siguiente = Math.min(PREPARACION_MAXIMA, leerSegundosDePreparacion() + PREPARACION_PASO);
	guardarSegundosDePreparacion(siguiente);
	return siguiente;
}

export function bajarSegundosDePreparacion(): number {
	const siguiente = Math.max(PREPARACION_MINIMA, leerSegundosDePreparacion() - PREPARACION_PASO);
	guardarSegundosDePreparacion(siguiente);
	return siguiente;
}
