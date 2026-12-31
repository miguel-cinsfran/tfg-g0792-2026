<script lang="ts">
	import type { EstadoSerie } from '$lib/sesion/recorrido';

	let { grupos, clase = '' }: { grupos: EstadoSerie[][]; clase?: string } = $props();
</script>

<div class="flex h-5 items-center gap-1.5 {clase}" aria-hidden="true">
	{#each grupos as grupo, i (i)}
		{@const actual = grupo.includes('actual')}
		{@const completo = grupo.every((e) => e === 'hecha')}
		<span class="ejercicio flex min-w-0 flex-1 overflow-hidden rounded-full border-2 {actual ? 'h-5 border-acento' : completo ? 'h-3.5 border-logro-borde' : 'h-3.5 border-border-strong'}">
			{#each grupo as estado, j (j)}
				<span data-estado={estado} class="flex-1 {estado === 'hecha' ? 'bg-logro' : estado === 'actual' ? 'bg-acento' : ''} {j > 0 ? 'border-l border-border-strong' : ''}"></span>
			{/each}
		</span>
	{/each}
</div>
