// Un solo contexto de Web Audio para la música de fondo y los efectos.
// Un elemento de audio haría que la vista web pidiera el foco a Android y
// el lector de pantalla dejara de bajar la música cuando habla.

let contexto: AudioContext | null = null;
let sinContexto = false;
let desbloqueoRegistrado = false;

export function contextoDeAudio(): AudioContext | null {
	if (sinContexto) return null;
	if (contexto !== null) return contexto;
	if (typeof AudioContext === 'undefined') {
		sinContexto = true;
		return null;
	}
	try {
		contexto = new AudioContext({ latencyHint: 'interactive' });
		return contexto;
	} catch {
		sinContexto = true;
		return null;
	}
}

export function dormir(): void {
	const actual = contextoDeAudio();
	if (actual === null) return;
	void actual.suspend().catch(() => {});
}

export function despertar(): void {
	const actual = contextoDeAudio();
	if (actual === null) return;
	void actual.resume().catch(() => {});
	desbloquear();
}

// El contexto suspendido por la política del navegador solo arranca
// después de un gesto. Los dos listeners se dan de baja al primero.
export function desbloquear(): void {
	if (desbloqueoRegistrado || contexto === null) return;
	if (contexto.state !== 'suspended') return;
	if (typeof window === 'undefined') return;
	desbloqueoRegistrado = true;
	const alGesto = () => {
		window.removeEventListener('pointerdown', alGesto);
		window.removeEventListener('keydown', alGesto);
		desbloqueoRegistrado = false;
		const actual = contexto;
		if (actual !== null) void actual.resume().catch(() => {});
	};
	window.addEventListener('pointerdown', alGesto, { once: true });
	window.addEventListener('keydown', alGesto, { once: true });
}
