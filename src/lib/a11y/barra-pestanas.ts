// La barra aparece en las rutas normales, incluidas las sub-rutas de
// Inicio, Ejercicios, Progreso y Perfil: el detalle cuelga de una pestaña
// y la barra sigue marcándola. Onboarding, sesión, configuración y ayuda
// son flujos lineales, con la acción de avance en la BarraAccion al pie.
export function esRutaConBarraDePestanas(pathname: string): boolean {
	if (pathname.startsWith('/onboarding')) return false;
	if (pathname.startsWith('/sesion')) return false;
	if (pathname.startsWith('/config')) return false;
	if (pathname.startsWith('/ayuda')) return false;
	return true;
}

// Raíces exactas de las cuatro pestañas. La barra las dibuja y el atrás
// del teléfono las usa para decidir: solo en la raíz va a Inicio o
// minimiza; en una sub-ruta manda el Atrás de la pantalla, si lo hay.
export const RAICES_PESTANAS = ['/', '/biblioteca', '/progreso', '/perfil'] as const;

export function esRaizDePestana(pathname: string): boolean {
	return RAICES_PESTANAS.some((raiz) => raiz === pathname);
}
