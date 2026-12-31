<!--
  FilaMusica: el interruptor general de música, compartido por
  Configuración y por la sesión. Lee la preferencia al montarse para que
  las dos pantallas muestren siempre el mismo estado.
-->
<script lang="ts">
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { musicaActivada, establecerMusicaActivada } from '$lib/sonido/musica';
	import { M } from '$lib/mensajes/ui';
	import FilaInterruptor from '$lib/components/FilaInterruptor.svelte';

	let { alCambiar }: { alCambiar?: (encendida: boolean) => void } = $props();

	let musica = $state(musicaActivada());

	function alternar(): void {
		musica = !musica;
		establecerMusicaActivada(musica);
		alCambiar?.(musica);
		avisar(
			musica ? M.configuracion.audio.estadoMusica.activado : M.configuracion.audio.estadoMusica.desactivado,
			'exito'
		);
	}
</script>

<FilaInterruptor
	nombre={M.configuracion.audio.musica}
	etiqueta={musica ? M.configuracion.audio.ariaEstadoMusica.activado : M.configuracion.audio.ariaEstadoMusica.desactivado}
	estado={musica ? M.configuracion.audio.estadoVisibleMusica.activado : M.configuracion.audio.estadoVisibleMusica.desactivado}
	activado={musica}
	onclick={alternar}
/>
