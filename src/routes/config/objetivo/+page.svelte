<script lang="ts">
	import { suscribirPerfil } from '$lib/db/consultas';
	import { actualizarPerfil } from '$lib/db/perfil';
	import { anunciarAssertive } from '$lib/a11y/live-region';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { CODIGO_ESCRITURA_FALLIDA } from '$lib/errores/mensajes';
	import { textoDeError } from '$lib/errores/texto';
	import { OBJETIVOS, type Objetivo, type Perfil } from '$lib/motor/schema';
	import { etiquetaObjetivo, descripcionObjetivo } from '$lib/catalogo/etiquetas';
	import { M } from '$lib/mensajes/ui';
	import EstadoLectura from '$lib/components/EstadoLectura.svelte';
	import GrupoSeleccion from '$lib/components/GrupoSeleccion.svelte';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';

	const idTitulo = 'titulo-objetivo';
	let perfil = $state<Perfil | null | undefined>(undefined);
	let errorLectura = $state<string | null>(null);
	let objetivoElegido = $state<Objetivo | null>(null);
	let errorEscritura = $state<string | null>(null);

	$effect(() => {
		return suscribirPerfil(
			(v) => { perfil = v; },
			(m) => { errorLectura = m; }
		);
	});

	// La elección arranca con el objetivo actual. Cada cambio se aplica
	// al instante, sin Guardar ni Cancelar: se sale con el Atrás.
	$effect(() => {
		if (perfil === null || perfil === undefined) return;
		if (objetivoElegido === null) objetivoElegido = perfil.objetivo;
	});

	// Solo dispara ante un cambio real: el prellenado iguala al perfil y
	// la suscripción lo vuelve a igualar tras aplicar.
	$effect(() => {
		const elegido = objetivoElegido;
		if (elegido === null || perfil === null || perfil === undefined) return;
		if (elegido === perfil.objetivo) return;
		void aplicar(elegido);
	});

	async function aplicar(objetivo: Objetivo) {
		errorEscritura = null;
		try {
			await actualizarPerfil({ objetivo });
			avisar(M.configuracion.objetivo.avisoAplicado(etiquetaObjetivo(objetivo)), 'exito');
		} catch (e) {
			// Vuelve a lo guardado: la tarjeta muestra lo elegido, no lo
			// que quedó.
			objetivoElegido = perfil?.objetivo ?? null;
			errorEscritura = textoDeError(e, CODIGO_ESCRITURA_FALLIDA);
			anunciarAssertive(errorEscritura);
		}
	}
</script>

<PantallaConfig
	titulo={M.configuracion.objetivo.titulo}
	volverA="/config/plan"
	{idTitulo}
>
{#if errorLectura !== null || perfil === undefined || objetivoElegido === null}
	<EstadoLectura error={errorLectura} cargando={M.configuracion.objetivo.cargando} />
{:else}
	<GrupoSeleccion
		primero
		etiquetadoPor={idTitulo}
		nombre="objetivo"
		opciones={OBJETIVOS.map((obj) => ({
			valor: obj,
			etiqueta: etiquetaObjetivo(obj),
			descripcion: descripcionObjetivo(obj)
		}))}
		bind:valor={objetivoElegido}
		id="grupo-objetivo-config"
	/>
	{#if errorEscritura !== null}
		<p>{errorEscritura}</p>
	{/if}
{/if}
</PantallaConfig>
