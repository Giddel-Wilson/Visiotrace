export interface TrackedPoint {
	id: number;
	x: number;
	y: number;
	dx: number;
	dy: number;
}

export interface OpticalFlowFrameResult {
	frame: number;
	timestampMs: number;
	points: TrackedPoint[];
	processingMs: number;
}

export interface BoundingBox {
	classId: number;
	className: string;
	confidence: number;
	x: number; // normalized 0-1, top-left
	y: number;
	width: number; // normalized 0-1
	height: number;
}

export interface YoloFrameResult {
	frame: number;
	timestampMs: number;
	boxes: BoundingBox[];
	processingMs: number;
}

export interface AnalysisProgress {
	stage: 'extracting' | 'optical-flow' | 'yolo' | 'done';
	currentFrame: number;
	totalFrames: number;
}

/** A single sampled video frame ready for processing. */
export interface SampledFrame {
	index: number;
	timestampMs: number;
	imageData: ImageData;
	/** Grayscale Float32Array, same width/height as imageData — for optical flow */
	gray: Float32Array;
}

/**
 * Draws frames from a <video> element to an offscreen canvas at a fixed
 * sample rate (default 5fps) and returns grayscale + RGBA data for each.
 * Capped at maxFrames so a 10s clip never produces an unbounded workload.
 */
export async function sampleVideoFrames(
	video: HTMLVideoElement,
	options: { fps?: number; maxFrames?: number; maxDimension?: number } = {}
): Promise<SampledFrame[]> {
	const { fps = 5, maxFrames = 40, maxDimension = 640 } = options;

	const scale = Math.min(1, maxDimension / Math.max(video.videoWidth, video.videoHeight));
	const width = Math.round(video.videoWidth * scale);
	const height = Math.round(video.videoHeight * scale);

	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext('2d', { willReadFrequently: true });
	if (!ctx) throw new Error('Could not acquire 2D canvas context');

	const duration = video.duration;
	const frameInterval = 1 / fps;
	const frameTimes: number[] = [];
	for (let t = 0; t < duration && frameTimes.length < maxFrames; t += frameInterval) {
		frameTimes.push(t);
	}

	const frames: SampledFrame[] = [];

	for (let i = 0; i < frameTimes.length; i++) {
		await seekTo(video, frameTimes[i]);
		ctx.drawImage(video, 0, 0, width, height);
		const imageData = ctx.getImageData(0, 0, width, height);
		const gray = toGrayscale(imageData);
		frames.push({ index: i, timestampMs: frameTimes[i] * 1000, imageData, gray });
	}

	return frames;
}

function seekTo(video: HTMLVideoElement, time: number): Promise<void> {
	return new Promise((resolve) => {
		const onSeeked = () => {
			video.removeEventListener('seeked', onSeeked);
			resolve();
		};
		video.addEventListener('seeked', onSeeked);
		video.currentTime = time;
	});
}

export function toGrayscale(imageData: ImageData): Float32Array {
	const { data, width, height } = imageData;
	const gray = new Float32Array(width * height);
	for (let i = 0, p = 0; i < data.length; i += 4, p++) {
		// Standard luminance weighting
		gray[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
	}
	return gray;
}
