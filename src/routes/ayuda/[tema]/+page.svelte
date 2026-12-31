<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { REDIRECCIONES_TEMAS } from '$lib/mensajes/ayuda';
	import { kinSeMuestra } from '$lib/kin/presencia';
	import { M } from '$lib/mensajes/ui';
	import type { FilaGuia } from '$lib/mensajes/guia-sonidos';
	import Boton from '$lib/components/Boton.svelte';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import FilaMuestra from '$lib/components/FilaMuestra.svelte';
	import { vibrar } from '$lib/haptica/vibrar';
	import { entradaDe, muestraDe } from '$lib/sonido/catalogo';
	import {
		precargar,
		sonarGolpe,
		sonarMuestra,
		type GolpeMuestra
	} from '$lib/sonido/reproducir';
	import { escucharDosRepeticiones } from '$lib/sonido/muestra-de-ritmo';

	let heading = $state<HTMLElement>();
	let cancelarMuestra: (() => void) | null = null;

	$effect(() => {
		enfocarPrincipal(heading);
	});

	let id = $derived(REDIRECCIONES_TEMAS[page.params.tema ?? ''] ?? page.params.tema ?? '');
	// Id desconocido o ausente rinde el aviso, nunca una pantalla vacía.
	let tema = $derived(M.ayuda.temas[id] ?? null);

	function escuchar(golpe: GolpeMuestra | undefined): void {
		if (golpe !== undefined) sonarGolpe(golpe);
	}

	function activar(fila: FilaGuia): void {
		if (fila.vibracion !== undefined) {
			vibrar(fila.vibracion);
		} else if (fila.golpe !== undefined) {
			sonarGolpe(fila.golpe);
		} else if (fila.entrada !== undefined) {
			const entrada = entradaDe(fila.entrada);
			if (entrada !== undefined) sonarMuestra(muestraDe(entrada));
		}
	}

	function precargarFila(fila: FilaGuia): void {
		if (fila.golpe !== undefined) {
			precargar(fila.golpe);
		} else if (fila.vibracion === undefined && fila.entrada !== undefined) {
			const entrada = entradaDe(fila.entrada);
			if (entrada !== undefined) precargar(muestraDe(entrada));
		}
	}

	$effect(() => {
		const actual = id;
		if (actual === 'sonidos') {
			for (const parte of M.ayuda.temas.sonidos.partes) {
				for (const fila of parte.filas ?? []) precargarFila(fila);
			}
		} else if (actual === 'ritmo') {
			precargar('caja');
			precargar('bombo');
		}
		return () => {
			cancelarMuestra?.();
			cancelarMuestra = null;
		};
	});

	function escucharDos() {
		cancelarMuestra = escucharDosRepeticiones();
	}

	// Vuelve al índice, a la pantalla de origen cuando el tema se abrió
	// desde Configuración, o al índice si el origen es desconocido.
	function volver() {
		const de = page.url.searchParams.get('de');
		if (de === 'config') {
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- ruta interna resuelta, solo se conserva el origen
			goto(`${resolve('/ayuda')}?de=config`);
		} else if (de === 'efectos') {
			goto(resolve('/config/audio/efectos'));
		} else if (de === 'sonidos') {
			goto(resolve('/config/audio/sonidos'));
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
	{#each tema.partes.filter((parte) => kinSeMuestra() || parte.subtitulo !== M.configuracion.audio.vozKin) as parte, j (j)}
		<section aria-labelledby={parte.subtitulo ? `parte-${j}` : undefined} class={j === 0 ? '' : 'mt-7'}>
			{#if parte.subtitulo}
				<h2 id={`parte-${j}`} class="text-xl font-semibold">{parte.subtitulo}</h2>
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
			{#if parte.escucharDosRepeticiones}
				<div class="mt-3.5">
					<Boton variante="secundario" enLinea silencioso onclick={escucharDos}>
						{M.ayuda.escucharDosRepeticiones}
					</Boton>
				</div>
			{/if}
			{#if parte.filas}
				<div class="grupo-filas mt-3.5">
					{#each parte.filas as fila (fila.nombre)}
						<FilaMuestra
							nombre={fila.nombre}
							detalle={fila.cuando}
							icono={fila.vibracion === undefined}
							onclick={() => activar(fila)}
						/>
					{/each}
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
