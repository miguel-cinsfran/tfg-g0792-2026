import { vi } from 'vitest';

export function cuadrosEspaciados(): void {
	const pendientes = new Map<number, ReturnType<typeof setTimeout>>();
	let siguiente = 1;
	vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback): number => {
		const id = siguiente++;
		pendientes.set(id, setTimeout(() => {
			pendientes.delete(id);
			cb(performance.now());
		}, 250));
		return id;
	});
	vi.stubGlobal('cancelAnimationFrame', (id: number): void => {
		const marco = pendientes.get(id);
		if (marco !== undefined) {
			clearTimeout(marco);
			pendientes.delete(id);
		}
	});
}
