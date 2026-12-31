<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { activar, activados, olvidarVistos } from '$lib/consejos-primera-vez/consejos';
	import { M } from '$lib/mensajes/ui';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import ChevronDerecha from '$lib/components/iconos/ChevronDerecha.svelte';
	import Interruptor from '$lib/components/Interruptor.svelte';

	let heading = $state<HTMLElement>();
	let consejosActivos = $state(activados(true));

	function alternarConsejos(): void {
		consejosActivos = !consejosActivos;
		activar(consejosActivos);
		avisar(
			consejosActivos
				? M.ayuda.interruptorConsejos.aria.activado
				: M.ayuda.interruptorConsejos.aria.desactivado,
			'exito'
		);
	}

	function volverAVerLosConsejos(): void {
		olvidarVistos();
		activar(true);
		consejosActivos = true;
		avisar(M.ayuda.avisoVolverConsejos, 'exito');
	}

	$effect(() => {
		enfocarPrincipal(heading);
	});

	// La ayuda se abre desde la lista de Configuración y desde el resumen del onboarding.
	// La lista de configuración marca el origen con ?de=config: su
	// retorno va a /config (la lista cuelga de ahí); cualquier otro
	// origen alcanza el historial.
	function volver() {
		if (page.url.searchParams.get('de') === 'config') {
			goto(resolve('/config'));
		} else {
			history.back();
		}
	}

	// El tema hereda el origen: su Atrás vuelve al índice y el índice
	// al suyo, así el camino de vuelta no se corta a mitad.
	function irAlTema(id: string) {
		if (page.url.searchParams.get('de') === 'config') {
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- ruta interna resuelta, solo se conserva el origen
			goto(`${resolve('/ayuda/[tema]', { tema: id })}?de=config`);
		} else {
			goto(resolve('/ayuda/[tema]', { tema: id }));
		}
	}
</script>

<svelte:head><title>{M.ayuda.titulo}</title></svelte:head>

<Cabecera onclick={volver}>
	<h1 tabindex="-1" bind:this={heading}>{M.ayuda.titulo}</h1>
</Cabecera>

<div class="mt-4 flex flex-col gap-2">
	<button
		type="button"
		onclick={alternarConsejos}
		aria-label={consejosActivos
			? M.ayuda.interruptorConsejos.aria.activado
			: M.ayuda.interruptorConsejos.aria.desactivado}
		class="w-full min-h-12 flex items-center gap-3 text-left px-4 py-3 rounded-lg bg-surface-alt border border-border-strong touch-manipulation"
	>
		<span class="flex-1">{M.ayuda.interruptorConsejos.nombre}</span>
		<span class="text-text-secondary">
			{consejosActivos
				? M.ayuda.interruptorConsejos.visible.activado
				: M.ayuda.interruptorConsejos.visible.desactivado}
		</span>
		<Interruptor activado={consejosActivos} />
	</button>
	<button type="button" onclick={volverAVerLosConsejos} class="min-h-12 text-left text-acento underline">
		{M.ayuda.botonVolverConsejos}
	</button>
</div>

<!-- Índice por grupos: cada tema es una fila que lleva a su pantalla.
     Un grupo sin temas no se muestra. -->
{#each M.ayuda.grupos as grupo, i (grupo.id)}
	{#if grupo.temas.length > 0}
		<section aria-labelledby={grupo.id} class={i === 0 ? 'mt-4' : 'mt-6'}>
			<h2 id={grupo.id}>{grupo.titulo}</h2>
			<div class="grupo-filas">
				{#each grupo.temas as id (id)}
					<button type="button" onclick={() => irAlTema(id)} class="fila-configuracion">
						<span class="flex-1">{M.ayuda.temas[id].titulo}</span>
						<ChevronDerecha tamano="1.25em" clase="text-text-secondary" />
					</button>
				{/each}
			</div>
		</section>
	{/if}
{/each}

<p class="mt-6">{M.ayuda.autoria}</p>
