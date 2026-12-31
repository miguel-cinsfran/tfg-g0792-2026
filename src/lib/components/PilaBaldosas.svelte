<script module lang="ts">
	export function recortarAlPiso(cuadro: string, piso: number | null, pila = 0): string {
		if (piso === null) return cuadro;
		const baldosas = Math.min(Math.max(pila, 0), 6);
		const [x, y, ancho, alto] = cuadro.split(/\s+/).map(Number);
		const abajo = y! + alto!;
		const suelo = piso + 6 * baldosas + (baldosas > 0 ? 1 : 0);
		return abajo > suelo || baldosas > 0 ? `${x} ${y} ${ancho} ${suelo - y!}` : cuadro;
	}
</script>

<script lang="ts">
	let {
		pila,
		piso = 91,
	}: {
		pila: number;
		piso?: number;
	} = $props();

	const BARRAS = [39.5, 49, 58.5] as const;
	let indices = $derived(Array.from({ length: Math.min(Math.max(pila, 0), 6) }, (_, i) => i));
</script>

{#each [...indices].reverse() as i (i)}
	{@const y = piso + 6 * i}
	<rect
		class="baldosa"
		x="33"
		y={y + 1}
		width="38"
		height="5.4"
		rx="1"
	/>
	{#each BARRAS as x (x)}
		<rect class="barra" {x} y={y + 2.8} width="6" height="1.8" />
	{/each}
	{#if i === 0}
		<polygon
			class="cara"
			points="37,{y - 6} 67,{y - 6} 71,{y + 1} 33,{y + 1}"
		/>
		{#each BARRAS as x (x)}
			<rect class="barra" {x} y={y - 3.4} width="6" height="1.8" />
		{/each}
	{/if}
{/each}

<style>
	.baldosa {
		fill: color-mix(in srgb, var(--color-surface-raised) 72%, black);
		stroke: var(--color-logro-borde);
		stroke-width: 0.8;
	}
	.cara {
		fill: var(--color-surface-raised);
		stroke: var(--color-logro-borde);
		stroke-width: 0.8;
	}
	.barra {
		fill: var(--color-logro);
		stroke: none;
	}
</style>
