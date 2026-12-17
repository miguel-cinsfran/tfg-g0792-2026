<!--
  MusicaSesion: pone la pista de sesión al entrar y devuelve el fondo al
  salir. La fila comparte la preferencia con Configuración, así que la
  música se puede apagar desde el final de la pantalla.
-->
<script lang="ts">
	import { reproducirSesion, reproducirFondo } from '$lib/sonido/musica';
	import FilaMusica from '$lib/components/FilaMusica.svelte';

	$effect(() => {
		reproducirSesion();
		return () => {
			reproducirFondo();
		};
	});
</script>

<!-- FilaMusica se comparte con Configuración: el hueco se aplica aquí,
     en el final de la sesión, y no en la fila compartida. -->
<div class="mt-6">
	<FilaMusica />
</div>
