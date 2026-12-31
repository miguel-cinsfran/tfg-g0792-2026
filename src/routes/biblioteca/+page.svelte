<script lang="ts">
	// Lista de la biblioteca: un botón por ejercicio que navega al
	// detalle a pantalla completa (/biblioteca/[id]). El detalle se abre
	// aparte porque intercalado entre los ejercicios confundía al lector.
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { PATRONES } from '$lib/motor/schema';
	import type { Patron, EstadoEjercicio, Perfil } from '$lib/motor/schema';
	import { relacionConPersona } from '$lib/motor/variante-actual';
	import type { RelacionVariante } from '$lib/motor/variante-actual';
	import { obtenerCatalogo } from '$lib/catalogo/estado';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { suscribirBloqueados, suscribirEstados, suscribirHistorial, suscribirPerfil } from '$lib/db/consultas';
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
	import EstadoLectura from '$lib/components/EstadoLectura.svelte';
	import FiguraEjercicio from '$lib/components/FiguraEjercicio.svelte';
	import EscenarioKin from '$lib/components/EscenarioKin.svelte';
	import { kinSeMuestra } from '$lib/kin/presencia';
	import { escenaDeEjercicios } from '$lib/kin/escenas-de-pestanas';
	import { memoriaDeKin } from '$lib/kin/memoria';
	import { obtenerVistaPrevia } from '$lib/motor/vista-previa';
	import { segundosParaEstimar } from '$lib/sesion/ajustes-sesion';
	import { vueltaVigente } from '$lib/sesion/vuelta-elegida';
	import type { SesionCompletada } from '$lib/motor/schema';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';
	import Candado from '$lib/components/iconos/Candado.svelte';

	let conKin = $state(kinSeMuestra());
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

	let errorLectura = $state<string | null>(null);
	let bloqueos = $state<Map<string, EstadoEjercicio>>(new Map());
	$effect(() => {
		return suscribirBloqueados(
			(lista) => { bloqueos = new Map(lista.map((b) => [b.ejercicio_id, b])); },
			(m) => { errorLectura = m; },
		);
	});

	// null = sin perfil: sin marcas de fuera del plan.
	let perfil = $state<Perfil | null | undefined>(undefined);
	let estados = $state<EstadoEjercicio[] | undefined>(undefined);
	let historial = $state<SesionCompletada[] | undefined>(undefined);
	let paginasConsejo = $state<{ texto: string }[]>([]);
	$effect(() => {
		return suscribirPerfil(
			(v) => { perfil = v; },
			(m) => { errorLectura = m; },
		);
	});
	$effect(() => {
		return suscribirEstados(
			(v) => { estados = v; },
			(m) => { errorLectura = m; },
		);
	});
	$effect(() => {
		return suscribirHistorial(
			(v) => { historial = v; },
			(m) => { errorLectura = m; },
		);
	});
	$effect(() => {
		if (perfil === null || perfil === undefined) return;
		if (untrack(() => paginasConsejo.length === 0)) {
			const nombre = perfil.nombre;
			untrack(() => {
				paginasConsejo = M.consejos.paginas.ejercicios(nombre).map((texto) => ({ texto }));
			});
		}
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

	let vistaPrevia = $derived(perfil && estados && historial
		? obtenerVistaPrevia(perfil, estados, historial[0] ?? null, [...catalogo],
			segundosParaEstimar(), vueltaVigente(historial, Date.now()))
		: null);
	let memoria = $derived(perfil && historial
		? memoriaDeKin({
			perfil,
			historial: [...historial],
			ahora: Date.now(),
			nombreDeEjercicio: (id) => obtenerEjercicio(id)?.nombre,
		})
		: null);
	let escenaKin = $derived(
		escenaDeEjercicios({
			perfil,
			estados: [...bloqueos.values()],
			catalogo,
			nombre: perfil?.nombre ?? '',
			ahora: Date.now(),
			memoria,
			primerEjercicio: vistaPrevia?.plan[0]
				? obtenerEjercicio(vistaPrevia.plan[0].ejercicio_id)?.nombre ?? ''
				: '',
		}),
	);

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

{#if errorLectura !== null}
	<EstadoLectura error={errorLectura} />
{:else}
	{#if perfil !== undefined && historial !== undefined && conKin}
		<EscenarioKin escena={escenaKin} />
	{/if}
{#each grupos as grupo (grupo.patron)}
	<section aria-labelledby="patron-{grupo.patron}">
		<div class="mt-6">
			<h2 id="patron-{grupo.patron}">
				{capitalizar(etiquetaPatron(grupo.patron))}
			</h2>
		</div>
		<ul class="list-none m-0 p-0 mt-2 grupo-filas">
			{#each grupo.ejercicios as ej (ej.id)}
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

{#if perfil !== undefined && perfil !== null}
	<ConsejoPrimeraVez
		id="ejercicios"
		titulo={M.consejos.titulo.ejercicios}
		paginas={paginasConsejo}
		textoFinal={M.consejos.entendido}
		hayPerfil
	/>
{/if}
{/if}
