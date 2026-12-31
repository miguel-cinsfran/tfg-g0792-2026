<script lang="ts">
	import { anunciarAssertive } from '$lib/a11y/live-region';
	import { sonar } from '$lib/sonido/reproducir';

	let { error, cargando = '' }: { error: string | null; cargando?: string } = $props();

	$effect(() => {
		if (error === null) return;
		anunciarAssertive(error);
		sonar('error');
	});
</script>

{#if error !== null}
	<p>{error}</p>
{:else}
	<p>{cargando}</p>
{/if}
