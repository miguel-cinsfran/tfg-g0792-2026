<script lang="ts">
	import { hayMovimiento } from '$lib/aspecto/movimiento';
	import { respuesta } from '$lib/figuras/ritmo-figura';

	const DURACION = 700;
	const CHISPAS = 12;
	const INICIAL = 0;

	type Arco = { desde: number; hasta: number; inicio: number; fin: number; ancho: number; largo: number };

	const AROS: Arco[] = [
		{ desde: 20, hasta: 120, inicio: 0, fin: 450, ancho: 9, largo: 0 },
		{ desde: 20, hasta: 190, inicio: 120, fin: 700, ancho: 6, largo: 0 },
	];
	const CORONAS: Arco[] = [
		{ desde: 60, hasta: 140, inicio: 0, fin: 500, ancho: 7, largo: 14 },
		{ desde: 90, hasta: 210, inicio: 120, fin: 700, ancho: 7, largo: 20 },
	];

	function avance(t: number, arco: Arco): number {
		return Math.min(1, Math.max(0, (t - arco.inicio) / (arco.fin - arco.inicio)));
	}

	function medida(t: number, arco: Arco): number {
		return arco.desde + (arco.hasta - arco.desde) * respuesta(avance(t, arco));
	}

	function opacidad(t: number, arco: Arco): number {
		return t < arco.inicio ? 0 : 1 - avance(t, arco);
	}

	function chispas(t: number, arco: Arco, cx: number, cy: number, desfase: number): string {
		const distancia = medida(t, arco);
		let trazo = '';
		for (let i = 0; i < CHISPAS; i += 1) {
			const angulo = (i * 2 * Math.PI) / CHISPAS + desfase;
			const cos = Math.cos(angulo);
			const sin = Math.sin(angulo);
			trazo += `M${cx + distancia * cos} ${cy + distancia * sin}L${cx + (distancia + arco.largo) * cos} ${cy + (distancia + arco.largo) * sin}`;
		}
		return trazo;
	}

	let { cerrada }: { cerrada: boolean } = $props();
	// svelte-ignore state_referenced_locally
	let activo = $state(cerrada && hayMovimiento());
	let capa = $state<HTMLDivElement | null>(null);
	let cx = $state(0);
	let cy = $state(0);
	let ancho = $state(0);
	let alto = $state(0);

	$effect(() => {
		if (!activo) return;
		const contenedor = capa?.parentElement;
		const kin = contenedor?.querySelector<HTMLElement>('.kin');
		if (!contenedor || !kin) {
			activo = false;
			return;
		}
		const marco = contenedor.getBoundingClientRect();
		const caja = kin.getBoundingClientRect();
		cx = caja.left - marco.left + caja.width / 2;
		cy = caja.top - marco.top + caja.height / 2;
		ancho = marco.width;
		alto = marco.height;

		const svg = capa?.querySelector('svg');
		const aros = Array.from(svg?.querySelectorAll<SVGCircleElement>('circle.estallido-aro') ?? []);
		const coronas = Array.from(svg?.querySelectorAll<SVGPathElement>('path.estallido-chispa') ?? []);
		const comienzo = performance.now();
		let cuadro = 0;

		const paso = (ahora: number): void => {
			const t = Math.min(DURACION, ahora - comienzo);
			for (const [i, arco] of AROS.entries()) {
				const r = String(medida(t, arco));
				const brillo = String(opacidad(t, arco));
				for (const aro of aros.slice(i * 2, i * 2 + 2)) {
					aro.setAttribute('r', r);
					aro.setAttribute('opacity', brillo);
				}
			}
			for (const [i, arco] of CORONAS.entries()) {
				const d = chispas(t, arco, cx, cy, i === 0 ? 0 : Math.PI / CHISPAS);
				const brillo = String(opacidad(t, arco));
				for (const corona of coronas.slice(i * 2, i * 2 + 2)) {
					corona.setAttribute('d', d);
					corona.setAttribute('opacity', brillo);
				}
			}
			if (t < DURACION) cuadro = requestAnimationFrame(paso);
			else activo = false;
		};
		cuadro = requestAnimationFrame(paso);
		return () => cancelAnimationFrame(cuadro);
	});
</script>

<div class="capa" bind:this={capa} aria-hidden="true">
	{#if activo}
		<svg
			data-estallido="serie"
			aria-hidden="true"
			viewBox="0 0 {ancho} {alto}"
			style="position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: hidden"
		>
			{#each AROS as arco, indice (indice)}
				{@const radio = medida(INICIAL, arco)}
				{@const brillo = opacidad(INICIAL, arco)}
				<circle class="estallido-aro" data-capa="borde" data-indice={indice + 1} {cx} {cy} r={radio} stroke-width={arco.ancho + 3} opacity={brillo} />
				<circle class="estallido-aro" data-capa="relleno" data-indice={indice + 1} {cx} {cy} r={radio} stroke-width={arco.ancho} opacity={brillo} />
			{/each}
			{#each CORONAS as arco, indice (indice)}
				{@const d = chispas(INICIAL, arco, cx, cy, indice === 0 ? 0 : Math.PI / CHISPAS)}
				{@const brillo = opacidad(INICIAL, arco)}
				<path class="estallido-chispa" data-corona={indice + 1} data-capa="borde" {d} stroke-width={arco.ancho + 3} opacity={brillo} />
				<path class="estallido-chispa" data-corona={indice + 1} data-capa="relleno" {d} stroke-width={arco.ancho} opacity={brillo} />
			{/each}
		</svg>
	{/if}
</div>

<style>
	.capa {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 0;
	}
	circle,
	path {
		fill: none;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.estallido-aro,
	.estallido-chispa {
		stroke: var(--color-logro);
	}
	[data-capa="borde"] {
		stroke: var(--color-logro-borde);
	}
</style>
