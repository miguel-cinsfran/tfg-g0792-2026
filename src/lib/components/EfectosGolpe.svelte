<script lang="ts">
	import type { Punto } from '$lib/figuras/figuras';
	import type { CuadroRitmo } from '$lib/figuras/ritmo-figura';

	let {
		marco,
		centro,
	}: {
		marco: CuadroRitmo;
		centro: Punto;
	} = $props();
</script>

{#snippet aro(clase: string, grosor: number)}
	{#if marco.aro !== null}
		<circle
			class="ritmo-aro {clase}"
			cx={centro[0]}
			cy={centro[1]}
			r={46 - 36 * marco.aro}
			stroke-width={grosor}
			opacity={Math.min(0.9, (marco.aro / 0.25) * 0.9)}
		/>
	{/if}
{/snippet}

{#snippet onda(clase: string, grosor: number)}
	{#if marco.onda !== null}
		<circle
			class="ritmo-onda {clase}"
			cx={centro[0]}
			cy={centro[1]}
			r={10 + 24 * marco.onda}
			stroke-width={grosor}
			opacity={1 - marco.onda}
		/>
	{/if}
{/snippet}

{#snippet chispas(clase: string, grosor: number)}
	{#if marco.chispas !== null}
		{#each Array.from({ length: 8 }, (_, i) => i) as i (i)}
			{@const angulo = (i * 2 * Math.PI) / 8}
			{@const radio = 14 + 24 * marco.chispas}
			{@const fin = radio + 4}
			<line
				class="ritmo-chispa {clase}"
				x1={centro[0] + radio * Math.cos(angulo)}
				y1={centro[1] + radio * Math.sin(angulo)}
				x2={centro[0] + fin * Math.cos(angulo)}
				y2={centro[1] + fin * Math.sin(angulo)}
				stroke-width={grosor}
				opacity={1 - marco.chispas}
			/>
		{/each}
	{/if}
{/snippet}

{@render aro('filete', 3.7)}
{@render aro('', 2.5)}
{@render onda('filete', 4.2)}
{@render onda('', 3)}
{@render chispas('filete', 3.7)}
{@render chispas('', 2.5)}

<style>
	circle,
	line {
		stroke-linecap: round;
		stroke-linejoin: round;
		fill: none;
	}
	.ritmo-aro,
	.ritmo-onda,
	.ritmo-chispa {
		stroke: var(--color-logro);
	}
	.filete {
		stroke: var(--color-logro-borde);
	}
</style>
