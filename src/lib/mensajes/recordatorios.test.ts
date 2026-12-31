import { describe, it, expect } from 'vitest';
import { recordatorios } from './recordatorios';
import { ZONAS } from '$lib/motor/schema';

const VEDADAS = ['dolor', 'peso', 'edad', ...ZONAS.map((z) => z.toLowerCase())];

function cuerposDeNotificacion(): { clave: string; valor: string }[] {
	const n = recordatorios.notificaciones;
	const salida: { clave: string; valor: string }[] = [];
	for (const nombre of ['Ana', '']) {
		for (const [i, frase] of n.dia.cuerposKin.entries()) {
			salida.push({ clave: `dia.kin[${i}](${nombre})`, valor: frase(nombre, 30) });
		}
		salida.push({ clave: `dia.sinKin(${nombre})`, valor: n.dia.cuerpoSinKin(30) });
		for (const ultimoDia of [false, true]) {
			salida.push({
				clave: `racha.kin(${ultimoDia},${nombre})`,
				valor: n.racha.cuerpoKin(ultimoDia ? 1 : 2, ultimoDia ? 1 : 2, ultimoDia, nombre),
			});
		}
		salida.push({ clave: `racha.sinKin(${nombre})`, valor: n.racha.cuerpoSinKin(2, 2, false) });
		salida.push({ clave: `racha.sinKin.ultimo(${nombre})`, valor: n.racha.cuerpoSinKin(1, 1, true) });
		salida.push({ clave: `perdida.kin(${nombre})`, valor: n.perdida.cuerpoKin(nombre) });
		salida.push({ clave: `ultimo.kin(${nombre})`, valor: n.ultimo.cuerpoKin(nombre) });
	}
	salida.push({ clave: 'perdida.sinKin', valor: n.perdida.cuerpoSinKin });
	salida.push({ clave: 'ultimo.sinKin', valor: n.ultimo.cuerpoSinKin });
	salida.push({ clave: 'prueba.cuerpo', valor: n.prueba.cuerpo });
	return salida;
}

describe('textos de notificaciones de recordatorios', () => {
	it('ninguna notificación nombra dolor, zonas del cuerpo, peso ni edad, con o sin nombre', () => {
		for (const { clave, valor } of cuerposDeNotificacion()) {
			for (const palabra of VEDADAS) {
				expect(valor.toLowerCase(), `${clave} contiene «${palabra}»`).not.toContain(palabra);
			}
		}
	});

	it('ninguna notificación queda con coma o espacio de más', () => {
		for (const { clave, valor } of cuerposDeNotificacion()) {
			expect(valor, clave).not.toContain('  ');
			expect(valor, clave).not.toMatch(/,\s*[.!?…]/);
			expect(valor, clave).not.toMatch(/,\s*,/);
			expect(valor, clave).toBe(valor.trim());
			expect(valor, clave).not.toContain('{');
			expect(valor, clave).not.toContain('undefined');
		}
	});

	it('los títulos y el próximo recordatorio coinciden con los textos del contrato', () => {
		const n = recordatorios.notificaciones;
		expect(n.dia.titulo).toBe('Hoy toca entrenar');
		expect(n.racha.titulo(3)).toBe('Racha de 3 semanas');
		expect(n.perdida.titulo(3)).toBe('Se cortó tu racha de 3 semanas');
		expect(n.ultimo.titulo).toBe('Cuando quieras volver');
		expect(n.prueba.titulo).toBe('Así llega un recordatorio');
		expect(recordatorios.pantalla.proximo(new Date(2026, 11, 28, 18, 0), '18:00'))
			.toBe('Próximo recordatorio: lunes 28 de diciembre, 18:00.');
	});
});
