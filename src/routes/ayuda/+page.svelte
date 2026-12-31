<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { suscribirPerfil } from '$lib/db/consultas';
	import { activar, activados, olvidarVistos } from '$lib/consejos-primera-vez/consejos';
	import { kinSeMuestra } from '$lib/kin/presencia';
	import { M } from '$lib/mensajes/ui';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';
	import FilaInterruptor from '$lib/components/FilaInterruptor.svelte';
	import KinConGlobo from '$lib/components/KinConGlobo.svelte';
	import Tarima from '$lib/components/Tarima.svelte';

	let conKin = $state(kinSeMuestra());
	let heading = $state<HTMLElement>();
	let nombre = $state('');
	let consejosActivos = $state(activados(true));

	$effect(() => {
		return suscribirPerfil(
			(v) => { nombre = v?.nombre ?? ''; },
			() => {},
		);
	});

	function alternarConsejos(): void {
		consejosActivos = !consejosActivos;
		activar(consejosActivos);
		avisar(
			consejosActivos
				? M.ayuda.interruptorConsejos.aviso.activado
				: M.ayuda.interruptorConsejos.aviso.desactivado,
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

{#if conKin}
	<Tarima>
		<KinConGlobo texto={M.ayuda.globo(nombre)} />
	</Tarima>
{/if}

<!-- Índice por grupos: cada tema es una fila que lleva a su pantalla.
     El último grupo reúne los consejos de Kin. -->
{#each M.ayuda.grupos.filter((grupo) => conKin || grupo.id !== 'consejos') as grupo, i (grupo.id)}
	<section aria-labelledby={grupo.id} class={i === 0 ? 'mt-4' : 'mt-6'}>
		<h2 id={grupo.id}>{grupo.titulo}</h2>
		<div class="grupo-filas">
			{#if grupo.id === 'consejos'}
				<FilaInterruptor
					nombre={M.ayuda.interruptorConsejos.nombre}
					estado={consejosActivos
						? M.ayuda.interruptorConsejos.visible.activado
						: M.ayuda.interruptorConsejos.visible.desactivado}
					activado={consejosActivos}
					onclick={alternarConsejos}
				/>
				<button type="button" onclick={volverAVerLosConsejos} class="fila-configuracion">
					<span class="flex-1">{M.ayuda.botonVolverConsejos}</span>
				</button>
			{:else}
				{#each grupo.temas as id (id)}
					<FilaEnlace titulo={M.ayuda.temas[id].titulo} data-tema={id} onclick={() => irAlTema(id)} />
				{/each}
			{/if}
		</div>
	</section>
{/each}

<p class="mt-6">{M.ayuda.autoria}</p>
