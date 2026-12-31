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
	import Interruptor from '$lib/components/Interruptor.svelte';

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

	function onCambiarVolumen(): void {
		establecerVolumenVoz(porcentajeAVolumen(volumenPct));
		void decirMuestraVoz(M.configuracion.audio.voz.muestra);
	}
</script>

<h2 class="text-text-primary font-semibold">{M.configuracion.audio.voz.titulo}</h2>
<p class="text-text-secondary">{M.configuracion.audio.voz.descripcion}</p>

<button
	type="button"
	onclick={alternar}
	aria-label={activada ? M.configuracion.audio.voz.ariaActivada : M.configuracion.audio.voz.ariaDesactivada}
	class="fila-configuracion"
>
	<span>{M.configuracion.audio.voz.activada}</span>
	<span class="flex flex-wrap items-center justify-end gap-2 min-w-0">
		<span class="text-text-secondary break-normal">{activada ? M.configuracion.audio.voz.estadoActivada : M.configuracion.audio.voz.estadoDesactivada}</span>
		<Interruptor activado={activada} />
	</span>
</button>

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

<div class="flex flex-col gap-2">
	<div class="flex items-center justify-between gap-3">
		<span class="tabular-nums min-w-0" aria-hidden="true">{M.configuracion.audio.voz.volumen}</span>
		<span class="tabular-nums shrink-0 whitespace-nowrap" aria-hidden="true">{M.configuracion.audio.voz.valor(volumenPct)}</span>
	</div>
	<input
		type="range"
		min="0"
		max="100"
		step="5"
		value={volumenPct}
		aria-label={M.configuracion.audio.voz.volumen}
		aria-valuetext={M.configuracion.audio.voz.valor(volumenPct)}
		oninput={(e) => {
			volumenPct = Number(e.currentTarget.value);
			establecerVolumenVoz(porcentajeAVolumen(volumenPct));
		}}
		onchange={onCambiarVolumen}
	/>
</div>
