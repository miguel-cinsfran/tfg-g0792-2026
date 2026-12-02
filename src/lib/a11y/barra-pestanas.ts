// La sesión y el onboarding son flujos lineales: ocultan la barra para
// que la acción primaria de avance viva en la `BarraAccion` al pie.
// La configuración (lista y sub-rutas) tampoco la lleva: con barra, el
// atrás del teléfono la trataría como pestaña y saltaría al inicio en
// vez de volver por historial a /perfil. La ayuda también: se entra
// desde config o desde el onboarding y se sale con atrás.
export function esRutaConBarraDePestanas(pathname: string): boolean {
	if (pathname.startsWith('/onboarding')) return false;
	if (pathname.startsWith('/sesion')) return false;
	if (pathname.startsWith('/config')) return false;
	if (pathname.startsWith('/ayuda')) return false;
	return true;
}
