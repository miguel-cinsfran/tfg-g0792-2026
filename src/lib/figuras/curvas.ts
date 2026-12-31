// Curvas compartidas por las animaciones de la figura. No miden relojes ni
// tocan el DOM: reciben los números ya medidos.

export function suave(u: number): number {
	return 0.5 - 0.5 * Math.cos(Math.PI * u);
}

// La curva --curva-respuesta de app.css, resuelta en el eje del tiempo por
// bisección para poder usarla también fuera del navegador.
export function respuesta(u: number): number {
	if (u <= 0) return 0;
	if (u >= 1) return 1;
	let bajo = 0;
	let alto = 1;
	for (let i = 0; i < 24; i += 1) {
		const s = (bajo + alto) / 2;
		const x = 3 * (1 - s) ** 2 * s * 0.23 + 3 * (1 - s) * s ** 2 * 0.32 + s ** 3;
		if (x < u) bajo = s;
		else alto = s;
	}
	const s = (bajo + alto) / 2;
	return 3 * (1 - s) ** 2 * s + 3 * (1 - s) * s ** 2 + s ** 3;
}

export function avance(ahora: number, desde: number, hasta: number): number {
	return Math.min(1, Math.max(0, (ahora - desde) / (hasta - desde)));
}
