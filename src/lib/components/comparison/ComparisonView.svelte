<script lang="ts">
	import OverlayVideoPlayer from '$lib/components/player/OverlayVideoPlayer.svelte';
	import PlaybackControls from '$lib/components/player/PlaybackControls.svelte';
	import StatsPanel from '$lib/components/comparison/StatsPanel.svelte';
	import type { OpticalFlowFrameResult, YoloFrameResult } from '$lib/vision/shared/types';
	import type { AnalysisStats } from '$lib/stores/analysis-pipeline.svelte';

	interface Props {
		videoUrl: string;
		opticalFlowResults: OpticalFlowFrameResult[];
		yoloResults: YoloFrameResult[];
		stats: AnalysisStats | null;
	}

	let { videoUrl, opticalFlowResults, yoloResults, stats }: Props = $props();

	let leftVideoEl = $state<HTMLVideoElement | undefined>();
	let rightVideoEl = $state<HTMLVideoElement | undefined>();
	let currentTimeMs = $state(0);
	let durationMs = $state(0);
	let isPlaying = $state(false);
	let syncing = false;

	function handlePlayPause() {
		if (!leftVideoEl || !rightVideoEl) return;
		if (isPlaying) {
			leftVideoEl.pause();
			rightVideoEl.pause();
		} else {
			leftVideoEl.play();
			rightVideoEl.play();
		}
		isPlaying = !isPlaying;
	}

	function handleSeek(timeMs: number) {
		if (!leftVideoEl || !rightVideoEl) return;
		const t = timeMs / 1000;
		leftVideoEl.currentTime = t;
		rightVideoEl.currentTime = t;
		currentTimeMs = timeMs;
	}

	function handleLeftTimeUpdate(t: number) {
		currentTimeMs = t;
		if (rightVideoEl && Math.abs(rightVideoEl.currentTime * 1000 - t) > 80 && !syncing) {
			syncing = true;
			rightVideoEl.currentTime = t / 1000;
			syncing = false;
		}
	}

	function handleVideoEnded() {
		isPlaying = false;
	}

	$effect(() => {
		if (!leftVideoEl) return;
		leftVideoEl.addEventListener('ended', handleVideoEnded);
		return () => leftVideoEl?.removeEventListener('ended', handleVideoEnded);
	});
</script>

<div class="space-y-6">
	<div class="grid md:grid-cols-2 gap-4">
		<OverlayVideoPlayer
			method="traditional"
			{videoUrl}
			{opticalFlowResults}
			{currentTimeMs}
			bind:videoEl={leftVideoEl}
			onTimeUpdate={handleLeftTimeUpdate}
			onDuration={(d) => (durationMs = d)}
		/>
		<OverlayVideoPlayer method="deep" {videoUrl} {yoloResults} {currentTimeMs} bind:videoEl={rightVideoEl} />
	</div>

	<PlaybackControls {isPlaying} {currentTimeMs} {durationMs} onPlayPause={handlePlayPause} onSeek={handleSeek} />

	{#if stats}
		<StatsPanel {stats} />
	{/if}
</div>
