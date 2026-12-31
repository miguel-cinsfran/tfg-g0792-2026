<script lang="ts">
	let { hechas, meta }: { hechas: number; meta: number } = $props();
</script>

<div aria-hidden="true" class="flex flex-wrap gap-2">
	{#each Array.from({ length: meta }, (_, i) => i) as i (i)}
		<span class="flex h-9 w-9 items-center justify-center rounded-lg border-2 {i < hechas ? 'bg-logro border-logro-borde' : 'border-border-strong'}">
			{#if i < hechas}
				<svg viewBox="0 0 24 24" class="h-5 w-5 text-sobre-logro" fill="none" aria-hidden="true">
					<path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
				</svg>
			{/if}
		</span>
	{/each}
</div>
