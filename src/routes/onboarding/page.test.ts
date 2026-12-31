// @vitest-environment jsdom
//
// La redirección de /onboarding vive en su load: redirige al paso que
// devuelve pasoPendiente(), con el estado real del registro.

import { describe, it, expect, beforeEach } from 'vitest';
import { load } from './+page';
import { actualizar, pasoPendiente, reiniciar } from '$lib/onboarding/estado';

function redireccion(): { status: unknown; location: unknown } {
	try {
		load({} as Parameters<typeof load>[0]);
	} catch (e) {
		return e as { status: unknown; location: unknown };
	}
	throw new Error('load debió redirigir y devolvió vacío');
}

describe('load de /onboarding', () => {
	beforeEach(() => {
		reiniciar();
	});

	it('sin ver la bienvenida redirige a la bienvenida', () => {
		expect(pasoPendiente()).toBe('/onboarding/bienvenida');
		expect(redireccion()).toMatchObject({ status: 307, location: '/onboarding/bienvenida' });
	});

	it('sin aceptar el aviso redirige al disclaimer', () => {
		actualizar({ bienvenida_vista: true });
		expect(pasoPendiente()).toBe('/onboarding/disclaimer');
		expect(redireccion()).toMatchObject({ status: 307, location: '/onboarding/disclaimer' });
	});

	it('con el aviso aceptado y sin datos redirige a datos', () => {
		actualizar({ bienvenida_vista: true, disclaimer_aceptado: true });
		expect(pasoPendiente()).toBe('/onboarding/datos');
		expect(redireccion()).toMatchObject({ status: 307, location: '/onboarding/datos' });
	});
});
