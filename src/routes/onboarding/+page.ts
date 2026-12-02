import { redirect } from '@sveltejs/kit';
import { pasoPendiente } from '$lib/onboarding/estado';
import type { PageLoad } from './$types';

// En load la redirección ocurre antes del primer render y la pantalla
// puente no se monta; si el destino fuera la propia ruta se devuelve
// vacío para no entrar en un bucle.
export const load: PageLoad = () => {
	const destino = pasoPendiente();
	if (destino === '/onboarding') return {};
	redirect(307, destino);
};
