<script lang="ts">
	import { goto } from '$app/navigation';
	import Button from '$lib/components/ui/Button.svelte';
	import MethodBadge from '$lib/components/ui/MethodBadge.svelte';
	import StatsPanel from '$lib/components/comparison/StatsPanel.svelte';
	import type { PageData } from './$types';
	import type { OpticalFlowFrameResult, YoloFrameResult } from '$lib/vision/shared/types';

	let { data }: { data: PageData } = $props();
	const run = data.run;

	const opticalFlowResults = run.opticalFlowResults as OpticalFlowFrameResult[];
	const yoloResults = run.yoloResults as YoloFrameResult[];

	let frameIndex = $state(0);
	const maxFrame = Math.max(opticalFlowResults.length, yoloResults.length) - 1;

	let canvasOf: HTMLCanvasElement;
	let canvasYolo: HTMLCanvasElement;

	function drawOpticalFlow() {
		if (!canvasOf) return;
		const ctx = canvasOf.getContext('2d');
		if (!ctx) return;
		ctx.clearRect(0, 0, canvasOf.width, canvasOf.height);
		const frame = opticalFlowResults[frameIndex];
		if (!frame) return;

		const sampleAspect = run.videoWidth / run.videoHeight;
		const sampleMaxDim = 640;
		const sampleW = sampleAspect >= 1 ? sampleMaxDim : sampleMaxDim * sampleAspect;
		const sampleH = sampleAspect >= 1 ? sampleMaxDim / sampleAspect : sampleMaxDim;
		const scaleX = canvasOf.width / sampleW;
		const scaleY = canvasOf.height / sampleH;

		for (const p of frame.points) {
			const x = p.x * scaleX;
			const y = p.y * scaleY;
			const mag = Math.hypot(p.dx, p.dy);
			if (mag > 0.15) {
				ctx.strokeStyle = '#f59e0b';
				ctx.lineWidth = 2;
				ctx.beginPath();
				ctx.moveTo(x, y);
				ctx.lineTo(x + p.dx * scaleX * 3, y + p.dy * scaleY * 3);
				ctx.stroke();
			}
			ctx.fillStyle = '#f59e0b';
			ctx.beginPath();
			ctx.arc(x, y, 2.5, 0, Math.PI * 2);
			ctx.fill();
		}
	}

	function drawYolo() {
		if (!canvasYolo) return;
		const ctx = canvasYolo.getContext('2d');
		if (!ctx) return;
		ctx.clearRect(0, 0, canvasYolo.width, canvasYolo.height);
		const frame = yoloResults[frameIndex];
		if (!frame) return;

		for (const box of frame.boxes) {
			const x = box.x * canvasYolo.width;
			const y = box.y * canvasYolo.height;
			const w = box.width * canvasYolo.width;
			const h = box.height * canvasYolo.height;
			ctx.strokeStyle = '#22d3ee';
			ctx.lineWidth = 2;
			ctx.strokeRect(x, y, w, h);
			const label = `${box.className} ${Math.round(box.confidence * 100)}%`;
			ctx.font = '600 11px "JetBrains Mono", monospace';
			const tw = ctx.measureText(label).width;
			ctx.fillStyle = '#22d3ee';
			ctx.fillRect(x, Math.max(0, y - 18), tw + 10, 18);
			ctx.fillStyle = '#0a0e17';
			ctx.fillText(label, x + 5, Math.max(12, y - 5));
		}
	}

	$effect(() => {
		frameIndex;
		drawOpticalFlow();
		drawYolo();
	});

	$effect(() => {
		if (canvasOf) {
			canvasOf.width = canvasOf.clientWidth;
			canvasOf.height = canvasOf.clientHeight;
		}
		if (canvasYolo) {
			canvasYolo.width = canvasYolo.clientWidth;
			canvasYolo.height = canvasYolo.clientHeight;
		}
		drawOpticalFlow();
		drawYolo();
	});

	const stats = {
		opticalFlowAvgMs: run.opticalFlowAvgMs,
		opticalFlowTrackedPoints: run.opticalFlowTrackedPoints,
		yoloAvgMs: run.yoloAvgMs,
		yoloAvgConfidence: run.yoloAvgConfidence,
		yoloObjectsDetected: run.yoloObjectsDetected
	};
</script>

<svelte:head><title>{run.title} — VisioTrace</title></svelte:head>

<div class="mx-auto max-w-5xl w-full px-4 sm:px-6 lg:px-8 py-12 flex-1">
	<div class="flex items-center justify-between mb-2 flex-wrap gap-3">
		<div>
			<button onclick={() => goto('/history')} class="text-xs text-(--color-text-muted) hover:text-(--color-text-secondary) font-mono mb-1 inline-flex items-center gap-1">
				<svg width="12" height="12" viewBox="0 0 24 24" fill="none"><path d="M15 18l-6-6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
				Back to history
			</button>
			<h1 class="text-xl font-semibold text-(--color-text-primary)">{run.title}</h1>
		</div>
		<Button onclick={() => goto('/analyze')}>New analysis</Button>
	</div>

	<p class="text-xs text-(--color-text-muted) font-mono mb-6">
		{run.frameCount} frames · {run.videoWidth}×{run.videoHeight} · saved {new Date(run.createdAt).toLocaleDateString()}
	</p>

	<div class="rounded-(--radius-lg) border border-(--color-border) bg-(--color-surface) px-4 py-3 mb-6 text-xs text-(--color-text-secondary)">
		Saved analyses store frame-by-frame results only — the original video isn't
		uploaded or kept, so this view replays the captured detection data rather
		than the source footage.
	</div>

	<div class="grid md:grid-cols-2 gap-4 mb-4">
		<div class="flex flex-col gap-2">
			<MethodBadge method="traditional" size="sm" />
			<div class="relative w-full aspect-video rounded-(--radius-lg) overflow-hidden bg-black border border-(--color-border)">
				<canvas bind:this={canvasOf} class="absolute inset-0 h-full w-full"></canvas>
			</div>
		</div>
		<div class="flex flex-col gap-2">
			<MethodBadge method="deep" size="sm" />
			<div class="relative w-full aspect-video rounded-(--radius-lg) overflow-hidden bg-black border border-(--color-border)">
				<canvas bind:this={canvasYolo} class="absolute inset-0 h-full w-full"></canvas>
			</div>
		</div>
	</div>

	<div class="flex items-center gap-3 rounded-(--radius-lg) border border-(--color-border) bg-(--color-surface) px-4 py-3 mb-6">
		<span class="text-xs font-mono text-(--color-text-secondary) tabular-nums w-16">Frame {frameIndex + 1}</span>
		<input type="range" min="0" max={maxFrame} bind:value={frameIndex} class="flex-1 h-1.5 rounded-full appearance-none bg-(--color-surface-overlay) accent-(--color-primary) cursor-pointer" />
		<span class="text-xs font-mono text-(--color-text-muted) tabular-nums w-16 text-right">/ {maxFrame + 1}</span>
	</div>

	<StatsPanel {stats} />
</div>
