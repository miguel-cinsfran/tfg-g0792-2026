<script lang="ts">
	let {
		hechas,
		meta,
		suelo,
	}: {
		hechas: number;
		meta: number;
		suelo: number;
	} = $props();

	const X = 72;
	const ANCHO = 36;

	let paso = $derived((ANCHO - 8) / meta);
	let anchoLugar = $derived(Math.min(paso - 1.4, 6));
	let dias = $derived(Array.from({ length: Math.max(meta, 0) }, (_, i) => i));
</script>

<polygon
	class="marco-semana"
	points="{X + 4},{suelo - 8} {X + ANCHO - 4},{suelo - 8} {X + ANCHO},{suelo - 0.6} {X},{suelo - 0.6}"
	style:fill="var(--color-surface-raised)"
	style:stroke="var(--color-logro-borde)"
	style:stroke-width={1}
	style:stroke-dasharray="2.6 1.6"
/>
{#each dias as i (i)}
	{@const centro = X + 4 + paso * (i + 0.5)}
	{@const hecho = i < hechas}
	<rect
		class="lugar-semana{hecho ? ' hecho' : ''}"
		x={centro - anchoLugar / 2}
		y={suelo - 6.6}
		width={anchoLugar}
		height="4.6"
		rx="0.9"
		style:fill={hecho ? 'var(--color-logro)' : 'none'}
		style:stroke={hecho ? 'var(--color-logro-borde)' : 'var(--color-border-strong)'}
		style:stroke-width={hecho ? 0.7 : 0.8}
	/>
{/each}
