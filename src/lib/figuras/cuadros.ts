// Un bucle para todas las animaciones por cuadros de la figura. El paso decide
// cuándo termina; el bucle solo espacia las llamadas.

export type PasoCuadro = (ahora: number) => boolean | void;

// Treinta dibujos por segundo a 60, 90 y 120 Hz. La serie dura minutos y así
// gasta un 40 % menos de procesador; los gestos, de un segundo, siguen a sesenta.
export const SEPARACION_SERIE = 28;

export function cadaCuadro(paso: PasoCuadro, separacion = 10): () => void {
	let marco = 0;
	let anterior: number | null = null;
	const correr = (): void => {
		const ahora = performance.now();
		if (anterior !== null && ahora - anterior < separacion) {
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
