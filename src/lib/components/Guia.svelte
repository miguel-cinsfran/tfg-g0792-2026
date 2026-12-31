<script lang="ts">
	import type { EstadoSerie } from '$lib/sesion/recorrido';

	let {
		grupos,
		clase = '',
	}: {
		grupos: EstadoSerie[][];
		clase?: string;
	} = $props();
</script>

<div class="flex h-5 gap-[min(5px,1vw)] items-center {clase}" aria-hidden="true">
	{#each grupos as grupo, indiceGrupo (indiceGrupo)}
		{#if indiceGrupo > 0}
			<span class="cambio grid shrink-0 grid-cols-2 gap-[2px]" data-estado="cambio">
				{#each Array(6) as _, punto (punto)}
					<span class="h-1 w-1 rounded-full bg-border-strong"></span>
				{/each}
			</span>
		{/if}
		{#each grupo as estado, indiceSerie (indiceSerie)}
			{@const relleno = estado === 'hecha'
				? 'bg-logro border-logro-borde'
				: estado === 'actual'
					? 'bg-acento border-acento'
					: 'border-border-strong'}
			{@const alto = estado === 'actual' ? 'h-[1.125rem]' : 'h-3'}
			<span
				class="barra {alto} min-w-[2px] max-w-[2.75rem] flex-1 rounded-full border-2 {relleno}"
				data-estado={estado}
			></span>
		{/each}
	{/each}
</div>
