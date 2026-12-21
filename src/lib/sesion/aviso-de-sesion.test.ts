import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { avisarSesion, limpiarAvisoSesion } from './aviso-de-sesion';

const anunciarYa = vi.fn();
const anunciarPolite = vi.fn();
const anunciarEnTurno = vi.fn();

vi.mock('$lib/a11y/anunciar-ya', () => ({
	anunciarYa: (texto: string) => anunciarYa(texto),
	anunciarEnTurno: (texto: string) => anunciarEnTurno(texto),
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (texto: string) => anunciarPolite(texto),
	anunciarAssertive: vi.fn(),
}));

describe('aviso de sesión: un canal que corta la lectura', () => {
	beforeEach(() => {
		anunciarYa.mockReset();
		anunciarPolite.mockReset();
		anunciarEnTurno.mockReset();
		limpiarAvisoSesion();
	});

	afterEach(() => {
		limpiarAvisoSesion();
		vi.useRealTimers();
	});

	it('avisar pide al sistema que diga el texto', () => {
		avisarSesion('En pausa');

		expect(anunciarYa).toHaveBeenCalledWith('En pausa');
	});

	it('un aviso nuevo reemplaza al anterior', () => {
		avisarSesion('En pausa');
		avisarSesion('Reanudado');

		expect(anunciarYa).toHaveBeenCalledTimes(2);
		expect(anunciarYa).toHaveBeenLastCalledWith('Reanudado');
	});

	it('con demora, un aviso que llega en la espera descarta al pendiente', async () => {
		vi.useFakeTimers();
		avisarSesion('Preparación', { demora: 1500 });
		await vi.advanceTimersByTimeAsync(800);

		avisarSesion('En pausa');
		await vi.advanceTimersByTimeAsync(800);

		expect(anunciarYa).toHaveBeenCalledTimes(1);
		expect(anunciarYa).not.toHaveBeenCalledWith('Preparación');
	});

	it('la limpieza descarta lo que estaba pendiente', async () => {
		vi.useFakeTimers();
		avisarSesion('Preparación', { demora: 1500 });
		limpiarAvisoSesion();
		await vi.advanceTimersByTimeAsync(2000);

		expect(anunciarYa).not.toHaveBeenCalled();
	});

	it('con turno de espera el aviso pide al plugin que espere su turno', () => {
		avisarSesion('Sesión reanudada.', { turno: 'espera' });

		expect(anunciarEnTurno).toHaveBeenCalledWith('Sesión reanudada.');
		expect(anunciarYa).not.toHaveBeenCalled();
	});

	it('con turno de espera y demora, el aviso sale en su segundo', async () => {
		vi.useFakeTimers();
		avisarSesion('Serie 1 de 4', { demora: 1000, turno: 'espera' });
		await vi.advanceTimersByTimeAsync(500);

		expect(anunciarEnTurno).not.toHaveBeenCalled();
		expect(anunciarYa).not.toHaveBeenCalled();

		await vi.advanceTimersByTimeAsync(500);
		expect(anunciarEnTurno).toHaveBeenCalledWith('Serie 1 de 4');
		expect(anunciarYa).not.toHaveBeenCalled();
	});

	it('abrir una ventana descarta el aviso que esperaba su turno', async () => {
		vi.useFakeTimers();
		avisarSesion('Serie 1 de 4', { demora: 1000, turno: 'espera' });
		await vi.advanceTimersByTimeAsync(500);
		limpiarAvisoSesion();
		await vi.advanceTimersByTimeAsync(1000);

		expect(anunciarEnTurno).not.toHaveBeenCalled();
	});
});
