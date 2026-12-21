// Frontera entre el deslizador de la UI (0..100) y los módulos de sonido
// ([0, 1]). Puras: no tocan DOM, no leen storage, no instancian Audio.

export function volumenAPorcentaje(v: number): number {
	if (!Number.isFinite(v)) return 0;
	return Math.round(acotar(v, 0, 1) * 100);
}

export function porcentajeAVolumen(p: number): number {
	if (!Number.isFinite(p)) return 0;
	return acotar(p, 0, 100) / 100;
}

export function acotar(n: number, minimo: number, maximo: number): number {
	if (n < minimo) return minimo;
	if (n > maximo) return maximo;
	return n;
}
