<script lang="ts">
	// Detalle de un ejercicio. La barra de pestañas la pone el layout.
	// También viven acá la reactivación de un ejercicio bloqueado por
	// dolor y la bajada a mano de la variante actual.
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { Ejercicio, EstadoEjercicio, Perfil } from '$lib/motor/schema';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { obtenerCatalogo } from '$lib/catalogo/estado';
	import { marcarResuelto, cambiarVarianteActual, PREFIJO_RAZON_DOLOR } from '$lib/db/estado';
	import { suscribirBloqueados } from '$lib/db/consultas';
	import { obtenerPerfil } from '$lib/db/perfil';
	import { bajarVariante } from '$lib/motor/progresion';
	import {
		cadenaDe,
		idVarianteActualDe,
		relacionConPersona,
	} from '$lib/motor/variante-actual';
	import { anunciarPolite, anunciarAssertive } from '$lib/a11y/live-region';
	import { textoDeError } from '$lib/errores/texto';
	import {
		leerOrigenDetalle,
		limpiarOrigenDetalle,
	} from '$lib/a11y/origen-detalle.svelte';
	import { M } from '$lib/mensajes/ui';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { etiquetaPatron, etiquetaZona } from '$lib/catalogo/etiquetas';
	import { capitalizar } from '$lib/ui/texto';
	import Boton from '$lib/components/Boton.svelte';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import DemostracionEjercicio from '$lib/components/DemostracionEjercicio.svelte';
	import DescripcionEjercicio from '$lib/components/DescripcionEjercicio.svelte';
	import EstadoLectura from '$lib/components/EstadoLectura.svelte';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';
	import Modal from '$lib/components/Modal.svelte';

	const FORMATO_FECHA = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' });
	const catalogo = [...obtenerCatalogo()];

	let heading = $state<HTMLElement>();
	let parrafoRelacion = $state<HTMLElement>();
	$effect(() => { enfocarPrincipal(heading); });

	let ejercicio = $derived(obtenerEjercicio(page.params.id ?? ''));

	let errorLectura = $state<string | null>(null);
	let confirmandoReactivacion = $state(false);
	let reactivando = $state(false);
	let propuesta = $state<Extract<ReturnType<typeof bajarVariante>, { tipo: 'cambio' }> | null>(null);
	let guardandoBajar = $state(false);
	let estados = $state<EstadoEjercicio[] | null>(null);
	$effect(() => {
		return suscribirBloqueados(
			(lista) => { estados = lista; },
			(m) => {
				errorLectura = m;
				confirmandoReactivacion = false;
				propuesta = null;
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
				propuesta = null;
			},
		);
	});

	let relacion = $derived(
		ejercicio && perfil && estados ? relacionConPersona(ejercicio, perfil, estados, catalogo) : null,
	);
	let cadena = $derived(ejercicio ? cadenaDe(ejercicio, catalogo) : []);
	let indice = $derived(ejercicio ? cadena.findIndex((e) => e.id === ejercicio.id) : -1);
	let idActual = $derived(
		perfil && ejercicio ? idVarianteActualDe(ejercicio, perfil, catalogo) : null,
	);
	let actual = $derived(
		idActual === null ? null : cadena.find((e) => e.id === idActual) ?? null,
	);
	let anterior = $derived(indice > 0 ? cadena[indice - 1] : null);

	function textoPausa(): string {
		if (!bloqueo) return '';
		const zonas = bloqueo.razon_bloqueo?.replace(PREFIJO_RAZON_DOLOR, '').toLowerCase() ?? null;
		const frase = M.biblioteca.bloqueadoPorDolor(zonas);
		return bloqueo.fecha_revision === null
			? frase
			: `${frase} ${M.biblioteca.fraseRevision(FORMATO_FECHA.format(bloqueo.fecha_revision))}`;
	}

	function textoRelacion(): string {
		if (!ejercicio) return '';
		if (bloqueo) return textoPausa();
		switch (relacion) {
			case 'actual': {
				const siguiente = cadena[indice + 1];
				return siguiente
					? M.biblioteca.relacionActual(siguiente.nombre)
					: M.biblioteca.relacionActualExtremo;
			}
			case 'anterior_superada':
				return M.biblioteca.relacionSuperada(actual?.nombre ?? '');
			case 'siguiente':
				return M.biblioteca.relacionSiguiente(actual?.nombre ?? '');
			case 'mas_adelante':
				return M.biblioteca.relacionMasAdelante(actual?.nombre ?? '');
			case 'fuera_por_equipo':
				return M.biblioteca.relacionFueraEquipo;
			case 'fuera_por_dolor': {
				const zonas = (perfil?.zonas_dolor_preexistente ?? [])
					.filter((z) => ejercicio.zonas_involucradas.includes(z))
					.map((z) => etiquetaZona(z).toLowerCase())
					.join(', ');
				return M.biblioteca.relacionFueraDolor(zonas);
			}
			default:
				return '';
		}
	}

	// La fila de la cadena dice lo mismo que la lista de Ejercicios:
	// nombre arriba y relación con el nivel abajo, o la causa de estar
	// fuera del plan.
	function segundaLineaCadena(variante: Ejercicio): string {
		if (variante.id === ejercicio?.id) return M.biblioteca.esteEjercicio;
		const p = errorLectura === null ? perfil : null;
		if (!p || estados === null) return M.biblioteca.nivelDeEjercicio(variante.nivel_requerido, false);
		const r = relacionConPersona(variante, p, estados, catalogo);
		switch (r) {
			case 'actual':
				return M.biblioteca.relacionConNivel(
					M.biblioteca.etiquetaRelacion.actual,
					variante.nivel_requerido,
				);
			case 'anterior_superada':
				return M.biblioteca.relacionConNivel(
					M.biblioteca.etiquetaRelacion.anterior_superada,
					variante.nivel_requerido,
				);
			case 'siguiente':
				return M.biblioteca.relacionConNivel(
					M.biblioteca.etiquetaRelacion.siguiente,
					variante.nivel_requerido,
				);
			case 'mas_adelante':
				return M.biblioteca.relacionConNivel(
					M.biblioteca.etiquetaRelacion.mas_adelante,
					variante.nivel_requerido,
				);
			case 'fuera_por_equipo':
				return M.biblioteca.fueraPorAnclaje;
			case 'fuera_por_dolor': {
				const zonas = p.zonas_dolor_preexistente
					.filter((z) => variante.zonas_involucradas.includes(z))
					.map((z) => etiquetaZona(z).toLowerCase())
					.join(', ');
				return M.biblioteca.fueraPorDolor(zonas);
			}
			case 'en_pausa_por_dolor':
				return M.biblioteca.nivelDeEjercicio(variante.nivel_requerido, true);
		}
	}

	function abrirBajar(): void {
		if (!ejercicio || !perfil || !anterior || estados === null) return;
		const resultado = bajarVariante(ejercicio, catalogo, perfil, estados);
		if (resultado.tipo === 'cambio') propuesta = resultado;
	}

	async function confirmarBajar(): Promise<void> {
		if (!propuesta || !perfil || guardandoBajar) return;
		guardandoBajar = true;
		try {
			const destino = propuesta.destino.nombre;
			await cambiarVarianteActual(propuesta.estado_nuevo);
			perfil = {
				...perfil,
				variantes_actuales: {
					...perfil.variantes_actuales,
					...propuesta.variantes_actuales,
				},
			};
			propuesta = null;
			anunciarPolite(M.biblioteca.anuncioBajar(destino));
			await tick();
			// No es el foco de entrada: vuelve al contenido que cambió,
			// que es un párrafo y no el encabezado de la pantalla.
			parrafoRelacion?.focus();
		} catch (e) {
			anunciarAssertive(textoDeError(e, 'ERR-DB-WRITE'));
		} finally {
			guardandoBajar = false;
		}
	}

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
		// El sonido lo dispara el BotonVolver. Acá solo navegamos para
		// evitar el doble sonido. Con origen registrado, history.back()
		// (no goto: el navegador restaura el scroll y la lista enfoca
		// el ejercicio de origen); sin origen, el comportamiento de
		// siempre: goto a la lista.
		if (leerOrigenDetalle() !== null) {
			history.back();
		} else {
			limpiarOrigenDetalle();
			goto(resolve('/biblioteca'));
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
		<p bind:this={parrafoRelacion} tabindex="-1" class="mt-4">{textoRelacion()}</p>
	{/if}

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

	{#if relacion === 'actual' && anterior && errorLectura === null}
		<Boton variante="secundario" onclick={abrirBajar}>{M.biblioteca.botonBajar(anterior.nombre)}</Boton>
		{#if propuesta?.tipo === 'cambio'}
			{@const destino = propuesta.destino}
			<Modal abierto={true} titulo={M.biblioteca.tituloBajar} alCerrar={() => { propuesta = null; }}>
				<p>{M.biblioteca.confirmarBajar(destino.nombre, ejercicio.nombre)}</p>
				{#snippet acciones()}
					<Boton onclick={confirmarBajar} deshabilitado={guardandoBajar}>{M.biblioteca.botonConfirmarBajar}</Boton>
					<Boton variante="secundario" onclick={() => { propuesta = null; }} deshabilitado={guardandoBajar}>{M.biblioteca.cancelar}</Boton>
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
							etiqueta={M.biblioteca.nombreFila(variante.nombre, segundaLineaCadena(variante))}
							detalle={segundaLineaCadena(variante)}
							destacado
							onclick={() => verVariante(variante.id)}
						/>
					{/if}
				</li>
			{/each}
		</ul>
	</section>
{:else}
	<Cabecera onclick={volver}>
		<h1 bind:this={heading} tabindex="-1">{M.biblioteca.tituloNoEncontrado}</h1>
	</Cabecera>
	<p>{M.biblioteca.textoNoEncontrado}</p>
{/if}
