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

{#if marco.aro !== null}
	<circle
		class="ritmo-aro"
		cx={centro[0]}
		cy={centro[1]}
		r={46 - 36 * marco.aro}
		opacity={Math.min(0.9, (marco.aro / 0.25) * 0.9)}
	/>
{/if}
{#if marco.onda !== null}
	<circle
		class="ritmo-onda"
		cx={centro[0]}
		cy={centro[1]}
		r={10 + (marco.ultimo ? 34 : 24) * marco.onda}
		opacity={1 - marco.onda}
	/>
{/if}
{#if marco.chispas !== null}
	{#each Array.from({ length: marco.ultimo ? 12 : 8 }, (_, i) => i) as i (i)}
		{@const total = marco.ultimo ? 12 : 8}
		{@const angulo = (i * 2 * Math.PI) / total}
		{@const radio = 14 + (marco.ultimo ? 32 : 24) * marco.chispas}
		{@const fin = radio + 4}
		<line
			class="ritmo-chispa"
			x1={centro[0] + radio * Math.cos(angulo)}
			y1={centro[1] + radio * Math.sin(angulo)}
			x2={centro[0] + fin * Math.cos(angulo)}
			y2={centro[1] + fin * Math.sin(angulo)}
			opacity={1 - marco.chispas}
		/>
	{/each}
{/if}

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
	.ritmo-aro {
		stroke-width: 2.5;
	}
	.ritmo-onda {
		stroke-width: 3;
	}
	.ritmo-chispa {
		stroke-width: 2.5;
	}
</style>
