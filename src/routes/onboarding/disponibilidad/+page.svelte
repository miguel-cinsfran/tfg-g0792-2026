<script lang="ts">
	import { goto } from '$app/navigation';
	import { anunciarAssertive } from '$lib/a11y/live-region';
	import { M } from '$lib/mensajes/ui';
	import { DIAS_POR_SEMANA, MINUTOS_POR_SESION } from '$lib/motor/schema';
	import { obtener, actualizar, pasoPendiente } from '$lib/onboarding/estado';
	import GrupoSeleccion from '$lib/components/GrupoSeleccion.svelte';
	import PantallaPaso from '../PantallaPaso.svelte';

	const OPCIONES_DIAS = DIAS_POR_SEMANA.map((d) => ({
		valor: d.toString(),
		etiqueta: `${d} días`
	}));
	const OPCIONES_DURACION = MINUTOS_POR_SESION.map((d) => ({
		valor: d.toString(),
		etiqueta: `${d} minutos`
	}));

	let valorDias = $state<string | null>(null);
	let valorDuracion = $state<string | null>(null);
	let errorDias = $state<string | null>(null);
	let errorDuracion = $state<string | null>(null);

	$effect(() => {
		const e = obtener();
		if (e.dias_semana !== null) valorDias = e.dias_semana.toString();
		if (e.duracion_sesion_min !== null) valorDuracion = e.duracion_sesion_min.toString();
	});

	function continuar() {
		const diasNumero = valorDias === null ? null : Number(valorDias);
		const duracionNumero = valorDuracion === null ? null : Number(valorDuracion);
		let focoPrimerError: string | null = null;
		let primerMensaje: string | null = null;
		if (diasNumero === null) {
			errorDias = M.onboarding.disponibilidad.errorDias;
			focoPrimerError = 'grupo-dias';
			primerMensaje = primerMensaje ?? errorDias;
		}
		if (duracionNumero === null) {
			errorDuracion = M.onboarding.disponibilidad.errorDuracion;
			focoPrimerError = focoPrimerError ?? 'grupo-duracion';
			primerMensaje = primerMensaje ?? errorDuracion;
		}
		if (focoPrimerError !== null && primerMensaje !== null) {
			anunciarAssertive(primerMensaje);
			document.getElementById(focoPrimerError)?.querySelector('input')?.focus();
			return;
		}
		actualizar({
			dias_semana: diasNumero as number,
			duracion_sesion_min: duracionNumero as number
		});
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(pasoPendiente());
	}

</script>

<PantallaPaso
	ruta="/onboarding/disponibilidad"
	titulo={M.onboarding.disponibilidad.titulo}
	continuar={{ alTocar: continuar }}
>
<div class="space-y-6">
	<GrupoSeleccion
		primero
		leyenda={M.onboarding.disponibilidad.leyendaDias}
		nombre="dias"
		opciones={OPCIONES_DIAS}
		bind:valor={valorDias}
		error={errorDias}
		id="grupo-dias"
	/>

	<GrupoSeleccion
		leyenda={M.onboarding.disponibilidad.leyendaDuracion}
		nombre="duracion"
		opciones={OPCIONES_DURACION}
		bind:valor={valorDuracion}
		error={errorDuracion}
		id="grupo-duracion"
	/>
</div>
</PantallaPaso>
