<script lang="ts">
	// Detalle de un ejercicio. La barra de pestañas la pone el layout.
	// También vive aquí la reactivación de un ejercicio bloqueado por dolor;
	// lo que el detalle ofrece sobre el plan lo reúne PlanDelMovimiento.
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { EstadoEjercicio, Perfil } from '$lib/motor/schema';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { obtenerCatalogo } from '$lib/catalogo/estado';
	import { marcarResuelto } from '$lib/db/estado';
	import { suscribirBloqueados } from '$lib/db/consultas';
	import { obtenerPerfil } from '$lib/db/perfil';
	import { cadenaDe, idVarianteActualDe, relacionConPersona } from '$lib/motor/variante-actual';
	import { anunciarPolite, anunciarAssertive } from '$lib/a11y/live-region';
	import { textoDeError } from '$lib/errores/texto';
	import {
		leerOrigenDetalle,
		limpiarOrigenDetalle,
	} from '$lib/a11y/origen-detalle.svelte';
	import { M } from '$lib/mensajes/ui';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { etiquetaPatron } from '$lib/catalogo/etiquetas';
	import { capitalizar } from '$lib/ui/texto';
	import Boton from '$lib/components/Boton.svelte';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import DemostracionEjercicio from '$lib/components/DemostracionEjercicio.svelte';
	import DescripcionEjercicio from '$lib/components/DescripcionEjercicio.svelte';
	import EstadoLectura from '$lib/components/EstadoLectura.svelte';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import PlanDelMovimiento, {
		segundaLineaCadena,
		textoRelacion,
	} from '$lib/components/PlanDelMovimiento.svelte';

	const catalogo = [...obtenerCatalogo()];

	let heading = $state<HTMLElement>();
	let parrafoRelacion = $state<HTMLElement>();
	$effect(() => { enfocarPrincipal(heading); });

	let ejercicio = $derived(obtenerEjercicio(page.params.id ?? ''));

	let errorLectura = $state<string | null>(null);
	let confirmandoReactivacion = $state(false);
	let reactivando = $state(false);
	let estados = $state<EstadoEjercicio[] | null>(null);
	$effect(() => {
		return suscribirBloqueados(
			(lista) => { estados = lista; },
			(m) => {
				errorLectura = m;
				confirmandoReactivacion = false;
			},
		);
	});
	let bloqueo = $derived(
		estados?.find((e) => e.ejercicio_id === page.params.id && e.bloqueado) ?? null,
	);

	// La variante actual vive en el perfil y afecta la PRÓXIMA sesión.
	let perfil = $state<Perfil | null | undefined>(undefined);
	$effect(() => {
		obtenerPerfil().then(
			(p) => { perfil = p ?? null; },
			(e) => {
				errorLectura = textoDeError(e, 'ERR-DB-READ');
				confirmandoReactivacion = false;
			},
		);
	});

	let relacion = $derived(
		ejercicio && perfil && estados ? relacionConPersona(ejercicio, perfil, estados, catalogo) : null,
	);
	let cadena = $derived(ejercicio ? cadenaDe(ejercicio, catalogo) : []);
	let idActual = $derived(
		perfil && ejercicio ? idVarianteActualDe(ejercicio, perfil, catalogo) : null,
	);
	let actual = $derived(
		idActual === null ? null : cadena.find((e) => e.id === idActual) ?? null,
	);

	async function confirmarReactivacion(): Promise<void> {
		if (!ejercicio || reactivando) return;
		reactivando = true;
		try {
			await marcarResuelto(ejercicio.id, Date.now());
			anunciarPolite(M.biblioteca.anuncioReactivado(ejercicio.nombre));
		} catch (e) {
			anunciarAssertive(textoDeError(e, 'ERR-DB-WRITE'));
		} finally {
			reactivando = false;
			confirmandoReactivacion = false;
		}
	}

	function verVariante(id: string): void {
		goto(resolve('/biblioteca/[id]', { id }));
	}

	function volver(): void {
		// El sonido lo dispara el BotonVolver. Aquí solo navegamos para
		// evitar el doble sonido. Solo el origen de este ejercicio permite
		// history.back() para que el movimiento enfoque su fila; si el origen
		// es otro o no hay, va a la pantalla del movimiento de este ejercicio.
		if (ejercicio && leerOrigenDetalle('movimiento') === ejercicio.id) {
			history.back();
		} else {
			limpiarOrigenDetalle('movimiento');
			goto(ejercicio
				? resolve('/biblioteca/movimiento/[patron]', { patron: ejercicio.patron })
				: resolve('/biblioteca'));
		}
	}
