// Las media queries no ven la letra agrandada del teléfono: se mide la de
// la raíz y se publica en <html> para que el CSS parta por sílabas.
const DE_FABRICA_PX = 16;
const DESDE = 1.4;

export function publicarTamanoDeLetra(): void {
	const raiz = document.documentElement;
	const px = parseFloat(getComputedStyle(raiz).fontSize);
	if (px >= DE_FABRICA_PX * DESDE) raiz.setAttribute('data-letra', 'grande');
	else raiz.removeAttribute('data-letra');
}
