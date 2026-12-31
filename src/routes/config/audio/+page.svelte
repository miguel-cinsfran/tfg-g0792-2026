<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { volumenAPorcentaje } from '$lib/a11y/volumen';
	import { musicaActivada, volumenMusica } from '$lib/sonido/musica';
	import { sonidosActivados, volumenEfectos } from '$lib/sonido/reproducir';
	import { vozKinActivada, volumenVozKin } from '$lib/sonido/ajustes-kin';
	import { vozActivada, volumenVoz } from '$lib/voz/ajustes-voz';
	import { kinSeMuestra } from '$lib/kin/presencia';
	import { M } from '$lib/mensajes/ui';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';

	// Cada entrada a la ruta remonta el componente: el estado se relee
	// del almacén, así si otra parte del sistema lo cambió, la UI no se
	// desincroniza.
	function detalle(
		activo: boolean,
		activoTexto: string,
		inactivoTexto: string,
		nivel: number
	): string {
		return M.configuracion.audio.detalle(
			activo ? activoTexto : inactivoTexto,
			activo ? volumenAPorcentaje(nivel) : null
		);
	}

	type RutaAudio =
		| '/config/audio/musica'
		| '/config/audio/efectos'
		| '/config/audio/kin'
		| '/config/audio/voz';

	const todas: { titulo: string; detalle: string; ruta: RutaAudio }[] = [
		{
			titulo: M.configuracion.audio.musica,
			detalle: detalle(
				musicaActivada(),
				M.configuracion.audio.estadoVisibleMusica.activado,
				M.configuracion.audio.estadoVisibleMusica.desactivado,
				volumenMusica()
			),
			ruta: '/config/audio/musica'
		},
		{
			titulo: M.configuracion.audio.efectosDeSonido,
			detalle: detalle(
				sonidosActivados(),
				M.configuracion.audio.estadoVisibleEfectos.activado,
				M.configuracion.audio.estadoVisibleEfectos.desactivado,
				volumenEfectos()
			),
			ruta: '/config/audio/efectos'
		},
		{
			titulo: M.configuracion.audio.vozKin,
			detalle: detalle(
				vozKinActivada(),
				M.configuracion.audio.estadoVisibleMusica.activado,
				M.configuracion.audio.estadoVisibleMusica.desactivado,
				volumenVozKin()
			),
			ruta: '/config/audio/kin'
		},
		{
			titulo: M.configuracion.audio.voz.titulo,
			detalle: detalle(
				vozActivada(),
				M.configuracion.audio.voz.estadoActivada,
				M.configuracion.audio.voz.estadoDesactivada,
				volumenVoz()
			),
			ruta: '/config/audio/voz'
		}
	];
	const filas = todas.filter((fila) => kinSeMuestra() || fila.ruta !== '/config/audio/kin');

</script>

<PantallaConfig titulo={M.configuracion.audio.titulo} volverA="/config">
<div class="mt-4 grupo-filas">
	{#each filas as fila (fila.ruta)}
		<FilaEnlace
			titulo={fila.titulo}
			detalle={fila.detalle}
			etiqueta={M.configuracion.audio.etiquetaFila(fila.titulo, fila.detalle)}
			onclick={() => goto(resolve(fila.ruta))}
		/>
	{/each}
</div>
</PantallaConfig>
