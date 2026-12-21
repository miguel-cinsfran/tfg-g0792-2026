<!--
  FilaMusica: el interruptor general de música, compartido por
  Configuración y por la sesión. Lee la preferencia al montarse para que
  las dos pantallas muestren siempre el mismo estado.
-->
<script lang="ts">
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { musicaActivada, establecerMusicaActivada } from '$lib/sonido/musica';
	import { M } from '$lib/mensajes/ui';
	import Interruptor from '$lib/components/Interruptor.svelte';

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

<button
	type="button"
	onclick={alternar}
	aria-label={musica ? M.configuracion.audio.ariaEstadoMusica.activado : M.configuracion.audio.ariaEstadoMusica.desactivado}
	class="fila-configuracion"
>
	<span>{M.configuracion.audio.musica}</span>
	<span class="flex flex-wrap items-center justify-end gap-2 min-w-0">
		<span class="text-text-secondary break-normal">{musica ? M.configuracion.audio.estadoVisibleMusica.activado : M.configuracion.audio.estadoVisibleMusica.desactivado}</span>
		<Interruptor activado={musica} />
	</span>
</button>
