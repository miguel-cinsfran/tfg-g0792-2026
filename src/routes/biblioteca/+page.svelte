<script lang="ts">
	// Lista de la biblioteca: un botón por ejercicio que navega al
	// detalle a pantalla completa (/biblioteca/[id]). El detalle se abre
	// aparte porque intercalado entre los ejercicios confundía al lector.
	import { liveQuery } from 'dexie';
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { PATRONES } from '$lib/motor/schema';
	import type { Patron, EstadoEjercicio, Perfil } from '$lib/motor/schema';
	import { relacionConPersona } from '$lib/motor/variante-actual';
	import type { RelacionVariante } from '$lib/motor/variante-actual';
	import { obtenerCatalogo } from '$lib/catalogo/estado';
	import { obtenerEstadosBloqueados } from '$lib/db/estado';
	import { obtenerPerfil } from '$lib/db/perfil';
	import { anunciarAssertive } from '$lib/a11y/live-region';
	import { CODIGO_LECTURA_FALLIDA } from '$lib/errores/mensajes';
	import { textoDeError } from '$lib/errores/texto';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import {
		registrarOrigenDetalle,
		leerOrigenDetalle,
		limpiarOrigenDetalle,
	} from '$lib/a11y/origen-detalle.svelte';
	import { M } from '$lib/mensajes/ui';
	import ConsejoPrimeraVez from '$lib/components/ConsejoPrimeraVez.svelte';
	import { etiquetaPatron, etiquetaZona } from '$lib/catalogo/etiquetas';
	import { capitalizar } from '$lib/ui/texto';
	import type { EjercicioValidado } from '$lib/catalogo/schema';
	import FiguraEjercicio from '$lib/components/FiguraEjercicio.svelte';
	import ChevronDerecha from '$lib/components/iconos/ChevronDerecha.svelte';
	import Candado from '$lib/components/iconos/Candado.svelte';

	let heading = $state<HTMLElement>();
	// El origen se lee sin seguimiento: limpiarlo tras restaurar el foco
	// no debe re-ejecutar el efecto y arrebatarle el foco al botón.
	$effect(() => {
		const id = untrack(leerOrigenDetalle);
		if (id !== null) {
			const boton = document.getElementById(`ej-${id}`);
			if (boton instanceof HTMLElement) {
				boton.scrollIntoView({ block: 'center' });
				boton.focus();
				limpiarOrigenDetalle();
				return;
			}
		}
		enfocarPrincipal(heading);
	});

	const catalogo = obtenerCatalogo();
	const PAGINAS_CONSEJO = M.consejos.paginas.ejercicios.map((texto) => ({ texto }));

	let bloqueos = $state<Map<string, EstadoEjercicio>>(new Map());
	$effect(() => {
		const sub = liveQuery(() => obtenerEstadosBloqueados()).subscribe({
			next: (lista) => { bloqueos = new Map(lista.map((b) => [b.ejercicio_id, b])); },
			error: (e) => { anunciarAssertive(textoDeError(e, CODIGO_LECTURA_FALLIDA)); },
		});
		return () => sub.unsubscribe();
	});

	// null = sin perfil o lectura fallida: sin marcas de fuera del plan.
	let perfil = $state<Perfil | null | undefined>(undefined);
	$effect(() => {
		const sub = liveQuery(() => obtenerPerfil()).subscribe({
			next: (v) => { perfil = v ?? null; },
			error: () => { perfil = null; },
		});
		return () => sub.unsubscribe();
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
		return {
			etiqueta: '',
			resto: M.biblioteca.nivelDeEjercicio(ej.nivel_requerido, bloqueos.has(ej.id)),
		};
	}

	const grupos = PATRONES
		.map((patron: Patron) => ({
			patron,
			ejercicios: catalogo.filter((e: EjercicioValidado) => e.patron === patron),
		}))
		.filter((g: { patron: Patron; ejercicios: EjercicioValidado[] }) => g.ejercicios.length > 0);

	function abrir(ej: EjercicioValidado): void {
		registrarOrigenDetalle(ej.id);
		goto(resolve('/biblioteca/[id]', { id: ej.id }));
	}
</script>

<svelte:head><title>{M.biblioteca.titulo}</title></svelte:head>
<h1 bind:this={heading} tabindex="-1">{M.biblioteca.titulo}</h1>

{#each grupos as grupo (grupo.patron)}
	<section aria-labelledby="patron-{grupo.patron}">
		<div class="mt-6">
			<h2 id="patron-{grupo.patron}">
				{capitalizar(etiquetaPatron(grupo.patron))}
			</h2>
		</div>
		<!-- Un bloque por grupo: las filas se separan con divide, sin fondo
		     ni borde propios. El anillo de foco va hacia adentro para que
		     el recorte de las esquinas no lo oculte. -->
		<ul class="list-none m-0 p-0 mt-2 bg-surface-alt border-2 border-borde-bloque rounded-lg divide-y divide-border overflow-hidden">
			{#each grupo.ejercicios as ej (ej.id)}
				{@const relacion = relacionDe(ej)}
				{@const linea = lineaDe(ej, relacion)}
				<li>
					<button
						type="button"
						id="ej-{ej.id}"
						aria-label={M.biblioteca.nombreFila(ej.nombre, linea.etiqueta + linea.resto)}
						class="w-full min-h-12 flex items-center gap-3 text-left px-4 py-3 transition-colors hover:bg-surface-raised active:bg-surface-raised focus-visible:outline-2 focus-visible:outline-acento focus-visible:-outline-offset-2 group"
						onclick={() => abrir(ej)}
					>
						<div class="w-[18%] max-w-[3rem] shrink">
							{#if bloqueos.has(ej.id)}
								<Candado tamano="1.25em" clase="text-text-secondary" />
							{:else}
								<FiguraEjercicio id={ej.id} tamano="3rem" clase="max-w-full h-auto" />
							{/if}
						</div>
						<div class="flex-1 min-w-0">
							<span class="block font-semibold text-text-primary break-words">
								{ej.nombre}
							</span>
							<span class="block text-sm text-text-secondary">
								{#if relacion === 'actual'}
									<span class="font-bold text-accion">{linea.etiqueta}</span>{linea.resto}
								{:else if relacion === 'anterior_superada'}
									<span class="text-text-primary">{linea.etiqueta}</span>{linea.resto}
								{:else}
									{linea.etiqueta}{linea.resto}
								{/if}
							</span>
						</div>
						<ChevronDerecha tamano="1.25em"
							clase="text-text-secondary shrink-0 transition-transform group-hover:translate-x-0.5" />
					</button>
				</li>
			{/each}
		</ul>
	</section>
{/each}

{#if perfil !== undefined}
	<ConsejoPrimeraVez
		id="ejercicios"
		titulo={M.consejos.titulo.ejercicios}
		paginas={PAGINAS_CONSEJO}
		textoFinal={M.consejos.entendido}
		hayPerfil={perfil !== null}
	/>
{/if}
