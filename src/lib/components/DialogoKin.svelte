<script lang="ts">
	import { tick } from 'svelte';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { M } from '$lib/mensajes/ui';
	import Boton from './Boton.svelte';
	import KinVivo from './KinVivo.svelte';
	import Tarima from './Tarima.svelte';

	type Pagina = { texto: string; gesto?: string };

	let {
		paginas,
		postura,
		textoFinal,
		alTerminar,
	}: {
		paginas: Pagina[];
		postura: 'pie' | 'sentado';
		textoFinal: string;
		alTerminar: () => void;
	} = $props();

	let indice = $state(0);
	let celda = $state<HTMLElement>();
	let pagina = $derived(paginas[indice]!);
	let ultima = $derived(indice === paginas.length - 1);

	function enfocarTexto(): void {
		const texto = celda?.querySelectorAll<HTMLElement>('.texto')[indice];
		if (texto) enfocarPrincipal(texto);
	}

	async function anterior(): Promise<void> {
		indice -= 1;
		await tick();
		enfocarTexto();
	}

	async function siguiente(): Promise<void> {
		indice += 1;
		await tick();
		enfocarTexto();
	}
</script>

<div class="dialogo-kin">
	<Tarima>
		<div class="escena">
			<div class="kin">
				{#key indice}
					<KinVivo {postura} gestoInicial={pagina.gesto} />
				{/key}
			</div>
			<div class="globo">
				<div class="celda" bind:this={celda}>
					{#each paginas as paginaActual, i (i)}
						<p
							class="texto m-0 text-xl leading-normal text-text-primary break-words"
							class:activa={i === indice}
							aria-hidden={i !== indice}
							tabindex="-1"
							data-globo={i === indice ? '' : undefined}
						>{paginaActual.texto}</p>
					{/each}
				</div>
				<span class="cola" aria-hidden="true"></span>
			</div>
		</div>
	</Tarima>

	<p class="indicador m-0" data-indicador aria-hidden="true">
		{M.kin.dialogo.pagina(indice + 1, paginas.length)}
	</p>

	<div class="botones">
		{#if indice > 0}
			<div class="izquierda">
				<Boton variante="secundario" onclick={anterior}>{M.kin.dialogo.anterior}</Boton>
			</div>
		{/if}
		<div class="derecha">
			{#if ultima}
				<Boton variante="primario" onclick={alTerminar}>{textoFinal}</Boton>
			{:else}
				<Boton variante="primario" onclick={siguiente}>{M.kin.dialogo.siguiente}</Boton>
			{/if}
		</div>
	</div>
</div>

<style>
	.escena {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
	}
	.kin {
		display: flex;
		justify-content: center;
	}
	.kin :global(svg) {
		height: 30vh;
		width: auto;
		max-width: 100%;
	}
	.globo {
		position: relative;
		width: 100%;
		padding: 0.75rem 1rem;
		border-radius: 0.5rem;
		background: var(--color-surface);
	}
	.celda {
		display: grid;
	}
	.texto {
		grid-area: 1 / 1;
		visibility: hidden;
	}
	.texto.activa {
		visibility: visible;
	}
	.texto:focus {
		outline: none;
	}
	.cola {
		position: absolute;
		left: calc(50% - 7px);
		top: -7px;
		width: 14px;
		height: 14px;
		background: var(--color-surface);
		transform: rotate(45deg);
	}
	.indicador {
		margin-top: 0.5rem;
		text-align: center;
		color: var(--color-text-secondary);
	}
	.botones {
		display: flex;
		gap: 0.75rem;
		align-items: stretch;
		margin-top: 0.5rem;
	}
	.izquierda,
	.derecha {
		display: flex;
		flex: 1 1 0;
	}
	:global(:root[data-tema="contraste"]) .globo,
	:global(:root[data-tema="contraste"]) .cola {
		border: 2px solid var(--color-borde-bloque);
	}
</style>
