<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';
	import Boton from './Boton.svelte';
	import Equis from './iconos/Equis.svelte';
	import { M } from '$lib/mensajes/ui';
	import { movimientoActivo } from '$lib/aspecto/movimiento';

	let {
		abierto,
		titulo,
		idTitulo,
		alCerrar,
		children,
		acciones,
	}: {
		abierto: boolean;
		titulo: string;
		// Id propio cuando el contenido de afuera nombra al grupo por el
		// título del diálogo: así el título se dice una sola vez.
		idTitulo?: string;
		alCerrar: () => void;
		children: Snippet;
		// Botones propios del diálogo (confirmar/cancelar). Si no se
		// proveen, queda el "Volver" de siempre.
		acciones?: Snippet;
	} = $props();

	let elementoPrevio: HTMLElement | null = $state(null);
	let abiertoAnterior = $state(false);
	let visible = $state(false);
	let cerrando = $state(false);
	const idDialogo = crypto.randomUUID();
	const tituloId = $derived(idTitulo ?? `${idDialogo}-titulo`);
	let zonaContenido = $state<HTMLElement>();
	let cabecera = $state<HTMLElement>();
	let pie = $state<HTMLElement>();
	let fondo = $state<HTMLElement>();
	let puestosInertes: HTMLElement[] = [];

	const selectorViva = '[aria-live], [role="alert"], [role="status"]';

	function ponerInerteA(elemento: HTMLElement): void {
		if (elemento.hasAttribute('inert')) return;
		if (elemento.matches(selectorViva)) return;
		if (elemento.querySelector(selectorViva) !== null) {
			for (const hijo of Array.from(elemento.children)) {
				if (hijo instanceof HTMLElement) ponerInerteA(hijo);
			}
			return;
		}
		elemento.setAttribute('inert', '');
		puestosInertes.push(elemento);
	}

	// Lo de afuera queda inerte para que el lector no escape al
	// fondo; las regiones vivas se salvan para seguir anunciando.
	function aplicarFondoInerte(): void {
		const dialogo = document.getElementById(idDialogo);
		if (!dialogo) return;
		let nodo: HTMLElement | null = dialogo;
		while (nodo !== null && nodo !== document.body) {
			const padre: HTMLElement | null = nodo.parentElement;
			if (padre === null) break;
			for (const hijo of Array.from(padre.children)) {
				if (hijo === nodo || hijo === fondo) continue;
				if (hijo instanceof HTMLElement) ponerInerteA(hijo);
			}
			nodo = padre;
		}
	}

	function quitarFondoInerte(): void {
		for (const elemento of puestosInertes) {
			elemento.removeAttribute('inert');
		}
		puestosInertes = [];
	}
	// true cuando queda contenido sin mostrar debajo: el pie lleva borde superior.
	let hayMasAbajo = $state(false);
	// true cuando el contenido supera lo visible: solo entonces la zona
	// entra en el orden de Tab.
	let hayDesborde = $state(false);
	// Con poco sitio para el contenido se desplaza el diálogo entero, para
	// que el pie no quede tapando lo que la persona tiene que leer.
	let apretado = $state(false);

	// Medido con el diseño normal aunque el diálogo esté apretado: el
	// encabezado y el pie no cambian de alto entre los dos diseños.
	function altoContenidoNormal(): number {
		const dialogo = document.getElementById(idDialogo);
		if (!dialogo || !cabecera || !pie) return 0;
		const alto = dialogo.clientHeight - cabecera.offsetHeight - pie.offsetHeight;
		return alto > 0 ? alto : (zonaContenido?.clientHeight ?? 0);
	}

	function actualizarMasAbajo(): void {
		const zona = zonaContenido;
		if (!zona) {
			hayMasAbajo = false;
			return;
		}
		const visible = altoContenidoNormal();
		// Tolerancia de 4 px: el redondeo de subpixeles no es "contenido".
		hayMasAbajo = visible > 0 && zona.scrollHeight - zona.scrollTop - visible > 4;
	}

	function actualizarDesborde(): void {
		const zona = zonaContenido;
		if (!zona) {
			hayDesborde = false;
			return;
		}
		const visible = altoContenidoNormal();
		// Tolerancia de 4 px: el redondeo de subpixeles no es desborde.
		hayDesborde = visible > 0 && zona.scrollHeight - visible > 4;
	}

	function actualizarApretado(): void {
		const zona = zonaContenido;
		const dialogo = document.getElementById(idDialogo);
		if (!zona || !dialogo || !cabecera || !pie) {
			apretado = false;
			return;
		}
		const visible = Math.max(0, dialogo.clientHeight - cabecera.offsetHeight - pie.offsetHeight);
		apretado = zona.scrollHeight - visible > 4 && visible < dialogo.clientHeight / 3;
	}

	function manejarRedimension(): void {
		actualizarApretado();
		actualizarMasAbajo();
		actualizarDesborde();
	}

	$effect(() => {
		if (abierto) {
			actualizarApretado();
			actualizarMasAbajo();
			actualizarDesborde();
		}
	});

	function manejarTeclado(e: KeyboardEvent): void {
		if (!abierto) return;
		if (e.key === 'Escape') {
			alCerrar();
			return;
		}
		if (e.key !== 'Tab') return;

		const dialogo = document.getElementById(idDialogo);
		if (!dialogo) return;

		const focusables = dialogo.querySelectorAll<HTMLElement>(
			'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
		);
		if (focusables.length === 0) return;

		const primero = focusables[0];
		const ultimo = focusables[focusables.length - 1];
		const indice = Array.prototype.indexOf.call(focusables, document.activeElement);

		// Trap solo en los bordes: en el medio decide el navegador con su
		// Tab nativo. índice -1 = foco en el h2 (tabindex -1): hacia
		// adelante fuerza el primero, hacia atrás envuelve al último.
		if (e.shiftKey) {
			if (indice <= 0) {
				e.preventDefault();
				ultimo.focus();
			}
		} else if (indice === -1 || indice === focusables.length - 1) {
			e.preventDefault();
			primero.focus();
		}
	}

	// Botón atrás de Android (lo emite el layout como evento cancelable):
	// con el modal abierto, atrás cierra el modal en vez de navegar.
	$effect(() => {
		const manejarVolverAtras = (e: Event): void => {
			if (!abierto) return;
			e.preventDefault();
			alCerrar();
		};
		window.addEventListener('volveratras', manejarVolverAtras);
		return () => window.removeEventListener('volveratras', manejarVolverAtras);
	});

	// El diálogo sigue en el DOM durante el fundido de salida. Con el
	// movimiento quitado se saca en el mismo cuadro, sin esperar.
	$effect(() => {
		if (abierto) {
			visible = true;
			cerrando = false;
			return;
		}
		if (!visible) return;
		if (!movimientoActivo()) {
			visible = false;
			return;
		}
		cerrando = true;
		const handle = setTimeout(() => {
			visible = false;
			cerrando = false;
		}, 150);
		return () => clearTimeout(handle);
	});

	// Solo actuar en transiciones, no en cada re-run. La destrucción
	// cubre el cierre sin abierto = false: las pantallas montan el Modal
	// dentro de un {#if}. Se restaura solo si el elemento previo sigue
	// en el documento: si la pantalla entera navegó, el foco de la
	// pantalla nueva gana. El foco no espera a que termine la salida.
	$effect(() => {
		const activo = abierto && visible;
		if (activo && !abiertoAnterior) {
			elementoPrevio = document.activeElement as HTMLElement;
			// Lo inerte no recibe foco: se aplica antes de ir al h2.
			aplicarFondoInerte();
			const dialogo = document.getElementById(idDialogo);
			if (dialogo) dialogo.scrollTop = 0;
			const h2 = dialogo?.querySelector('h2');
			h2?.focus();
		} else if (!activo && abiertoAnterior) {
			// Se quita antes de volver: el previo estaba inerte.
			quitarFondoInerte();
			elementoPrevio?.focus();
			elementoPrevio = null;
		}
		abiertoAnterior = activo;
	});

	onDestroy(() => {
		quitarFondoInerte();
		if (elementoPrevio?.isConnected) {
			elementoPrevio.focus();
		}
	});
