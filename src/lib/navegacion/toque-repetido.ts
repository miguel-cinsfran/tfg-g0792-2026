export const PLAZO_TOQUE_REPETIDO_MS = 500;
const DISTANCIA_MAXIMA_PX = 40;

type UltimoToque = {
	tiempo: number;
	x: number;
	y: number;
	grupo: Element | null;
};

let ultimo: UltimoToque | null = null;

function grupoDe(objetivo: EventTarget | null): Element | null {
	return objetivo instanceof Element
		? objetivo.closest('[data-toques-seguidos]')
		: null;
}

export function frenarToqueRepetido(e: MouseEvent): void {
	if (e.detail === 0) return;
	if (ultimo !== null && ultimo.tiempo === e.timeStamp) return;
	const grupo = grupoDe(e.target);
	const anterior = ultimo;
	ultimo = { tiempo: e.timeStamp, x: e.clientX, y: e.clientY, grupo };
	if (anterior === null) return;
	if (e.timeStamp - anterior.tiempo >= PLAZO_TOQUE_REPETIDO_MS) return;
	if (Math.hypot(e.clientX - anterior.x, e.clientY - anterior.y) > DISTANCIA_MAXIMA_PX) return;
	if (grupo !== null && grupo === anterior.grupo) return;
	e.preventDefault();
	e.stopImmediatePropagation();
}
