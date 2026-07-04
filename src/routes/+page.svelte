<script lang="ts">
	import MethodBadge from '$lib/components/ui/MethodBadge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { goto } from '$app/navigation';

	let heroVisible = $state(false);
	$effect(() => {
		requestAnimationFrame(() => (heroVisible = true));
	});
</script>

<svelte:head>
	<title>VisioTrace — Traditional CV vs Deep Learning, side by side</title>
</svelte:head>

<section class="relative overflow-hidden border-b border-(--color-border)">
	<div
		class="pointer-events-none absolute inset-0 opacity-[0.07]"
		style="background-image: linear-gradient(var(--color-text-muted) 1px, transparent 1px), linear-gradient(90deg, var(--color-text-muted) 1px, transparent 1px); background-size: 32px 32px;"
	></div>

	<div class="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pt-20 pb-24 text-center">
		<div
			class="inline-flex items-center gap-2 rounded-full border border-(--color-border-strong) bg-(--color-surface) px-3 py-1 text-xs font-mono text-(--color-text-secondary) mb-8 transition-all duration-700"
			class:opacity-0={!heroVisible}
			class:translate-y-2={!heroVisible}
			style="transition-timing-function: var(--ease-out-strong);"
		>
			<span class="h-1.5 w-1.5 rounded-full bg-(--color-success) animate-pulse"></span>
			100% client-side inference · no video ever leaves your browser
		</div>

		<h1
			class="text-4xl sm:text-6xl font-bold tracking-tight text-(--color-text-primary) transition-all duration-700 delay-75"
			class:opacity-0={!heroVisible}
			class:translate-y-3={!heroVisible}
			style="transition-timing-function: var(--ease-out-strong);"
		>
			Two ways to see <br class="hidden sm:block" />
			what's moving.
		</h1>

		<p
			class="mt-6 max-w-2xl mx-auto text-base sm:text-lg text-(--color-text-secondary) transition-all duration-700 delay-150"
			class:opacity-0={!heroVisible}
			class:translate-y-3={!heroVisible}
			style="transition-timing-function: var(--ease-out-strong);"
		>
			Upload a short video and watch classical optical flow and a modern neural
			network analyze it side by side — same footage, two completely different
			ways of understanding motion and objects.
		</p>

		<div
			class="mt-10 flex flex-wrap items-center justify-center gap-3 transition-all duration-700 delay-200"
			class:opacity-0={!heroVisible}
			class:translate-y-3={!heroVisible}
			style="transition-timing-function: var(--ease-out-strong);"
		>
			<Button size="lg" onclick={() => goto('/analyze')}>
				Analyze a video
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
			</Button>
			<Button variant="secondary" size="lg" onclick={() => goto('/signup')}>Create an account</Button>
		</div>
	</div>
</section>

<section class="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-20">
	<div class="grid sm:grid-cols-2 gap-6">
		<div class="rounded-(--radius-xl) border border-(--color-traditional-border) bg-(--color-surface) p-6">
			<MethodBadge method="traditional" />
			<h3 class="mt-4 text-lg font-semibold text-(--color-text-primary)">Lucas-Kanade Optical Flow</h3>
			<p class="mt-2 text-sm text-(--color-text-secondary) leading-relaxed">
				A pyramidal implementation of the classic 2000-era algorithm, ported to
				TypeScript from scratch. Detects corner-like feature points and tracks
				their pixel displacement frame to frame — no training, no labels, pure
				math on gradients.
			</p>
			<dl class="mt-4 grid grid-cols-2 gap-3 text-xs font-mono">
				<div>
					<dt class="text-(--color-text-muted)">Output</dt>
					<dd class="text-(--color-text-primary)">Motion vectors</dd>
				</div>
				<div>
					<dt class="text-(--color-text-muted)">Knows object classes</dt>
					<dd class="text-(--color-text-primary)">No</dd>
				</div>
			</dl>
		</div>

		<div class="rounded-(--radius-xl) border border-(--color-deep-border) bg-(--color-surface) p-6">
			<MethodBadge method="deep" />
			<h3 class="mt-4 text-lg font-semibold text-(--color-text-primary)">YOLOv8n Object Detection</h3>
			<p class="mt-2 text-sm text-(--color-text-secondary) leading-relaxed">
				A neural network pretrained on 80 COCO object classes, running via ONNX
				Runtime Web directly in your browser tab. Draws labeled bounding boxes
				with confidence scores for every recognized object, every frame.
			</p>
			<dl class="mt-4 grid grid-cols-2 gap-3 text-xs font-mono">
				<div>
					<dt class="text-(--color-text-muted)">Output</dt>
					<dd class="text-(--color-text-primary)">Labeled boxes</dd>
				</div>
				<div>
					<dt class="text-(--color-text-muted)">Knows object classes</dt>
					<dd class="text-(--color-text-primary)">Yes — 80 classes</dd>
				</div>
			</dl>
		</div>
	</div>

	<div class="mt-8 rounded-(--radius-lg) border border-(--color-border) bg-(--color-surface) px-5 py-4 text-sm text-(--color-text-secondary)">
		<span class="font-mono text-(--color-text-primary)">Why this matters:</span>
		optical flow is fast, lightweight, and needs zero training data — but it has
		no idea <em>what</em> it's tracking. Deep learning knows exactly what it sees,
		at the cost of model size and compute. Running both on the same clip makes
		that trade-off visible instead of theoretical.
	</div>
</section>
