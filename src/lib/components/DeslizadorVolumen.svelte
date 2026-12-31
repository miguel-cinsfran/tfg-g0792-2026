<script lang="ts">
	let {
		rotulo,
		valor,
		textoValor,
		alMover,
		alSoltar
	}: {
		rotulo: string;
		valor: number;
		textoValor: (valor: number) => string;
		alMover: (valor: number) => void;
		alSoltar: (valor: number) => void;
	} = $props();
</script>

<!-- El rótulo y el valor van por encima del deslizador y se ocultan
     al lector: el control ya dice ambos y su valor en cada paso. -->
<div class="flex flex-col gap-2">
	<div class="flex items-center justify-between gap-3">
		<span class="tabular-nums min-w-0" aria-hidden="true">{rotulo}</span>
		<span class="tabular-nums shrink-0 whitespace-nowrap" aria-hidden="true">{textoValor(valor)}</span>
	</div>
	<input
		type="range"
		min="0"
		max="100"
		step="5"
		value={valor}
		aria-label={rotulo}
		aria-valuetext={textoValor(valor)}
		oninput={(e) => alMover(Number(e.currentTarget.value))}
		onchange={(e) => alSoltar(Number(e.currentTarget.value))}
	/>
</div>
