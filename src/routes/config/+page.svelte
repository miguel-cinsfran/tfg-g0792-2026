<script lang="ts">
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { suscribirPerfil, suscribirBloqueados } from '$lib/db/consultas';
	import { actualizarPerfil } from '$lib/db/perfil';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { anunciarAssertive } from '$lib/a11y/live-region';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { mensajePara, CODIGO_ESCRITURA_FALLIDA } from '$lib/errores/mensajes';
	import type { Perfil, EstadoEjercicio } from '$lib/motor/schema';
	import { etiquetaObjetivo } from '$lib/catalogo/etiquetas';
	import { M } from '$lib/mensajes/ui';
	import Boton from '$lib/components/Boton.svelte';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import GrupoSeleccion from '$lib/components/GrupoSeleccion.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import ChevronDerecha from '$lib/components/iconos/ChevronDerecha.svelte';
	import SeccionesAjustes from './SeccionesAjustes.svelte';

	let heading = $state<HTMLElement>();
	let perfil = $state<Perfil | null | undefined>(undefined);
	let errorLectura = $state<string | null>(null);
	let bloqueados = $state<EstadoEjercicio[] | undefined>(undefined);
	let errorEscritura = $state<string | null>(null);

	function volver() {
		goto(resolve('/perfil'));
	}

	// Ventana de opciones de días y duración: elegir aplica al instante
	// y cierra; el Atrás del sistema la cierra sin cambiar nada (el
	// Modal atiende 'volveratras'). El foco vuelve a la fila elegida.
	const DIAS = [2, 3, 4, 5];
	const DURACIONES = [20, 30, 45];

	let ventana: 'dias' | 'duracion' | null = $state(null);
	let diasElegidos = $state<string | null>(null);
	let duracionElegida = $state<string | null>(null);
	let errorDisponibilidad = $state<string | null>(null);
	let filaDias = $state<HTMLButtonElement>();
	let filaDuracion = $state<HTMLButtonElement>();

	function abrirDisponibilidad(cual: 'dias' | 'duracion') {
		if (perfil === null || perfil === undefined) return;
		errorDisponibilidad = null;
		if (cual === 'dias') diasElegidos = String(perfil.dias_semana);
		else duracionElegida = String(perfil.duracion_sesion_min);
		ventana = cual;
	}

	function cerrarDisponibilidad() {
		ventana = null;
	}

	$effect(() => {
		const elegidos = diasElegidos;
		if (ventana !== 'dias' || elegidos === null || perfil === null || perfil === undefined) return;
		if (Number(elegidos) === perfil.dias_semana) return;
		void aplicarDias(Number(elegidos));
	});

	$effect(() => {
		const elegida = duracionElegida;
		if (ventana !== 'duracion' || elegida === null || perfil === null || perfil === undefined) return;
		if (Number(elegida) === perfil.duracion_sesion_min) return;
		void aplicarDuracion(Number(elegida));
	});

	async function aplicarDias(dias: number) {
		errorDisponibilidad = null;
		try {
			await actualizarPerfil({ dias_semana: dias });
			avisar(M.configuracion.disponibilidad.avisoDias(dias), 'exito');
			ventana = null;
			await tick();
			filaDias?.focus();
		} catch (e) {
			errorDisponibilidad = mensajePara((e as { code?: string }).code ?? CODIGO_ESCRITURA_FALLIDA);
			anunciarAssertive(errorDisponibilidad);
		}
	}

	async function aplicarDuracion(minutos: number) {
		errorDisponibilidad = null;
		try {
			await actualizarPerfil({ duracion_sesion_min: minutos });
			avisar(M.configuracion.disponibilidad.avisoDuracion(minutos), 'exito');
			ventana = null;
			await tick();
			filaDuracion?.focus();
		} catch (e) {
			errorDisponibilidad = mensajePara((e as { code?: string }).code ?? CODIGO_ESCRITURA_FALLIDA);
			anunciarAssertive(errorDisponibilidad);
		}
	}

	$effect(() => {
		return suscribirPerfil(
			(v) => { perfil = v; },
			(m) => { errorLectura = m; }
		);
	});

	$effect(() => {
		return suscribirBloqueados(
			(v) => { bloqueados = v; },
			(m) => { errorLectura = m; }
		);
	});

	$effect(() => {
		enfocarPrincipal(heading);
	});

	// El error de una escritura del componente vuelve acá: con texto lo
	// guarda y lo anuncia en un solo lugar, con null lo borra sin anunciar.
	function alErrorEscritura(mensaje: string | null) {
		if (mensaje === null) {
			errorEscritura = null;
			return;
		}
		errorEscritura = mensaje;
		anunciarAssertive(mensaje);
	}
</script>

<svelte:head><title>{M.configuracion.indice.titulo}</title></svelte:head>

