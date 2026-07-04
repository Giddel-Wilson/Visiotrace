<script lang="ts">
	import type { OpticalFlowFrameResult, YoloFrameResult } from '$lib/vision/shared/types';
	import MethodBadge from '$lib/components/ui/MethodBadge.svelte';

	interface Props {
		method: 'traditional' | 'deep';
		videoUrl: string;
		opticalFlowResults?: OpticalFlowFrameResult[];
		yoloResults?: YoloFrameResult[];
		currentTimeMs: number;
		videoEl?: HTMLVideoElement;
		onTimeUpdate?: (t: number) => void;
		onDuration?: (d: number) => void;
	}

	let {
		method,
		videoUrl,
		opticalFlowResults = [],
		yoloResults = [],
		currentTimeMs,
		videoEl = $bindable(),
		onTimeUpdate,
		onDuration
	}: Props = $props();

	let canvasEl: HTMLCanvasElement;
	let containerEl: HTMLDivElement;

	const accentColor = $derived(method === 'traditional' ? '#f59e0b' : '#22d3ee');

	function findClosestFrame<T extends { timestampMs: number }>(results: T[], timeMs: number): T | null {
		if (results.length === 0) return null;
		let closest = results[0];
		let bestDiff = Math.abs(closest.timestampMs - timeMs);
		for (const r of results) {
			const diff = Math.abs(r.timestampMs - timeMs);
			if (diff < bestDiff) {
				bestDiff = diff;
				closest = r;
			}
		}
		return closest;
	}

	function draw() {
		if (!canvasEl || !videoEl) return;
		const ctx = canvasEl.getContext('2d');
		if (!ctx) return;

		const rect = containerEl.getBoundingClientRect();
		if (canvasEl.width !== rect.width || canvasEl.height !== rect.height) {
			canvasEl.width = rect.width;
			canvasEl.height = rect.height;
		}
		ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);

		if (method === 'traditional') {
			const frame = findClosestFrame(opticalFlowResults, currentTimeMs);
			if (!frame) return;
			const sampleAspect = videoEl.videoWidth / videoEl.videoHeight;
			const sampleMaxDim = 640;
			const sampleW = sampleAspect >= 1 ? sampleMaxDim : sampleMaxDim * sampleAspect;
			const sampleH = sampleAspect >= 1 ? sampleMaxDim / sampleAspect : sampleMaxDim;
			const scaleX = canvasEl.width / sampleW;
			const scaleY = canvasEl.height / sampleH;

			ctx.lineWidth = 2;
			for (const p of frame.points) {
				const x = p.x * scaleX;
				const y = p.y * scaleY;
				const mag = Math.hypot(p.dx, p.dy);

				if (mag > 0.15) {
					ctx.strokeStyle = accentColor;
					ctx.globalAlpha = 0.85;
					ctx.beginPath();
					ctx.moveTo(x, y);
					ctx.lineTo(x + p.dx * scaleX * 3, y + p.dy * scaleY * 3);
					ctx.stroke();
				}

				ctx.globalAlpha = 1;
				ctx.fillStyle = accentColor;
				ctx.beginPath();
				ctx.arc(x, y, 2.5, 0, Math.PI * 2);
				ctx.fill();
			}
			ctx.globalAlpha = 1;
		} else {
			const frame = findClosestFrame(yoloResults, currentTimeMs);
			if (!frame) return;

			for (const box of frame.boxes) {
				const x = box.x * canvasEl.width;
				const y = box.y * canvasEl.height;
				const w = box.width * canvasEl.width;
				const h = box.height * canvasEl.height;

				ctx.strokeStyle = accentColor;
				ctx.lineWidth = 2;
				ctx.strokeRect(x, y, w, h);

				const label = `${box.className} ${Math.round(box.confidence * 100)}%`;
				ctx.font = '600 11px "JetBrains Mono", monospace';
				const textWidth = ctx.measureText(label).width;

				ctx.fillStyle = accentColor;
				ctx.fillRect(x, Math.max(0, y - 18), textWidth + 10, 18);
				ctx.fillStyle = '#0a0e17';
				ctx.fillText(label, x + 5, Math.max(12, y - 5));
			}
		}
	}

	$effect(() => {
		currentTimeMs;
		opticalFlowResults;
		yoloResults;
		draw();
	});

	function handleLoadedMetadata() {
		if (videoEl) onDuration?.(videoEl.duration * 1000);
	}

	function handleTimeUpdate() {
		if (videoEl) onTimeUpdate?.(videoEl.currentTime * 1000);
	}

	$effect(() => {
		if (!containerEl) return;
		const observer = new ResizeObserver(() => draw());
		observer.observe(containerEl);
		return () => observer.disconnect();
	});
</script>

<div class="flex flex-col gap-2">
	<div class="flex items-center justify-between">
		<MethodBadge {method} size="sm" />
	</div>
	<div bind:this={containerEl} class="relative w-full aspect-video rounded-(--radius-lg) overflow-hidden bg-black border border-(--color-border)">
		<!-- svelte-ignore a11y_media_has_caption -->
		<video
			bind:this={videoEl}
			src={videoUrl}
			class="absolute inset-0 h-full w-full object-contain"
			onloadedmetadata={handleLoadedMetadata}
			ontimeupdate={handleTimeUpdate}
			playsinline
			muted
		></video>
		<canvas bind:this={canvasEl} class="absolute inset-0 h-full w-full pointer-events-none"></canvas>
	</div>
</div>
