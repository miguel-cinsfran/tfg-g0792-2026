<script lang="ts">
	import { avisarSesion, limpiarAvisoSesion } from '$lib/sesion/aviso-de-sesion';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { corregirUltimaSerie } from '$lib/stores/sesion.svelte';
	import { vibrar } from '$lib/haptica/vibrar';
	import { sonar } from '$lib/sonido/reproducir';
	import { M } from '$lib/mensajes/ui';
	import { piloto } from '$lib/sesion/cableado-piloto.svelte';
	import { recorrido } from '$lib/sesion/recorrido';
	import type { SesionEnCurso } from '$lib/motor/schema';
	import BarraAccion from '$lib/components/BarraAccion.svelte';
	import Boton from '$lib/components/Boton.svelte';
	import Tarima from '$lib/components/Tarima.svelte';
	import ContadorReps from '$lib/components/ContadorReps.svelte';
	import Temporizador from '$lib/components/Temporizador.svelte';
	import Alerta from '$lib/components/iconos/Alerta.svelte';
	import Bandera from '$lib/components/iconos/Bandera.svelte';
	import Saltar from '$lib/components/iconos/Saltar.svelte';
	import Guia from '$lib/components/Guia.svelte';

	let {
		sesion,
		modoAjusteDescanso = $bindable(false),
		repsReales = $bindable(0),
		onFinDescanso,
		onAbrirReporteDolor,
		onLoQueSigue,
		onTerminarSesion,
	}: {
		sesion: SesionEnCurso;
		modoAjusteDescanso?: boolean;
		repsReales?: number;
		onFinDescanso: () => void;
		onAbrirReporteDolor: () => void;
		onLoQueSigue: () => boolean;
		onTerminarSesion: () => void;
	} = $props();

	let refTemporizador = $state<{ agregarSegundos: (n: number) => number } | null>(null);

	// Al volver de una ventana el Temporizador nace con la cuenta de la
	// serie en curso, guardada en el cableado mientras estuvo desmontado.
	let inicioDescanso = $derived(modoAjusteDescanso ? null : piloto.leerDescanso());

	let slot = $derived(sesion.plan[sesion.indice_ejercicio]);
	let unidad = $derived(obtenerEjercicio(slot.ejercicio_id)?.medido_en ?? 'repeticiones');
	// En descanso la serie recién cerrada ya está en ejecutados: no hay actual.
	let guia = $derived(recorrido(sesion, false));

	// Lo que viene tras el descanso en curso: la serie siguiente del
	// mismo ejercicio, o el final si era la última serie de la sesión
	// (no pasa en el flujo normal, pero el texto lo contempla).
	let lineaDespuesTexto = $derived.by(() => {
		const s = sesion;
		if (s === null) return '';
		const actual = s.plan[s.indice_ejercicio];
		if (!actual) return '';
		const esUltimoEjercicio = s.indice_ejercicio >= s.plan.length - 1;
		const esUltimaSerie = s.indice_serie + 1 >= actual.series;
		if (esUltimoEjercicio && esUltimaSerie) {
			return M.sesion.lineaDespues(null, 0, 0);
		}
		const nombre = obtenerEjercicio(actual.ejercicio_id)?.nombre ?? actual.ejercicio_id;
		return M.sesion.lineaDespues(nombre, s.indice_serie + 1, actual.series);
	});

	function manejarAvisoDescanso() {
		vibrar('descanso-aviso');
		sonar('aviso-descanso');
	}

	function alCorrer(corridos: number): boolean {
		return corridos === 15 ? onLoQueSigue() : false;
	}

	function pedirTerminar(): void {
		limpiarAvisoSesion();
		onTerminarSesion();
	}

	function manejarSumarDescanso() {
		const nuevo = refTemporizador?.agregarSegundos(30);
		if (nuevo !== null && nuevo !== undefined) {
			// El Boton ya suena 'seleccion'; el anuncio dice el restante.
			avisarSesion(M.sesion.anuncioDescansoExtendido(nuevo));
		}
	}

	function confirmarCorreccionDescanso() {
		const actual = sesion?.plan[sesion.indice_ejercicio];
		const medida = obtenerEjercicio(actual?.ejercicio_id ?? '')?.medido_en ?? 'repeticiones';
		corregirUltimaSerie(repsReales, Date.now());
		avisarSesion(M.sesion.confirmacionPostSerie(repsReales, medida));
		modoAjusteDescanso = false;
	}
</script>

{#if modoAjusteDescanso}
	<p>{M.sesion.confirmacionPostSerie(repsReales, unidad)}</p>
	<ContadorReps bind:valor={repsReales} min={0} max={unidad === 'segundos' ? 600 : 99} {unidad} />
	<BarraAccion>
		{#snippet primaria()}
			<Boton variante="primario" tamano="grande" onclick={confirmarCorreccionDescanso}>{M.sesion.botonConfirmar}</Boton>
		{/snippet}
		{#snippet secundaria()}
			<Boton variante="secundario" onclick={() => modoAjusteDescanso = false}>{M.sesion.botonVolverDescanso}</Boton>
		{/snippet}
	</BarraAccion>
{:else}
	<Tarima>
		<div class="text-center my-4">
			{#key sesion.indice_ejercicio + '-' + sesion.indice_serie}
				<Temporizador
					bind:this={refTemporizador}
					segundos={slot.descanso_segundos}
					restantesIniciales={inicioDescanso?.restantes}
					corridosIniciales={inicioDescanso?.corridos}
					pausado={piloto.enPausa()}
					alEstado={(restantes, corridos) => piloto.guardarDescanso(restantes, corridos)}
					alTerminar={onFinDescanso}
					alAviso={manejarAvisoDescanso}
					alSegundo={alCorrer}
					aviso_segundos={3}
				/>
			{/key}
		</div>
		<p class="m-0 mt-2 text-center text-text-secondary">{lineaDespuesTexto}</p>
		<Guia grupos={guia} clase="mt-4 justify-center" />
	</Tarima>
	<!-- Herramientas: sumar descanso, corregir cantidad, reportar dolor. Viven en el contenido. -->
	<div class="mt-4 flex flex-col gap-2">
		<Boton variante="secundario" onclick={manejarSumarDescanso}>{M.sesion.botonSumarDescanso}</Boton>
		<Boton variante="secundario" onclick={() => modoAjusteDescanso = true}>{M.sesion.botonAjustarReps}</Boton>
		<Boton variante="secundario" onclick={onAbrirReporteDolor}>
			<span class="inline-flex items-center gap-2">
				<Alerta tamano="1.25em" />
				{M.sesion.botonReportarDolor}
			</span>
		</Boton>
	</div>
	<div class="mt-6">
		<Boton variante="secundario" onclick={pedirTerminar}>
			<span class="inline-flex items-center gap-2">
				<Bandera tamano="1.25em" />
				{M.sesion.botonTerminarSesion}
			</span>
		</Boton>
	</div>
	<BarraAccion>
		{#snippet primaria()}
			<!-- Siempre "Omitir descanso"; al llegar a 0 la sesión
			     avanza sola, no se convierte en "Continuar": ese cambio
			     de copia no se alcanzaba a ver y confundía. -->
			<Boton variante="primario" tamano="grande" onclick={onFinDescanso} silencioso>
				<span class="inline-flex items-center gap-2">
					<Saltar tamano="1.25em" />
					{M.sesion.botonSaltarDescanso}
				</span>
			</Boton>
		{/snippet}
	</BarraAccion>
{/if}