{#if errorLectura !== null}
	<Cabecera onclick={volver}>
		<h1 tabindex="-1" bind:this={heading}>{M.configuracion.indice.titulo}</h1>
	</Cabecera>
	<p>{errorLectura}</p>
{:else if perfil === undefined}
	<Cabecera onclick={volver}>
		<h1 tabindex="-1" bind:this={heading}>{M.configuracion.indice.titulo}</h1>
	</Cabecera>
	<p>{M.configuracion.indice.cargando}</p>
{:else if perfil === null}
	<Cabecera onclick={volver}>
		<h1 tabindex="-1" bind:this={heading}>{M.configuracion.indice.titulo}</h1>
	</Cabecera>
	<Boton variante="primario" onclick={() => goto(resolve('/onboarding'))}>{M.configuracion.indice.completarRegistro}</Boton>
{:else}
	<Cabecera onclick={volver}>
		<h1 tabindex="-1" bind:this={heading}>{M.configuracion.indice.titulo}</h1>
	</Cabecera>

	<section aria-labelledby="sec-plan" class="mt-4">
		<h2 id="sec-plan">{M.configuracion.indice.plan.titulo}</h2>
		<div class="flex flex-col gap-2">
			<!-- Como los ajustes de Android: la fila nombra el dato y muestra
			     el valor actual; el verbo sobra. -->
			<button
				type="button"
				onclick={() => goto(resolve('/config/objetivo'))}
				class="fila-configuracion"
			>
				<span>{M.configuracion.indice.plan.objetivo}</span>
				<span class="flex items-center gap-2 min-w-0">
					<span class="min-w-0 text-text-secondary">{etiquetaObjetivo(perfil.objetivo)}</span>
					<ChevronDerecha tamano="1.25em" clase="text-text-secondary shrink-0" />
				</span>
			</button>
			<button
				type="button"
				bind:this={filaDias}
				onclick={() => abrirDisponibilidad('dias')}
				aria-label={M.configuracion.indice.plan.diasFila(perfil.dias_semana)}
				class="fila-configuracion"
			>
				<span>{M.configuracion.indice.plan.diasPorSemana}</span>
				<span class="flex items-center gap-2 min-w-0">
					<span class="min-w-0 text-text-secondary tabular-nums">{perfil.dias_semana}</span>
					<ChevronDerecha tamano="1.25em" clase="text-text-secondary shrink-0" />
				</span>
			</button>
			<button
				type="button"
				bind:this={filaDuracion}
				onclick={() => abrirDisponibilidad('duracion')}
				aria-label={M.configuracion.indice.plan.duracionFila(perfil.duracion_sesion_min)}
				class="fila-configuracion"
			>
				<span>{M.configuracion.indice.plan.duracion}</span>
				<span class="flex items-center gap-2 min-w-0">
					<span class="min-w-0 text-text-secondary tabular-nums">{M.configuracion.indice.plan.duracionCorta(perfil.duracion_sesion_min)}</span>
					<ChevronDerecha tamano="1.25em" clase="text-text-secondary shrink-0" />
				</span>
			</button>
			<button
				type="button"
				onclick={() => goto(resolve('/config/datos'))}
				class="fila-configuracion"
			>
				<span class="flex-1">{M.configuracion.indice.plan.tusDatos}</span>
				<ChevronDerecha tamano="1.25em" clase="text-text-secondary" />
			</button>
			<button
				type="button"
				onclick={() => goto(resolve('/config/equipamiento'))}
				aria-label={M.perfil.resumen.equipo(perfil.tiene_anclaje)}
				class="fila-configuracion"
			>
				<span>{M.configuracion.indice.plan.equipo}</span>
				<span class="flex items-center gap-2 min-w-0">
					<span class="text-text-secondary text-right">{M.configuracion.indice.plan.equipoValor(perfil.tiene_anclaje)}</span>
					<ChevronDerecha tamano="1.25em" clase="text-text-secondary shrink-0" />
				</span>
			</button>
		</div>
	</section>

	<SeccionesAjustes perfil={perfil} bloqueados={bloqueados} alErrorEscritura={alErrorEscritura} />

	{#if errorEscritura !== null}
		<p>{errorEscritura}</p>
	{/if}

	<Modal
		abierto={ventana !== null}
		titulo={ventana === 'duracion' ? M.configuracion.disponibilidad.duracionSesion : M.configuracion.disponibilidad.eligeLosDias}
		alCerrar={cerrarDisponibilidad}
	>
		{#if ventana === 'dias' && diasElegidos !== null}
			<GrupoSeleccion
				leyenda={M.configuracion.disponibilidad.eligeLosDias}
				nombre="dias-config"
				opciones={DIAS.map((d) => ({ valor: String(d), etiqueta: M.configuracion.disponibilidad.opcionDias(d) }))}
				bind:valor={diasElegidos}
				id="grupo-dias-config"
			/>
		{:else if ventana === 'duracion' && duracionElegida !== null}
			<GrupoSeleccion
				leyenda={M.configuracion.disponibilidad.duracionSesion}
				nombre="duracion-config"
				opciones={DURACIONES.map((d) => ({ valor: String(d), etiqueta: M.configuracion.disponibilidad.opcionDuracion(d) }))}
				bind:valor={duracionElegida}
				id="grupo-duracion-config"
			/>
		{/if}
		{#if errorDisponibilidad !== null}
			<p>{errorDisponibilidad}</p>
		{/if}
	</Modal>
{/if}
