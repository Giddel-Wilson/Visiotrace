<script lang="ts">
	interface Props {
		onFileSelected: (file: File) => void;
	}

	let { onFileSelected }: Props = $props();

	let isDragging = $state(false);
	let fileInput: HTMLInputElement | undefined = $state();
	let error = $state('');

	const ACCEPTED_TYPES = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo'];
	const MAX_SIZE_MB = 60;

	function validateAndEmit(file: File | undefined) {
		error = '';
		if (!file) return;
		if (!ACCEPTED_TYPES.includes(file.type) && !file.name.match(/\.(mp4|webm|mov|avi)$/i)) {
			error = 'Please upload an MP4, WebM, MOV, or AVI file.';
			return;
		}
		if (file.size > MAX_SIZE_MB * 1024 * 1024) {
			error = `File is too large. Keep clips under ${MAX_SIZE_MB}MB for smooth in-browser processing.`;
			return;
		}
		onFileSelected(file);
	}

	function handleDrop(e: DragEvent) {
		e.preventDefault();
		isDragging = false;
		validateAndEmit(e.dataTransfer?.files?.[0]);
	}

	function handleInputChange(e: Event) {
		const target = e.target as HTMLInputElement;
		validateAndEmit(target.files?.[0]);
	}

	// --- Webcam recording ---
	let recording = $state(false);
	let webcamStream: MediaStream | null = null;
	let mediaRecorder: MediaRecorder | null = null;
	let recordedChunks: Blob[] = [];
	let webcamVideoEl: HTMLVideoElement | null = $state(null);
	let recordSeconds = $state(0);
	let recordInterval: ReturnType<typeof setInterval> | null = null;
	const MAX_RECORD_SECONDS = 10;
	let showWebcam = $state(false);

	async function startWebcam() {
		error = '';
		try {
			webcamStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
			if (webcamVideoEl) {
				webcamVideoEl.srcObject = webcamStream;
				await webcamVideoEl.play();
			}
		} catch {
			error = 'Could not access your webcam. Check browser permissions.';
		}
	}

	function startRecording() {
		if (!webcamStream) return;
		recordedChunks = [];
		mediaRecorder = new MediaRecorder(webcamStream, { mimeType: 'video/webm' });
		mediaRecorder.ondataavailable = (e) => {
			if (e.data.size > 0) recordedChunks.push(e.data);
		};
		mediaRecorder.onstop = () => {
			const blob = new Blob(recordedChunks, { type: 'video/webm' });
			const file = new File([blob], `webcam-recording-${Date.now()}.webm`, { type: 'video/webm' });
			stopWebcam();
			validateAndEmit(file);
		};
		mediaRecorder.start();
		recording = true;
		recordSeconds = 0;
		recordInterval = setInterval(() => {
			recordSeconds++;
			if (recordSeconds >= MAX_RECORD_SECONDS) stopRecording();
		}, 1000);
	}

	function stopRecording() {
		mediaRecorder?.stop();
		recording = false;
		if (recordInterval) clearInterval(recordInterval);
	}

	function stopWebcam() {
		webcamStream?.getTracks().forEach((t) => t.stop());
		webcamStream = null;
		showWebcam = false;
	}

	async function toggleWebcam() {
		showWebcam = !showWebcam;
		if (showWebcam) {
			await startWebcam();
		} else {
			stopWebcam();
		}
	}
</script>

