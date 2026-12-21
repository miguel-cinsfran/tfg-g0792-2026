<script lang="ts">
	import { untrack } from 'svelte';
	import type { Figura, Punto } from '$lib/figuras/figuras';
	import { esqueleto } from '$lib/figuras/esqueleto';
	import { acercar, personaje, type NivelDetalle } from '$lib/figuras/personaje';
	import { ESTILO_PERSONAJE } from '$lib/figuras/estilo-personaje';

	type Esqueleto = ReturnType<typeof esqueleto>;
	type ColaCinta = { control: Punto; fin: Punto };

	let {
		z,
		f,
		movimiento,
		nivel,
	}: {
		z: Esqueleto;
		f: Figura;
		movimiento: boolean;
		nivel: NivelDetalle;
	} = $props();

	let colas = $state<ColaCinta[]>([]);
	let ultimaCinta: number | null = null;

	function par(p: Punto): string {
		return `${+p[0].toFixed(1)} ${+p[1].toFixed(1)}`;
	}

	function segmento(p: Punto, q: Punto): string {
		return `M${par(p)}L${par(q)}`;
	}

	let personajeActual = $derived(personaje(z, f));
	let banderas = $derived(ESTILO_PERSONAJE.detalle[nivel]);
	let cintasVisibles = $derived(personajeActual.cintas.slice(0, banderas.cintas));
	let dVincha = $derived(segmento(personajeActual.vincha[0], personajeActual.vincha[1]));
	let cintasDibujo = $derived(cintasVisibles.map((c, i) =>
		`M${par(c.inicio)}Q${par(colas[i]?.control ?? c.control)} ${par(colas[i]?.fin ?? c.fin)}`));
	let lentePerfil = $derived(personajeActual.lente.tipo === 'perfil'
		? personajeActual.lente
		: null);
	let lenteFrente = $derived(personajeActual.lente.tipo === 'frente'
		? personajeActual.lente
		: null);
	let dLente = $derived(lentePerfil
		? `M${par(lentePerfil.contorno[0]!)}L${par(lentePerfil.contorno[1]!)}C${par(lentePerfil.contorno[2]!)} ${par(lentePerfil.contorno[3]!)} ${par(lentePerfil.contorno[4]!)}Z`
		: '');
	let dPatilla = $derived(lentePerfil ? segmento(lentePerfil.patilla[0], lentePerfil.patilla[1]) : '');
	let dReflejo = $derived(lentePerfil ? segmento(lentePerfil.reflejo[0], lentePerfil.reflejo[1]) : '');
	let dPuente = $derived(lenteFrente ? segmento(lenteFrente.puente[0], lenteFrente.puente[1]) : '');

	function moverCintas(ahora: number): void {
		const reposo = cintasVisibles;
		const dt = ultimaCinta === null ? 0 : Math.max(0, ahora - ultimaCinta);
		ultimaCinta = ahora;
		colas = reposo.map((c, i) => {
			const previa = untrack(() => colas[i]);
			if (!previa) return { control: c.control, fin: c.fin };
			const control = acercar(previa.control, c.control, dt, ESTILO_PERSONAJE.atraso.control);
			return {
				control,
				fin: acercar(previa.fin, c.fin, dt, ESTILO_PERSONAJE.atraso.punta),
			};
		});
	}

	function pararCintas(): void {
		ultimaCinta = null;
		colas = [];
	}

	$effect(() => {
		if (!movimiento) {
			pararCintas();
			return;
		}
		moverCintas(performance.now());
	});
</script>

{#each cintasDibujo as d, i (i)}
	<path class="cinta" d={d} />
{/each}
<circle
	class="cab"
	cx={z.cabeza[0].toFixed(1)}
	cy={z.cabeza[1].toFixed(1)}
	r={ESTILO_PERSONAJE.radioCabeza}
/>
{#if lentePerfil && banderas.patilla}
	<path
		class="patilla-filete"
		d={dPatilla}
		style:stroke-width={ESTILO_PERSONAJE.lentePerfil.grosorPatillaFilete}
	/>
	<path
		class="patilla"
		d={dPatilla}
		style:stroke-width={ESTILO_PERSONAJE.lentePerfil.grosorPatilla}
	/>
{/if}
<path class="vincha-filete" d={dVincha} />
<path class="vincha" d={dVincha} />
{#if lentePerfil}
	<path
		class="lente"
		d={dLente}
		style:stroke-width={ESTILO_PERSONAJE.lentePerfil.borde}
	/>
	{#if banderas.reflejo}
		<path
			class="reflejo"
			d={dReflejo}
			style:stroke-width={ESTILO_PERSONAJE.lentePerfil.grosorReflejo}
			style:opacity={ESTILO_PERSONAJE.lentePerfil.opacidadReflejo}
		/>
	{/if}
{:else if lenteFrente}
	<path
		class="puente"
		d={dPuente}
		style:stroke-width={ESTILO_PERSONAJE.lenteFrente.grosorPuente}
	/>
	{#each lenteFrente.centros as centro, i (i)}
		<circle
			class="lente"
			cx={centro[0].toFixed(1)}
			cy={centro[1].toFixed(1)}
			r={ESTILO_PERSONAJE.lenteFrente.radio}
			style:stroke-width={ESTILO_PERSONAJE.lenteFrente.borde}
		/>
	{/each}
	{#if banderas.reflejo}
		{#each lenteFrente.reflejos as reflejo, i (i)}
			<path
				class="reflejo"
				d={segmento(reflejo[0], reflejo[1])}
				style:stroke-width={ESTILO_PERSONAJE.lenteFrente.grosorReflejo}
				style:opacity={ESTILO_PERSONAJE.lenteFrente.opacidadReflejo}
			/>
		{/each}
	{/if}
{/if}

<style>
	path,
	circle {
		stroke-linecap: round;
		stroke-linejoin: round;
		fill: none;
	}
	.cab {
		fill: var(--personaje-color-cuerpo);
	}
	.cinta {
		stroke: var(--personaje-color-adorno);
		stroke-width: var(--personaje-grosor-cinta);
	}
	.vincha {
		stroke: var(--personaje-color-adorno);
		stroke-width: var(--personaje-grosor-vincha);
	}
	.vincha-filete {
		stroke: var(--personaje-color-fondo);
		stroke-width: var(--personaje-grosor-filete);
	}
	.patilla-filete {
		stroke: var(--personaje-color-fondo);
	}
	.patilla {
		stroke: var(--color-lente);
	}
	.puente {
		stroke: var(--color-lente);
	}
	.lente {
		fill: var(--color-lente);
		stroke: var(--personaje-color-fondo);
		paint-order: stroke;
	}
	.reflejo {
		stroke: var(--personaje-color-fondo);
	}
</style>
