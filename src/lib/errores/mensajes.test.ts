import { describe, it, expect } from 'vitest';
import { M } from '$lib/mensajes/ui';
import { mensajePara } from './mensajes';

describe('mensajePara', () => {
	it('devuelve el mensaje mapeado para ERR-BOOT-CATALOGO', () => {
		const msg = mensajePara('ERR-BOOT-CATALOGO');
		expect(msg).toContain('catálogo');
	});

	it('devuelve el mensaje mapeado para ERR-DB-WRITE', () => {
		const msg = mensajePara('ERR-DB-WRITE');
		expect(msg).toContain('guardar');
	});

	it('devuelve el mensaje mapeado para ERR-IMPORT-INVALID', () => {
		const msg = mensajePara('ERR-IMPORT-INVALID');
		expect(msg).toContain('formato');
	});

	it('devuelve el texto decidido para ERR-INESPERADO', () => {
		const msg = mensajePara('ERR-INESPERADO');
		expect(msg).toBe(
			'Se produjo un error. Si la app no responde, vuelve a Inicio.'
		);
		expect(msg).not.toContain('Código');
	});

	it('incluye el código en el fallback para códigos desconocidos', () => {
		const msg = mensajePara('ERR-UNKNOWN-TEST');
		expect(msg).toContain('ERR-UNKNOWN-TEST');
		expect(msg).toContain('error inesperado');
	});
});

function textosDeLaApp(obj: unknown, out: string[] = []): string[] {
	if (typeof obj === 'string') {
		out.push(obj);
	} else if (Array.isArray(obj)) {
		obj.forEach((v) => textosDeLaApp(v, out));
	} else if (obj !== null && typeof obj === 'object') {
		for (const v of Object.values(obj as Record<string, unknown>)) {
			if (typeof v !== 'function') textosDeLaApp(v, out);
		}
	}
	return out;
}

describe('errores - los botones citados llevan su nombre real', () => {
	const textos = textosDeLaApp(M);

	it('toda cita entre «» de un error es un texto de la app', () => {
		const codigos = [
			'ERR-BOOT-CATALOGO', 'ERR-BOOT-DEXIE', 'ERR-BOOT-CONSTANTES', 'ERR-DB-WRITE',
			'ERR-DB-READ', 'ERR-IMPORT-INVALID', 'ERR-IMPORT-VERSION', 'ERR-IMPORT-NO-BACKUP',
			'ERR-IMPORT-TAMANO', 'ERR-INESPERADO',
		];
		for (const codigo of codigos) {
			for (const cita of mensajePara(codigo).matchAll(/«([^»]+)»/g)) {
				expect(textos.includes(cita[1]), `${codigo} cita «${cita[1]}» que no existe en la app`).toBe(true);
			}
		}
	});

	it('los errores de copia nombran «Exportar tus datos» y no el nombre viejo', () => {
		for (const codigo of ['ERR-IMPORT-NO-BACKUP', 'ERR-IMPORT-TAMANO']) {
			expect(mensajePara(codigo)).toContain('«Exportar tus datos»');
			expect(mensajePara(codigo)).not.toContain('Exportar mis datos');
		}
	});
});
