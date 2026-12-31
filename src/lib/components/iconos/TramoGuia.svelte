<script lang="ts">
	import IconoBase from './IconoBase.svelte';

	let {
		tamano = '1.5em',
		clase = '',
		lleno = true,
	}: {
		tamano?: string;
		clase?: string;
		lleno?: boolean;
	} = $props();
</script>

<IconoBase {tamano} {clase}>
	{#each [7, 99, 191] as x (x)}
		<rect
			{x}
			y="115"
			width="58"
			height="26"
			rx="13"
			fill={lleno ? 'var(--color-logro)' : 'none'}
			stroke={lleno ? 'var(--color-logro-borde)' : 'currentColor'}
			stroke-width="14"
		/>
	{/each}
</IconoBase>
