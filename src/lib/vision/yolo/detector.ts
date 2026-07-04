import type { BoundingBox, SampledFrame, YoloFrameResult } from '../shared/types';
import { COCO_CLASSES } from './coco-classes';

/**
 * Client-side YOLOv8n object detection via ONNX Runtime Web.
 *
 * The model (yolov8n.onnx, ~12.8MB, COCO-pretrained, 80 classes) runs
 * entirely in the browser using WASM (with WebGL/WebGPU acceleration where
 * available) — there is no Python, no GPU server, and no upload of the
 * video itself. This is what makes the app deployable as static Vercel
 * serverless functions: the heaviest compute happens on the visitor's own
 * machine, not ours.
 *
 * Model I/O contract (standard YOLOv8 export):
 *   input  "images": float32 [1, 3, 640, 640], RGB, normalized 0-1, NCHW
 *   output "output0": float32 [1, 84, 8400]
 *     - 84 = 4 box params (cx, cy, w, h, in 640-space) + 80 class scores
 *     - 8400 = total anchor/grid predictions across 3 detection heads
 */

const MODEL_INPUT_SIZE = 640;
const CONFIDENCE_THRESHOLD = 0.35;
const IOU_THRESHOLD = 0.45;

export class YoloDetector {
	private session: import('onnxruntime-web').InferenceSession | null = null;
	private ort: typeof import('onnxruntime-web') | null = null;
	private loadingPromise: Promise<void> | null = null;

	/** Loads the ONNX runtime + model. Safe to call multiple times — only loads once. */
	async load(onProgress?: (pct: number) => void): Promise<void> {
		if (this.session) return;
		if (this.loadingPromise) return this.loadingPromise;

		this.loadingPromise = (async () => {
			// Imported via a runtime string (not a bare "onnxruntime-web" specifier)
			// so Vite never statically analyzes/bundles the package — that analysis
			// was pulling in an extra ~26MB WebGPU/JSEP wasm build we don't use,
			// on top of the ~13MB plain-wasm build we actually serve from /ort/.
			// @vite-ignore
			const ortPath = '/ort/ort.min.mjs';
const ort = (await import(/* @vite-ignore */ ortPath)) as typeof import('onnxruntime-web');
			ort.env.wasm.wasmPaths = '/ort/';
			this.ort = ort;

			onProgress?.(10);

			this.session = await ort.InferenceSession.create('/models/yolov8n.onnx', {
				executionProviders: ['wasm'],
				graphOptimizationLevel: 'all'
			});

			onProgress?.(100);
		})();

		return this.loadingPromise;
	}

	get isLoaded(): boolean {
		return this.session !== null;
	}

	/** Runs detection on a single sampled frame. */
	async detectFrame(frame: SampledFrame): Promise<YoloFrameResult> {
		if (!this.session || !this.ort) {
			throw new Error('YoloDetector.load() must complete before detectFrame()');
		}

		const start = performance.now();
		const { tensor, scale, padX, padY } = preprocess(frame.imageData, this.ort);

		const feeds = { images: tensor };
		const results = await this.session.run(feeds);
		const output = results.output0;

		const boxes = postprocess(
			output.data as Float32Array,
			frame.imageData.width,
			frame.imageData.height,
			scale,
			padX,
			padY
		);

		return {
			frame: frame.index,
			timestampMs: frame.timestampMs,
			boxes,
			processingMs: performance.now() - start
		};
	}

	dispose(): void {
		this.session?.release();
		this.session = null;
	}
}

/** Letterbox-resizes the frame to 640x640 and converts to a normalized NCHW tensor. */
function preprocess(
	imageData: ImageData,
	ort: typeof import('onnxruntime-web')
): { tensor: import('onnxruntime-web').Tensor; scale: number; padX: number; padY: number } {
	const { width, height } = imageData;
	const scale = Math.min(MODEL_INPUT_SIZE / width, MODEL_INPUT_SIZE / height);
	const scaledW = Math.round(width * scale);
	const scaledH = Math.round(height * scale);
	const padX = Math.floor((MODEL_INPUT_SIZE - scaledW) / 2);
	const padY = Math.floor((MODEL_INPUT_SIZE - scaledH) / 2);

	const srcCanvas = document.createElement('canvas');
	srcCanvas.width = width;
	srcCanvas.height = height;
	srcCanvas.getContext('2d')!.putImageData(imageData, 0, 0);

	const dstCanvas = document.createElement('canvas');
	dstCanvas.width = MODEL_INPUT_SIZE;
	dstCanvas.height = MODEL_INPUT_SIZE;
	const dstCtx = dstCanvas.getContext('2d')!;
	dstCtx.fillStyle = 'rgb(114,114,114)'; // standard YOLO letterbox padding color
	dstCtx.fillRect(0, 0, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE);
	dstCtx.drawImage(srcCanvas, 0, 0, width, height, padX, padY, scaledW, scaledH);

	const resized = dstCtx.getImageData(0, 0, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE);

	// HWC RGBA -> CHW RGB, normalized to [0,1]
	const chw = new Float32Array(3 * MODEL_INPUT_SIZE * MODEL_INPUT_SIZE);
	const plane = MODEL_INPUT_SIZE * MODEL_INPUT_SIZE;
	for (let i = 0; i < plane; i++) {
		chw[i] = resized.data[i * 4] / 255; // R
		chw[plane + i] = resized.data[i * 4 + 1] / 255; // G
		chw[2 * plane + i] = resized.data[i * 4 + 2] / 255; // B
	}

	const tensor = new ort.Tensor('float32', chw, [1, 3, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE]);
	return { tensor, scale, padX, padY };
}