<div class="w-full">
	{#if !showWebcam}
		<div
			role="button"
			tabindex="0"
			ondragover={(e) => {
				e.preventDefault();
				isDragging = true;
			}}
			ondragleave={() => (isDragging = false)}
			ondrop={handleDrop}
			onclick={() => fileInput?.click()}
			onkeydown={(e) => e.key === 'Enter' && fileInput?.click()}
			class={[
				'relative flex flex-col items-center justify-center gap-3 rounded-(--radius-xl) border-2 border-dashed px-6 py-16 text-center cursor-pointer transition-all duration-200',
				isDragging
					? 'border-(--color-primary) bg-(--color-primary-muted) scale-[1.01]'
					: 'border-(--color-border-strong) bg-(--color-surface) hover:border-(--color-text-muted)'
			].join(' ')}
			style="transition-timing-function: var(--ease-out-strong);"
		>
			<div class="rounded-full bg-(--color-surface-raised) p-4">
				<svg width="28" height="28" viewBox="0 0 24 24" fill="none">
					<path d="M12 16V4M12 4l-4 4M12 4l4 4" stroke="var(--color-primary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
					<path d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" stroke="var(--color-text-secondary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
				</svg>
			</div>
			<div>
				<p class="text-sm font-medium text-(--color-text-primary)">Drop a video here, or click to browse</p>
				<p class="mt-1 text-xs text-(--color-text-muted) font-mono">MP4 · WebM · MOV — under {MAX_SIZE_MB}MB, ideally a few seconds</p>
			</div>
			<input bind:this={fileInput} type="file" accept="video/*" class="hidden" onchange={handleInputChange} />
		</div>

		<div class="mt-3 flex items-center gap-3">
			<div class="h-px flex-1 bg-(--color-border)"></div>
			<span class="text-xs text-(--color-text-muted) font-mono">or</span>
			<div class="h-px flex-1 bg-(--color-border)"></div>
		</div>

		<button
			onclick={toggleWebcam}
			class="mt-3 w-full flex items-center justify-center gap-2 rounded-(--radius-md) border border-(--color-border-strong) bg-(--color-surface) px-4 py-2.5 text-sm font-medium text-(--color-text-secondary) hover:text-(--color-text-primary) hover:border-(--color-text-muted) transition-colors duration-150"
		>
			<svg width="16" height="16" viewBox="0 0 24 24" fill="none">
				<rect x="2" y="6" width="14" height="12" rx="2" stroke="currentColor" stroke-width="1.8" />
				<path d="M16 10l6-3v10l-6-3" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
			</svg>
			Record from webcam instead
		</button>
	{:else}
		<div class="rounded-(--radius-xl) border border-(--color-border-strong) bg-(--color-surface) p-4">
			<div class="relative aspect-video rounded-(--radius-lg) overflow-hidden bg-black">
				<video bind:this={webcamVideoEl} muted playsinline class="h-full w-full object-cover"></video>
				{#if recording}
					<div class="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-black/60 backdrop-blur px-2.5 py-1">
						<span class="h-2 w-2 rounded-full bg-(--color-danger) animate-pulse"></span>
						<span class="text-xs font-mono text-white tabular-nums">{recordSeconds}s / {MAX_RECORD_SECONDS}s</span>
					</div>
				{/if}
			</div>
			<div class="mt-3 flex items-center justify-between gap-2">
				<button
					onclick={toggleWebcam}
					class="text-xs text-(--color-text-muted) hover:text-(--color-text-secondary) font-mono transition-colors"
				>
					Cancel
				</button>
				{#if recording}
					<button
						onclick={stopRecording}
						class="inline-flex items-center gap-2 rounded-(--radius-md) bg-(--color-danger) px-4 py-2 text-sm font-medium text-white hover:bg-(--color-danger)/90 transition-colors"
					>
						Stop recording
					</button>
				{:else}
					<button
						onclick={startRecording}
						class="inline-flex items-center gap-2 rounded-(--radius-md) bg-(--color-primary) px-4 py-2 text-sm font-medium text-white hover:bg-(--color-primary-hover) transition-colors"
					>
						Start recording ({MAX_RECORD_SECONDS}s max)
					</button>
				{/if}
			</div>
		</div>
	{/if}

	{#if error}
		<p class="mt-3 text-sm text-(--color-danger) bg-(--color-danger-muted) rounded-(--radius-md) px-3 py-2">{error}</p>
	{/if}
</div>
