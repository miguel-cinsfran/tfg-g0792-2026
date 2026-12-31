<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { REDIRECCIONES_TEMAS } from '$lib/mensajes/ayuda';
	import { M } from '$lib/mensajes/ui';
	import Boton from '$lib/components/Boton.svelte';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import { sonarGolpe, type GolpeMuestra } from '$lib/sonido/reproducir';

	let heading = $state<HTMLElement>();

	$effect(() => {
		enfocarPrincipal(heading);
	});

	let id = $derived(REDIRECCIONES_TEMAS[page.params.tema ?? ''] ?? page.params.tema ?? '');
	// Id desconocido o ausente rinde el aviso, nunca una pantalla vacía.
	let tema = $derived(M.ayuda.temas[id] ?? null);

	function escuchar(golpe: GolpeMuestra | undefined): void {
		if (golpe !== undefined) sonarGolpe(golpe);
	}

	// Vuelve siempre al índice, no al historial: el tema solo se abre
	// desde ahí. Conserva el origen del índice para no cortar su
	// propio camino de vuelta a Configuración.
	function volver() {
		if (page.url.searchParams.get('de') === 'config') {
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- ruta interna resuelta, solo se conserva el origen
			goto(`${resolve('/ayuda')}?de=config`);
		} else {
			goto(resolve('/ayuda'));
		}
	}
</script>

<svelte:head><title>{tema?.titulo ?? M.ayuda.noEncontradoTitulo}</title></svelte:head>

{#if tema !== null}
	<Cabecera onclick={volver}>
		<h1 tabindex="-1" bind:this={heading}>{tema.titulo}</h1>
	</Cabecera>
	{#each tema.partes as parte, j (j)}
		<section class={j === 0 ? '' : 'mt-7'}>
			{#if parte.subtitulo}
				<h2 class="text-xl font-semibold">{parte.subtitulo}</h2>
			{/if}
			{#each parte.parrafos as parrafo, k (k)}
				<p
					class="{parte.destacado ? 'text-[1.125em] font-semibold' : ''} {parte.subtitulo && k === 0
						? 'mt-2'
						: k > 0
							? 'mt-3.5'
							: ''}"
				>
					{parrafo}
				</p>
			{/each}
			{#if parte.muestra}
				<div class="mt-3.5">
					<Boton
						variante="secundario"
						enLinea
						silencioso
						onclick={() => escuchar(parte.muestra)}
					>
						{#if parte.muestra === 'caja'}
							{M.ayuda.muestras.caja}
						{:else}
							{M.ayuda.muestras.bombo}
						{/if}
					</Boton>
				</div>
			{/if}
		</section>
	{/each}
{:else}
	<Cabecera onclick={volver}>
		<h1 tabindex="-1" bind:this={heading}>{M.ayuda.noEncontradoTitulo}</h1>
	</Cabecera>
	<p>{M.ayuda.noEncontradoTexto}</p>
{/if}
