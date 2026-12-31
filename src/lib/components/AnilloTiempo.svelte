<script lang="ts">
	import { formatearReloj } from '$lib/mensajes/formato';

	let {
		duracion,
		restantes,
		etiqueta,
	}: {
		duracion: number;
		restantes: number;
		etiqueta?: string;
	} = $props();

	const CIRCUNFERENCIA = 2 * Math.PI * 90;

	let fraccion = $derived(Math.min(1, Math.max(0, restantes / duracion)));
</script>

<span
	aria-hidden="true"
	class="anillo-tiempo relative inline-flex w-[min(13.5rem,75vw)] flex-col items-center justify-center gap-1"
>
	<svg class="absolute inset-0 h-full w-full" viewBox="0 0 200 200">
		<circle cx="100" cy="100" r="90" fill="none" stroke="var(--pista-anillo, var(--color-border))" stroke-width="10" />
		<circle
			class="progreso"
			cx="100"
			cy="100"
			r="90"
			fill="none"
			stroke="var(--color-acento)"
			stroke-width="10"
			stroke-linecap="round"
			transform="rotate(-90 100 100)"
			stroke-dasharray={CIRCUNFERENCIA}
			stroke-dashoffset={CIRCUNFERENCIA * (1 - fraccion)}
		/>
	</svg>
	{#if etiqueta}
		<span class="z-10 max-w-[8rem] text-balance text-center text-sm font-semibold leading-tight text-text-primary">
			{etiqueta}
		</span>
	{/if}
	<span class:corto={restantes < 60} class="numeros z-10 font-bold tabular-nums text-text-primary">{restantes < 60 ? restantes : formatearReloj(restantes)}</span>
</span>

<style>
	.anillo-tiempo {
		max-width: 100%;
		aspect-ratio: 1;
		container-type: inline-size;
	}

	/* La primera declaración atiende a los navegadores sin cqi. */
	.numeros {
		font-size: 5rem;
		font-size: min(5rem, 37cqi);
		line-height: 1;
	}

	.numeros.corto {
		font-size: 7.5rem;
		font-size: min(7.5rem, 56cqi);
		line-height: 0.85;
	}

	.progreso {
		transition: stroke-dashoffset 1s linear;
	}
</style>
