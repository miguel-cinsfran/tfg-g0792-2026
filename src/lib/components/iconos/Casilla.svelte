<!--
  Casilla: la marca de una opción que se puede combinar con otras. El
  estado lo anuncia el input; este dibujo es solo para quien ve.
-->
<script lang="ts">
	import IconoBase from './IconoBase.svelte';

	let {
		marcada = false,
		tamano = '1.25em',
		clase = '',
	}: {
		marcada?: boolean;
		tamano?: string;
		clase?: string;
	} = $props();
</script>

<IconoBase {tamano} {clase}>
	<rect
		x="28"
		y="28"
		width="200"
		height="200"
		rx="16"
		fill={marcada ? 'var(--color-acento)' : 'none'}
		stroke={marcada ? 'var(--color-acento)' : 'var(--color-border-strong)'}
		stroke-width="16"
	/>
	{#if marcada}
		<path
			d="M176.49,95.51a12,12,0,0,1,0,17l-56,56a12,12,0,0,1-17,0l-24-24a12,12,0,1,1,17-17L112,143l47.51-47.52A12,12,0,0,1,176.49,95.51Z"
			fill="var(--color-surface)"
		/>
	{/if}
</IconoBase>
