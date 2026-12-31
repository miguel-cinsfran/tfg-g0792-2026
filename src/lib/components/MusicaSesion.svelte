<!--
  MusicaSesion: calla el fondo y enciende la mesa al entrar; al salir
  apaga la mesa y devuelve el fondo. Durante la sesión solo ofrece atenuar
  la música si está activada y hay control; la preferencia se cambia en
  Configuración.
-->
<script lang="ts">
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { callarFondo, reproducirFondo, musicaActivada } from '$lib/sonido/musica';
	import { acompanante } from '$lib/sesion/acompanar';
	import { M } from '$lib/mensajes/ui';
	import FilaInterruptor from '$lib/components/FilaInterruptor.svelte';

	let { conControl = true }: { conControl?: boolean } = $props();

	const musica = musicaActivada();
	let atenuada = $state(false);

	function alternarAtenuacion(): void {
		atenuada = !atenuada;
		acompanante.atenuar(atenuada);
		avisar(atenuada ? M.sesion.avisoMusicaAtenuada : M.sesion.avisoMusicaSinAtenuar, 'exito');
	}

	$effect(() => {
		callarFondo();
		acompanante.entrar();
		return () => {
			acompanante.salir();
			reproducirFondo();
		};
	});
</script>

<!-- El contenedor con margen solo existe si hay un control adentro. -->
{#if musica && conControl}
	<div class="mt-6 flex flex-col gap-4">
		<FilaInterruptor
			nombre={M.sesion.atenuarMusica}
			estado={atenuada ? M.configuracion.indice.estado.activado : M.configuracion.indice.estado.desactivado}
			activado={atenuada}
			onclick={alternarAtenuacion}
		/>
	</div>
{/if}