</script>

<svelte:window onkeydown={manejarTeclado} onresize={manejarRedimension} />

{#if visible}
	<!-- Overlay -->
	<div
		bind:this={fondo}
		class="fixed inset-0 bg-black/60 z-40"
		class:fondo-modal-entrada={!cerrando}
		class:fondo-modal-salida={cerrando}
		aria-hidden="true"
	></div>

	<!-- Dialog: columna fija (encabezado + pie siempre visibles) con el
	     contenido scrolleando en el medio. El alto máximo deja libre la
	     zona de la barra de acción, que publica su medida en
	     --alto-barra-accion (0 px donde no hay barra). -->
	<div
		id={idDialogo}
		role="dialog"
		aria-modal="true"
		aria-labelledby={tituloId}
		class="fixed inset-x-4 top-1/2 -translate-y-1/2 z-50 bg-surface-alt border border-border rounded-lg max-w-lg mx-auto max-h-[calc(100svh-var(--alto-barra-accion,0px)-env(safe-area-inset-bottom)-3rem)] flex flex-col {apretado ? 'overflow-y-auto' : 'overflow-hidden'}"
		class:dialogo-entrada={!cerrando}
		class:dialogo-salida={cerrando}
	>
		<div class="flex flex-wrap items-start justify-between gap-[8px] px-6 pt-6 pb-4" bind:this={cabecera}>
			<h2 id={tituloId} tabindex="-1" class="text-xl font-semibold text-text-primary m-0 grow shrink-0 basis-[min-content] min-w-0 max-w-[calc(100%+1rem)] break-words">
				{titulo}
			</h2>
			<!-- Cierre del encabezado: nombre accesible distinto del "Volver"
			     del pie; el icono es decorativo (aria-hidden). -->
			<button
				type="button"
				aria-label={M.modal.cerrar}
				onclick={alCerrar}
				class="min-h-[min(3rem,64px)] min-w-[min(3rem,64px)] shrink-0 ml-auto flex items-center justify-center rounded-lg bg-surface-alt border border-border-strong text-text-primary hundirse active:brightness-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-acento focus-visible:ring-offset-2 touch-manipulation"
			>
				<Equis tamano="1.25em" />
			</button>
		</div>
	<!-- Una zona que se desplaza tiene que poder alcanzarse con el teclado
	     (WCAG 2.1.1), así que toma el foco solo cuando hay desborde: sin él,
	     el foco propio solo repite el contenido en el lector.
	     Sin nombre: con nombre TalkBack la anuncia como un bloque y no entra.
	     El tabindex se pasa por spread porque su valor es condicional y el
	     compilador no puede comprobarlo en el marcado. -->
	<div
		class="px-6 {apretado ? 'shrink-0' : 'overflow-y-auto min-h-0'}"
		bind:this={zonaContenido}
		onscroll={actualizarMasAbajo}
		{...{ tabindex: !apretado && hayDesborde ? 0 : undefined }}
	>
		{@render children()}
	</div>
		<div class="px-6 pt-4 pb-6 bg-surface-alt {hayMasAbajo && !apretado ? 'border-t border-border-strong' : ''}" bind:this={pie}>
			{#if acciones}
				<div class="flex flex-col gap-2">
					{@render acciones()}
				</div>
			{:else}
				<Boton variante="secundario" onclick={alCerrar}>{M.modal.volver}</Boton>
			{/if}
		</div>
	</div>
{/if}

<style>
	.dialogo-entrada {
		animation: dialogo-entrar var(--duracion-corta) var(--curva-respuesta) both;
	}
	.fondo-modal-entrada {
		animation: fondo-modal-entrar var(--duracion-corta) var(--curva-respuesta) both;
	}
	.dialogo-salida {
		animation: dialogo-salir 150ms linear both;
	}
	.fondo-modal-salida {
		animation: fondo-modal-salir 150ms linear both;
	}
	@keyframes dialogo-entrar {
		from {
			opacity: 0;
			transform: scale(0.96);
		}
		to {
			opacity: 1;
			transform: scale(1);
		}
	}
	@keyframes dialogo-salir {
		from {
			opacity: 1;
			transform: scale(1);
		}
		to {
			opacity: 0;
			transform: scale(1);
		}
	}
	@keyframes fondo-modal-entrar {
		from { opacity: 0; }
		to { opacity: 1; }
	}
	@keyframes fondo-modal-salir {
		from { opacity: 1; }
		to { opacity: 0; }
	}
</style>