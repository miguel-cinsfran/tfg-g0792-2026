<script lang="ts">
	let { hechas, meta }: { hechas: number; meta: number } = $props();
</script>

<div aria-hidden="true" class="flex gap-2">
	{#each Array.from({ length: meta }, (_, i) => i) as i (i)}
		<span class="h-4 flex-1 rounded-full border-2 {i < hechas ? 'bg-logro border-logro-borde' : 'border-border-strong'}"></span>
	{/each}
</div>
