<script lang="ts">
	import { M } from '$lib/mensajes/ui';
	import type { IdRegla } from '$lib/motor/schema';

	let { motivos }: { motivos: readonly IdRegla[] } = $props();

	const conFrase = $derived(
		motivos
			.map((id) => M.motivos.frases[id])
			.filter((frase): frase is string => frase !== undefined),
	);
</script>

{#if conFrase.length > 0}
	<h3>{M.motivos.titulo}</h3>
	<ul>
		<!-- Dos reglas pueden compartir frase: la clave es el índice. -->
		{#each conFrase as frase, i (i)}
			<li>{frase}</li>
		{/each}
	</ul>
{/if}