/** Decodes raw [84, 8400] output into bounding boxes, with confidence filtering + NMS. */
function postprocess(
	output: Float32Array,
	origWidth: number,
	origHeight: number,
	scale: number,
	padX: number,
	padY: number
): BoundingBox[] {
	const numClasses = COCO_CLASSES.length;
	const numAnchors = 8400;
	const candidates: BoundingBox[] = [];

	for (let i = 0; i < numAnchors; i++) {
		let bestClass = -1;
		let bestScore = 0;
		for (let c = 0; c < numClasses; c++) {
			const score = output[(4 + c) * numAnchors + i];
			if (score > bestScore) {
				bestScore = score;
				bestClass = c;
			}
		}

		if (bestScore < CONFIDENCE_THRESHOLD) continue;

		const cx = output[0 * numAnchors + i];
		const cy = output[1 * numAnchors + i];
		const w = output[2 * numAnchors + i];
		const h = output[3 * numAnchors + i];

		// Undo letterbox padding/scaling to map back to original frame coords
		const x1 = (cx - w / 2 - padX) / scale;
		const y1 = (cy - h / 2 - padY) / scale;
		const boxW = w / scale;
		const boxH = h / scale;

		candidates.push({
			classId: bestClass,
			className: COCO_CLASSES[bestClass] ?? `class_${bestClass}`,
			confidence: bestScore,
			x: clamp01(x1 / origWidth),
			y: clamp01(y1 / origHeight),
			width: clamp01(boxW / origWidth),
			height: clamp01(boxH / origHeight)
		});
	}

	return nonMaxSuppression(candidates, IOU_THRESHOLD);
}

function clamp01(v: number): number {
	return Math.min(1, Math.max(0, v));
}

function iou(a: BoundingBox, b: BoundingBox): number {
	const ax2 = a.x + a.width;
	const ay2 = a.y + a.height;
	const bx2 = b.x + b.width;
	const by2 = b.y + b.height;

	const interX1 = Math.max(a.x, b.x);
	const interY1 = Math.max(a.y, b.y);
	const interX2 = Math.min(ax2, bx2);
	const interY2 = Math.min(ay2, by2);

	const interW = Math.max(0, interX2 - interX1);
	const interH = Math.max(0, interY2 - interY1);
	const interArea = interW * interH;

	const areaA = a.width * a.height;
	const areaB = b.width * b.height;
	const union = areaA + areaB - interArea;

	return union <= 0 ? 0 : interArea / union;
}

function nonMaxSuppression(boxes: BoundingBox[], iouThreshold: number): BoundingBox[] {
	const sorted = [...boxes].sort((a, b) => b.confidence - a.confidence);
	const keep: BoundingBox[] = [];

	while (sorted.length > 0) {
		const best = sorted.shift()!;
		keep.push(best);
		for (let i = sorted.length - 1; i >= 0; i--) {
			if (sorted[i].classId === best.classId && iou(best, sorted[i]) > iouThreshold) {
				sorted.splice(i, 1);
			}
		}
	}

	return keep;
}

/** Runs YOLO detection across all sampled frames sequentially. */
export async function runYoloAnalysis(
	detector: YoloDetector,
	frames: SampledFrame[],
	onProgress?: (frameIndex: number, total: number) => void
): Promise<YoloFrameResult[]> {
	const results: YoloFrameResult[] = [];
	for (let i = 0; i < frames.length; i++) {
		const result = await detector.detectFrame(frames[i]);
		results.push(result);
		onProgress?.(i + 1, frames.length);
	}
	return results;
}
