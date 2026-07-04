<script lang="ts">
	import VideoDropzone from '$lib/components/upload/VideoDropzone.svelte';
	import ProcessingProgress from '$lib/components/upload/ProcessingProgress.svelte';
	import ComparisonView from '$lib/components/comparison/ComparisonView.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import { analysisPipeline } from '$lib/stores/analysis-pipeline.svelte';
	import { onDestroy } from 'svelte';

	let videoUrl = $state('');
	let hiddenVideoEl: HTMLVideoElement;
	let pendingFile: File | null = null;

	let saveState = $state<'idle' | 'saving' | 'saved' | 'error'>('idle');
	let saveError = $state('');

	async function handleFileSelected(file: File) {
		pendingFile = file;
		videoUrl = URL.createObjectURL(file);
		saveState = 'idle';

		await new Promise<void>((resolve) => {
			const onLoaded = () => {
				hiddenVideoEl.removeEventListener('loadedmetadata', onLoaded);
				resolve();
			};
			hiddenVideoEl.addEventListener('loadedmetadata', onLoaded);
			hiddenVideoEl.src = videoUrl;
		});

		await analysisPipeline.runFullAnalysis(hiddenVideoEl, file.name);
	}

	function handleStartOver() {
		if (videoUrl) URL.revokeObjectURL(videoUrl);
		videoUrl = '';
		pendingFile = null;
		analysisPipeline.reset();
		saveState = 'idle';
	}

	async function generateThumbnail(): Promise<string | null> {
		if (!hiddenVideoEl) return null;
		try {
			const canvas = document.createElement('canvas');
			canvas.width = 160;
			canvas.height = Math.round((160 * hiddenVideoEl.videoHeight) / hiddenVideoEl.videoWidth);
			const ctx = canvas.getContext('2d');
			if (!ctx) return null;
			ctx.drawImage(hiddenVideoEl, 0, 0, canvas.width, canvas.height);
			return canvas.toDataURL('image/jpeg', 0.6);
		} catch {
			return null;
		}
	}

	async function handleSave() {
		if (!analysisPipeline.stats || !pendingFile) return;

		saveState = 'saving';
		saveError = '';
		try {
			const thumbnail = await generateThumbnail();
			const res = await fetch('/api/sessions', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					title: pendingFile.name.replace(/\.[^.]+$/, ''),
					videoName: pendingFile.name,
					videoDurationSec: analysisPipeline.videoDuration,
					videoWidth: analysisPipeline.videoWidth,
					videoHeight: analysisPipeline.videoHeight,
					frameCount: analysisPipeline.frames.length,
					thumbnailDataUrl: thumbnail,
					opticalFlowResults: analysisPipeline.opticalFlowResults,
					yoloResults: analysisPipeline.yoloResults,
					stats: analysisPipeline.stats
				})
			});
			if (!res.ok) {
				const body = await res.json().catch(() => ({}));
				throw new Error(body.error ?? 'Failed to save');
			}
			saveState = 'saved';
		} catch (err) {
			saveError = err instanceof Error ? err.message : 'Failed to save analysis';
			saveState = 'error';
		}
	}

	onDestroy(() => {
		if (videoUrl) URL.revokeObjectURL(videoUrl);
		analysisPipeline.dispose();
	});

	const stageLabels: Record<string, string> = {
		sampling: 'Extracting frames…',
		'loading-model': 'Loading model…',
		'optical-flow': 'Running optical flow…',
		yolo: 'Running YOLO detection…'
	};
</script>

<svelte:head><title>Analyze — VisioTrace</title></svelte:head>

<video bind:this={hiddenVideoEl} class="hidden" muted playsinline crossorigin="anonymous"></video>

<div class="mx-auto max-w-5xl w-full px-4 sm:px-6 lg:px-8 py-12 flex-1">
	{#if !videoUrl}
		<div class="text-center mb-8">
			<h1 class="text-2xl sm:text-3xl font-semibold text-(--color-text-primary)">Upload a video to analyze</h1>
			<p class="mt-2 text-sm text-(--color-text-secondary)">Both pipelines run locally in this browser tab — nothing is uploaded until you choose to save.</p>
		</div>
		<VideoDropzone onFileSelected={handleFileSelected} />
	{:else if analysisPipeline.isProcessing}
		<div class="text-center mb-8">
			<h1 class="text-2xl font-semibold text-(--color-text-primary)">{stageLabels[analysisPipeline.stage] ?? 'Processing…'}</h1>
			<p class="mt-2 text-sm text-(--color-text-secondary)">This runs entirely on your device — larger or longer clips take more time.</p>
		</div>
		<ProcessingProgress stage={analysisPipeline.stage} current={analysisPipeline.progressCurrent} total={analysisPipeline.progressTotal} />
	{:else if analysisPipeline.stage === 'error'}
		<div class="max-w-md mx-auto text-center">
			<div class="rounded-(--radius-xl) border border-(--color-danger)/30 bg-(--color-danger-muted) p-6">
				<h2 class="text-lg font-semibold text-(--color-danger)">Analysis failed</h2>
				<p class="mt-2 text-sm text-(--color-text-secondary)">{analysisPipeline.errorMessage}</p>
			</div>
			<Button class="mt-4" onclick={handleStartOver}>Try another video</Button>
		</div>
	{:else if analysisPipeline.stage === 'done'}
		<div class="flex items-center justify-between mb-6 flex-wrap gap-3">
			<div>
				<h1 class="text-xl font-semibold text-(--color-text-primary)">{analysisPipeline.videoName}</h1>
				<p class="text-xs text-(--color-text-muted) font-mono mt-0.5">
					{analysisPipeline.frames.length} frames analyzed · {analysisPipeline.videoWidth}×{analysisPipeline.videoHeight}
				</p>
			</div>
			<div class="flex items-center gap-2">
				<Button variant="secondary" onclick={handleStartOver}>Analyze another</Button>
				{#if saveState === 'saved'}
					<Button variant="secondary" disabled class="text-(--color-success)">Saved ✓</Button>
				{:else}
					<Button onclick={handleSave} loading={saveState === 'saving'} disabled={saveState === 'saving'}>
						Save to history
					</Button>
				{/if}
			</div>
		</div>

		{#if saveState === 'error'}
			<p class="mb-4 text-sm text-(--color-danger) bg-(--color-danger-muted) rounded-(--radius-md) px-3 py-2">{saveError}</p>
		{/if}

		<ComparisonView
			{videoUrl}
			opticalFlowResults={analysisPipeline.opticalFlowResults}
			yoloResults={analysisPipeline.yoloResults}
			stats={analysisPipeline.stats}
		/>
	{/if}
</div>
