<script lang="ts">
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { volumenAPorcentaje, porcentajeAVolumen } from '$lib/a11y/volumen';
	import { M } from '$lib/mensajes/ui';
	import {
		establecerVelocidadVoz,
		establecerVozActivada,
		establecerVolumenVoz,
		velocidadVoz,
		vozActivada,
		volumenVoz
	} from '$lib/voz/ajustes-voz';
	import { decirMuestraVoz } from '$lib/voz/voz-propia';
	import GrupoSeleccion from '$lib/components/GrupoSeleccion.svelte';
	import FilaInterruptor from '$lib/components/FilaInterruptor.svelte';
	import DeslizadorVolumen from '$lib/components/DeslizadorVolumen.svelte';

	let activada = $state(vozActivada());
	let velocidad = $state(String(velocidadVoz()));
	let volumenPct = $state(volumenAPorcentaje(volumenVoz()));

	// Elegir una velocidad la guarda y dice la muestra, sin mover el foco.
	$effect(() => {
		const elegida = Number(velocidad);
		if (elegida === velocidadVoz()) return;
		establecerVelocidadVoz(elegida);
		void decirMuestraVoz(M.configuracion.audio.voz.muestra);
	});

	function alternar(): void {
		activada = !activada;
		establecerVozActivada(activada);
		avisar(
			activada ? M.configuracion.audio.voz.avisoActivada : M.configuracion.audio.voz.avisoDesactivada,
			'exito'
		);
	}

	function alMoverVolumen(valor: number): void {
		volumenPct = valor;
		establecerVolumenVoz(porcentajeAVolumen(volumenPct));
	}

	function onCambiarVolumen(): void {
		establecerVolumenVoz(porcentajeAVolumen(volumenPct));
		void decirMuestraVoz(M.configuracion.audio.voz.muestra);
	}
</script>

<h2 class="text-text-primary font-semibold">{M.configuracion.audio.voz.titulo}</h2>
<div class="flex flex-col gap-4">
	<p class="text-text-secondary">{M.configuracion.audio.voz.descripcion}</p>

	<FilaInterruptor
		nombre={M.configuracion.audio.voz.activada}
		etiqueta={activada ? M.configuracion.audio.voz.ariaActivada : M.configuracion.audio.voz.ariaDesactivada}
		estado={activada ? M.configuracion.audio.voz.estadoActivada : M.configuracion.audio.voz.estadoDesactivada}
		activado={activada}
		onclick={alternar}
	/>

	<GrupoSeleccion
		primero
		leyenda={M.configuracion.audio.voz.velocidad}
		nombre="velocidad-voz"
		opciones={[
			{ valor: '1', etiqueta: M.configuracion.audio.voz.velocidadNormal },
			{ valor: '1.3', etiqueta: M.configuracion.audio.voz.velocidadRapida },
			{ valor: '1.6', etiqueta: M.configuracion.audio.voz.velocidadMuyRapida }
		]}
		bind:valor={velocidad}
	/>

	<DeslizadorVolumen
		rotulo={M.configuracion.audio.voz.volumen}
		valor={volumenPct}
		textoValor={M.configuracion.audio.voz.valor}
		alMover={alMoverVolumen}
		alSoltar={onCambiarVolumen}
	/>
</div>
