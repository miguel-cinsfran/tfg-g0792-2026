<script lang="ts">
	import { goto } from '$app/navigation';
	import type { ResolvedPathname } from '$app/types';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import type { Snippet } from 'svelte';

	let {
		titulo,
		volverA,
		alVolver,
		idTitulo,
		children,
	}: {
		titulo: string;
		volverA?: ResolvedPathname;
		alVolver?: () => void;
		idTitulo?: string;
		children: Snippet;
	} = $props();

	let heading = $state<HTMLElement>();

	$effect(() => {
		enfocarPrincipal(heading);
	});

	function volver() {
		if (alVolver !== undefined) alVolver();
		else if (volverA !== undefined) {
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- la ruta ya viene resuelta
			goto(volverA);
		}
	}
</script>

<svelte:head><title>{titulo}</title></svelte:head>

<Cabecera onclick={volver}>
	<h1 id={idTitulo} tabindex="-1" bind:this={heading}>{titulo}</h1>
</Cabecera>

{@render children()}