</script>

<svelte:head><title>{ejercicio?.nombre ?? M.biblioteca.tituloRespaldo}</title></svelte:head>

{#if ejercicio}
	<Cabecera onclick={volver}>
		<h1 bind:this={heading} tabindex="-1">{ejercicio.nombre}</h1>
	</Cabecera>
	<p class="text-text-secondary">{M.biblioteca.lineaNivel(capitalizar(etiquetaPatron(ejercicio.patron)), ejercicio.nivel_requerido)}</p>
	<DemostracionEjercicio id={ejercicio.id} />

	{#if errorLectura !== null}
		<div class="mt-4"><EstadoLectura error={errorLectura} /></div>
	{:else}
		<p bind:this={parrafoRelacion} tabindex="-1" class="mt-4">
			{textoRelacion(ejercicio, relacion, cadena, cadena.findIndex((e) => e.id === ejercicio.id), actual, bloqueo, perfil ?? null)}
		</p>
	{/if}

	<PlanDelMovimiento
		{ejercicio}
		bind:perfil
		{estados}
		{errorLectura}
		bind:parrafoRelacion
	>
		{#if bloqueo && errorLectura === null}
			<Boton variante="secundario" onclick={() => { confirmandoReactivacion = true; }}>{M.biblioteca.botonReactivar}</Boton>
			{#if confirmandoReactivacion}
				<Modal abierto={true} titulo={M.biblioteca.tituloReactivar} alCerrar={() => { confirmandoReactivacion = false; }}>
					<p>{M.biblioteca.confirmarReactivar}</p>
					{#snippet acciones()}
						<Boton onclick={confirmarReactivacion} deshabilitado={reactivando}>{M.biblioteca.botonRehabilitar}</Boton>
						<Boton variante="secundario" onclick={() => { confirmandoReactivacion = false; }}>{M.biblioteca.cancelar}</Boton>
					{/snippet}
				</Modal>
			{/if}
		{/if}

		<DescripcionEjercicio descripcion={ejercicio.descripcion} encabezado="h2" />

		<section>
			<h2 class="mt-4">{M.biblioteca.tituloCadena}</h2>
			<ul class="list-none m-0 p-0 mt-2 grupo-filas">
				{#each cadena as variante (variante.id)}
					<li>
						{#if variante.id === ejercicio.id}
							<div class="fila-configuracion">
								<div class="flex-1 min-w-0 text-left" aria-hidden="true">
									<span class="block font-semibold text-text-primary break-words">{variante.nombre}</span>
									<span class="block text-sm text-text-secondary">{capitalizar(M.biblioteca.esteEjercicio)}</span>
								</div>
								<span class="sr-only">{M.biblioteca.nombreFila(variante.nombre, capitalizar(M.biblioteca.esteEjercicio))}</span>
							</div>
						{:else}
							<FilaEnlace
								titulo={variante.nombre}
								etiqueta={M.biblioteca.nombreFila(variante.nombre, segundaLineaCadena(variante, ejercicio, perfil ?? null, estados ?? [], catalogo, errorLectura))}
								detalle={segundaLineaCadena(variante, ejercicio, perfil ?? null, estados ?? [], catalogo, errorLectura)}
								destacado
								onclick={() => verVariante(variante.id)}
							/>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	</PlanDelMovimiento>
{:else}
	<Cabecera onclick={volver}>
		<h1 bind:this={heading} tabindex="-1">{M.biblioteca.tituloNoEncontrado}</h1>
	</Cabecera>
	<p>{M.biblioteca.textoNoEncontrado}</p>
{/if}
