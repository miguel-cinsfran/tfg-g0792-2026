// Un bucle para todas las animaciones por cuadros de la figura. El paso decide
// cuándo termina; el bucle solo espacia las llamadas.

export type PasoCuadro = (ahora: number) => boolean | void;

export function cadaCuadro(paso: PasoCuadro): () => void {
	let marco = 0;
	let anterior: number | null = null;
	const correr = (): void => {
		const ahora = performance.now();
		if (anterior !== null && ahora - anterior < 10) {
			marco = requestAnimationFrame(correr);
			return;
		}
		anterior = ahora;
		if (paso(ahora) === false) return;
		marco = requestAnimationFrame(correr);
	};
	marco = requestAnimationFrame(correr);
	return () => cancelAnimationFrame(marco);
}
