<!--
  MusicaSesion: calla el fondo y enciende la mesa al entrar; al salir
  apaga la mesa y devuelve el fondo. La fila comparte la preferencia con
  Configuración, y aquí manda también sobre la canción de la serie.
-->
<script lang="ts">
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { callarFondo, reproducirFondo, musicaActivada } from '$lib/sonido/musica';
	import { acompanante } from '$lib/sesion/acompanar';
	import { M } from '$lib/mensajes/ui';
	import FilaMusica from '$lib/components/FilaMusica.svelte';
	import Interruptor from '$lib/components/Interruptor.svelte';

	let musica = $state(musicaActivada());
	let atenuada = $state(false);

	function alCambiar(encendida: boolean): void {
		musica = encendida;
		acompanante.cambiarMusica(encendida);
	}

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

<!-- FilaMusica se comparte con Configuración: el hueco se aplica aquí,
     en el final de la sesión, y no en la fila compartida. -->
<div class="mt-6 flex flex-col gap-4">
	<FilaMusica alCambiar={alCambiar} />
	{#if musica}
		<button
			type="button"
			onclick={alternarAtenuacion}
			aria-label={atenuada ? M.sesion.ariaAtenuarMusica.activado : M.sesion.ariaAtenuarMusica.desactivado}
			class="fila-configuracion"
		>
			<span>{M.sesion.atenuarMusica}</span>
			<span class="flex flex-wrap items-center justify-end gap-2 min-w-0">
				<span class="text-text-secondary break-normal">{atenuada ? M.configuracion.indice.estado.activado : M.configuracion.indice.estado.desactivado}</span>
				<Interruptor activado={atenuada} />
			</span>
		</button>
	{/if}
</div>
