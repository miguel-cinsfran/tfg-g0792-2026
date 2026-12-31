<script lang="ts">
	// Pantalla de un movimiento: sus cadenas de variantes de la más fácil a la
	// más exigente, con dos listas encabezadas en abdomen. No lleva barra de
	// pestañas, como el detalle del ejercicio.
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { PATRONES } from '$lib/motor/schema';
	import type { Patron, EstadoEjercicio, Perfil } from '$lib/motor/schema';
	import { cadenaDe, relacionConPersona } from '$lib/motor/variante-actual';
	import type { RelacionVariante } from '$lib/motor/variante-actual';
	import { obtenerCatalogo } from '$lib/catalogo/estado';
	import { etiquetaPatron, etiquetaZona } from '$lib/catalogo/etiquetas';
	import { suscribirBloqueados, suscribirPerfil } from '$lib/db/consultas';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import {
		registrarOrigenDetalle,
		leerOrigenDetalle,
		limpiarOrigenDetalle,
	} from '$lib/a11y/origen-detalle.svelte';
	import { M } from '$lib/mensajes/ui';
	import { capitalizar } from '$lib/ui/texto';
	import type { EjercicioValidado } from '$lib/catalogo/schema';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import EstadoLectura from '$lib/components/EstadoLectura.svelte';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';
	import FiguraEjercicio from '$lib/components/FiguraEjercicio.svelte';
	import Candado from '$lib/components/iconos/Candado.svelte';

	const catalogo = obtenerCatalogo();

	let patron = $derived(
		(PATRONES as readonly string[]).includes(page.params.patron ?? '')
			? (page.params.patron as Patron)
			: null,
	);
	let cadenas = $derived(patron
		? catalogo
			.filter((e: EjercicioValidado) => e.patron === patron && e.regresion_id === null)
			.map((base) => cadenaDe(base, catalogo))
		: []);

	let heading = $state<HTMLElement>();
	$effect(() => {
		const id = untrack(() => leerOrigenDetalle('movimiento'));
		if (id !== null) {
			const boton = document.getElementById(`ej-${id}`);
			if (boton instanceof HTMLElement) {
				boton.scrollIntoView({ block: 'center' });
				boton.focus();
				limpiarOrigenDetalle('movimiento');
				return;
			}
		}
		enfocarPrincipal(heading);
	});

	let errorLectura = $state<string | null>(null);
	let bloqueos = $state<Map<string, EstadoEjercicio>>(new Map());
	$effect(() => {
		return suscribirBloqueados(
			(lista) => { bloqueos = new Map(lista.map((b) => [b.ejercicio_id, b])); },
			(m) => { errorLectura = m; },
		);
	});

	let perfil = $state<Perfil | null | undefined>(undefined);
	$effect(() => {
		return suscribirPerfil(
			(v) => { perfil = v; },
			(m) => { errorLectura = m; },
		);
	});

	// La relación manda: primero lo que impide entrenar, después la
	// posición en la cadena respecto de la variante actual.
	// Sin perfil no hay relación que mostrar y queda el nivel de siempre.
	function relacionDe(ej: EjercicioValidado): RelacionVariante | null {
		const p = perfil;
		if (!p) return null;
		return relacionConPersona(ej, p, [...bloqueos.values()], [...catalogo]);
	}

	function etiquetaDe(relacion: RelacionVariante): string | null {
		switch (relacion) {
			case 'actual':
				return M.biblioteca.etiquetaRelacion.actual;
			case 'anterior_superada':
				return M.biblioteca.etiquetaRelacion.anterior_superada;
			case 'siguiente':
				return M.biblioteca.etiquetaRelacion.siguiente;
			case 'mas_adelante':
				return M.biblioteca.etiquetaRelacion.mas_adelante;
			default:
				return null;
		}
	}

	function zonasFueraDe(ej: EjercicioValidado): string {
		// `perfil` es state mutable: se angosta en una variable local
		// antes del filter.
		const p = perfil;
		const zonas = ej.zonas_involucradas.filter((z) => p?.zonas_dolor_preexistente.includes(z));
		return zonas.map((z) => etiquetaZona(z).toLowerCase()).join(', ');
	}

	// La etiqueta va aparte para resaltar la actual y la superada sin
	// tocar el resto de la segunda línea.
	function lineaDe(
		ej: EjercicioValidado,
		relacion: RelacionVariante | null,
	): { etiqueta: string; resto: string } {
		const etiqueta = relacion === null ? null : etiquetaDe(relacion);
		if (etiqueta !== null) {
			const linea = M.biblioteca.relacionConNivel(etiqueta, ej.nivel_requerido);
			return { etiqueta, resto: linea.slice(etiqueta.length) };
		}
		if (relacion === 'fuera_por_equipo') {
			return { etiqueta: '', resto: M.biblioteca.fueraPorAnclaje };
		}
		if (relacion === 'fuera_por_dolor') {
			return { etiqueta: '', resto: M.biblioteca.fueraPorDolor(zonasFueraDe(ej)) };
		}
		if (relacion === 'fuera_por_eleccion') {
			return { etiqueta: '', resto: M.biblioteca.fueraPorEleccion };
		}
		return {
			etiqueta: '',
			resto: M.biblioteca.nivelDeEjercicio(ej.nivel_requerido, bloqueos.has(ej.id)),
		};
	}

	function abrir(ej: EjercicioValidado): void {
		registrarOrigenDetalle(ej.id, 'movimiento');
		goto(resolve('/biblioteca/[id]', { id: ej.id }));
	}

	function volver(): void {
		// history.back() con un origen biblioteca viejo regresaría al ejercicio, no a la pestaña.
		goto(resolve('/biblioteca'));
	}
