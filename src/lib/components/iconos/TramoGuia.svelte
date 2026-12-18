<script lang="ts">
	import IconoBase from './IconoBase.svelte';

	let {
		tamano = '1.5em',
		clase = '',
	}: {
		tamano?: string;
		clase?: string;
	} = $props();
</script>

<IconoBase {tamano} {clase}>
	<rect x="0" y="108" width="72" height="40" rx="20" fill="currentColor" />
	<rect x="92" y="108" width="72" height="40" rx="20" fill="currentColor" />
	<rect x="184" y="108" width="72" height="40" rx="20" fill="currentColor" />
</IconoBase>
