<script lang="ts">
	import { volumenAPorcentaje, porcentajeAVolumen } from '$lib/a11y/volumen';
	import { pistaFondo, establecerPistaFondo, establecerVolumenMusica, volumenMusica } from '$lib/sonido/musica';
	import { M } from '$lib/mensajes/ui';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';
	import GrupoSeleccion from '$lib/components/GrupoSeleccion.svelte';
	import FilaMusica from '$lib/components/FilaMusica.svelte';
	import DeslizadorVolumen from '$lib/components/DeslizadorVolumen.svelte';

	let volumenPct = $state(volumenAPorcentaje(volumenMusica()));
	let pista = $state(pistaFondo());

	// Elegir la pista la guarda y, si el fondo está sonando, la cambia
	// en el acto. El módulo decide cuándo debe interrumpir.
	$effect(() => {
		const elegida = pista;
		if (elegida === pistaFondo()) return;
		establecerPistaFondo(elegida);
	});

	function alMoverVolumen(valor: number): void {
		volumenPct = valor;
		establecerVolumenMusica(porcentajeAVolumen(volumenPct));
	}

	function onCambiarVolumen() {
		establecerVolumenMusica(porcentajeAVolumen(volumenPct));
	}
</script>

<PantallaConfig titulo={M.configuracion.audio.musica} volverA="/config/audio">
<div class="flex flex-col gap-4">
	<FilaMusica />
	<!-- El módulo de música aplica el volumen al Audio sonando en vivo,
	     así que el cambio se oye al mover el deslizador, sin muestra. -->
	<DeslizadorVolumen
		rotulo={M.configuracion.audio.volumenMusica.grupo}
		valor={volumenPct}
		textoValor={M.configuracion.audio.volumenMusica.valor}
		alMover={alMoverVolumen}
		alSoltar={onCambiarVolumen}
	/>
	<GrupoSeleccion
		primero
		leyenda={M.configuracion.audio.musicaDeFondo}
		nombre="pista-fondo"
		opciones={[
			{ valor: 'fondo-guitarra.ogg', etiqueta: M.configuracion.audio.guitarraAcustica },
			{ valor: 'fondo-electronica.ogg', etiqueta: M.configuracion.audio.electronica }
		]}
		bind:valor={pista}
	/>
</div>
</PantallaConfig>