</script>

<svelte:head><title>{patron ? capitalizar(etiquetaPatron(patron)) : M.biblioteca.movimientoNoEncontrado}</title></svelte:head>

{#if patron}
	<Cabecera onclick={volver}>
		<h1 bind:this={heading} tabindex="-1">{capitalizar(etiquetaPatron(patron))}</h1>
	</Cabecera>
	<p>{M.biblioteca.ordenDeVariantes}</p>
	{#if errorLectura !== null}
		<EstadoLectura error={errorLectura} />
	{:else}
		{#each cadenas as cadena (cadena[0].id)}
			<section>
				{#if cadenas.length > 1}
					<h2 class="mt-4">
						{M.biblioteca.tituloDeCadena(cadena[0].nombre, cadena[cadena.length - 1].nombre)}
					</h2>
				{/if}
				<ul class="list-none m-0 p-0 mt-2 grupo-filas">
					{#each cadena as ej (ej.id)}
						{@const relacion = relacionDe(ej)}
						{@const linea = lineaDe(ej, relacion)}
						<li>
							<FilaEnlace
								id="ej-{ej.id}"
								titulo={ej.nombre}
								etiqueta={M.biblioteca.nombreFila(ej.nombre, linea.etiqueta + linea.resto)}
								destacado
								onclick={() => abrir(ej)}
							>
								{#snippet antes()}
									<div class="w-[18%] max-w-[3rem] shrink">
										{#if bloqueos.has(ej.id)}
											<Candado tamano="1.25em" clase="text-text-secondary" />
										{:else}
											<FiguraEjercicio id={ej.id} tamano="3rem" clase="max-w-full h-auto" />
										{/if}
									</div>
								{/snippet}
								{#snippet detalle()}
									{#if relacion === 'actual'}
										<span class="font-bold text-accion">{linea.etiqueta}</span>{linea.resto}
									{:else if relacion === 'anterior_superada'}
										<span class="text-text-primary">{linea.etiqueta}</span>{linea.resto}
									{:else}
										{linea.etiqueta}{linea.resto}
									{/if}
								{/snippet}
							</FilaEnlace>
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	{/if}
{:else}
	<Cabecera onclick={volver}>
		<h1 bind:this={heading} tabindex="-1">{M.biblioteca.movimientoNoEncontrado}</h1>
	</Cabecera>
	<p>{M.biblioteca.textoMovimientoNoEncontrado}</p>
{/if}
