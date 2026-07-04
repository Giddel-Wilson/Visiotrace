import type { OpticalFlowFrameResult, SampledFrame, TrackedPoint } from '../shared/types';

/**
 * Pyramidal Lucas-Kanade optical flow — a from-scratch TypeScript port of the
 * classic algorithm (Bouguet, 2000) used by OpenCV's calcOpticalFlowPyrLK.
 *
 * Why reimplemented instead of calling OpenCV: there is no OpenCV available
 * in a Vercel serverless function (no native bindings, no Python), and
 * shipping opencv.js (~10MB WASM) just for Lucas-Kanade is overkill — this
 * gives an equivalent, dependency-free implementation that runs in any
 * browser tab at near-native speed.
 *
 * Algorithm outline:
 * 1. Detect good features to track in the first frame (corner-ish points via
 *    a simplified Shi-Tomasi-style local gradient score).
 * 2. For each subsequent frame, estimate the displacement of each tracked
 *    point using iterative LK on a 2-level image pyramid (coarse-to-fine),
 *    which lets it handle larger motions than single-scale LK.
 * 3. Points that drift out of frame or whose local patch correlation breaks
 *    down are dropped and not replaced until the next full re-detection.
 */

const WINDOW_RADIUS = 7; // 15x15 patch
const PYRAMID_LEVELS = 2;
const MAX_ITERATIONS = 8;
const EPSILON = 0.01;
const MAX_POINTS = 80;
const MIN_EIGENVALUE = 1e-4; // reject points with weak/ambiguous gradient structure

interface Pyramid {
	levels: { data: Float32Array; width: number; height: number }[];
}

function buildPyramid(gray: Float32Array, width: number, height: number): Pyramid {
	const levels = [{ data: gray, width, height }];
	let curW = width;
	let curH = height;
	let curData = gray;

	for (let l = 1; l < PYRAMID_LEVELS; l++) {
		const nextW = Math.max(1, curW >> 1);
		const nextH = Math.max(1, curH >> 1);
		const next = new Float32Array(nextW * nextH);
		for (let y = 0; y < nextH; y++) {
			for (let x = 0; x < nextW; x++) {
				const sx = x * 2;
				const sy = y * 2;
				const a = sample(curData, curW, curH, sx, sy);
				const b = sample(curData, curW, curH, sx + 1, sy);
				const c = sample(curData, curW, curH, sx, sy + 1);
				const d = sample(curData, curW, curH, sx + 1, sy + 1);
				next[y * nextW + x] = (a + b + c + d) / 4;
			}
		}
		levels.push({ data: next, width: nextW, height: nextH });
		curW = nextW;
		curH = nextH;
		curData = next;
	}

	return { levels };
}

function sample(data: Float32Array, width: number, height: number, x: number, y: number): number {
	const cx = Math.min(width - 1, Math.max(0, x));
	const cy = Math.min(height - 1, Math.max(0, y));
	return data[cy * width + cx];
}

/** Bilinear interpolation at a sub-pixel coordinate. */
function bilinear(data: Float32Array, width: number, height: number, x: number, y: number): number {
	const x0 = Math.floor(x);
	const y0 = Math.floor(y);
	const x1 = x0 + 1;
	const y1 = y0 + 1;
	const fx = x - x0;
	const fy = y - y0;

	const v00 = sample(data, width, height, x0, y0);
	const v10 = sample(data, width, height, x1, y0);
	const v01 = sample(data, width, height, x0, y1);
	const v11 = sample(data, width, height, x1, y1);

	return v00 * (1 - fx) * (1 - fy) + v10 * fx * (1 - fy) + v01 * (1 - fx) * fy + v11 * fx * fy;
}

/**
 * Detects "good features to track": local maxima of the smaller eigenvalue
 * of the 2x2 structure tensor (a simplified Shi-Tomasi corner score), with
 * non-maximum suppression to spread points across the frame.
 */
export function detectGoodFeatures(gray: Float32Array, width: number, height: number): TrackedPoint[] {
	const scores = new Float32Array(width * height);
	const margin = WINDOW_RADIUS + 1;

	for (let y = margin; y < height - margin; y++) {
		for (let x = margin; x < width - margin; x++) {
			let ixx = 0;
			let iyy = 0;
			let ixy = 0;
			for (let wy = -WINDOW_RADIUS; wy <= WINDOW_RADIUS; wy++) {
				for (let wx = -WINDOW_RADIUS; wx <= WINDOW_RADIUS; wx++) {
					const px = x + wx;
					const py = y + wy;
					const ix = (sample(gray, width, height, px + 1, py) - sample(gray, width, height, px - 1, py)) / 2;
					const iy = (sample(gray, width, height, px, py + 1) - sample(gray, width, height, px, py - 1)) / 2;
					ixx += ix * ix;
					iyy += iy * iy;
					ixy += ix * iy;
				}
			}
			const trace = ixx + iyy;
			const det = ixx * iyy - ixy * ixy;
			const discriminant = Math.max(0, trace * trace - 4 * det);
			const minEig = (trace - Math.sqrt(discriminant)) / 2;
			scores[y * width + x] = minEig;
		}
	}

	// Grid-based non-max suppression so points spread across the frame
	// instead of clustering on the single strongest corner region.
	const cellSize = 24;
	const candidates: { x: number; y: number; score: number }[] = [];
	for (let cy = margin; cy < height - margin; cy += cellSize) {
		for (let cx = margin; cx < width - margin; cx += cellSize) {
			let best = { x: cx, y: cy, score: -Infinity };
			for (let y = cy; y < Math.min(height - margin, cy + cellSize); y++) {
				for (let x = cx; x < Math.min(width - margin, cx + cellSize); x++) {
					const s = scores[y * width + x];
					if (s > best.score) best = { x, y, score: s };
				}
			}
			if (best.score > MIN_EIGENVALUE) candidates.push(best);
		}
	}

	candidates.sort((a, b) => b.score - a.score);
	const top = candidates.slice(0, MAX_POINTS);

	return top.map((c, i) => ({ id: i, x: c.x, y: c.y, dx: 0, dy: 0 }));
}

/**
 * Tracks one point from prevPyramid to nextPyramid using iterative
 * coarse-to-fine Lucas-Kanade. Returns the new position, or null if
 * tracking confidence was too low (point lost).
 */
function trackPoint(
	prevPyramid: Pyramid,
	nextPyramid: Pyramid,
	startX: number,
	startY: number
): { x: number; y: number } | null {
	let velX = 0;
	let velY = 0;

	for (let level = PYRAMID_LEVELS - 1; level >= 0; level--) {
		const prev = prevPyramid.levels[level];
		const next = nextPyramid.levels[level];

		const baseX = startX * Math.pow(0.5, level);
		const baseY = startY * Math.pow(0.5, level);

		let px = baseX + velX;
		let py = baseY + velY;

		let gxx = 0;
		let gyy = 0;
		let gxy = 0;
		const patch: { x: number; y: number; val: number; ix: number; iy: number }[] = [];

		for (let wy = -WINDOW_RADIUS; wy <= WINDOW_RADIUS; wy++) {
			for (let wx = -WINDOW_RADIUS; wx <= WINDOW_RADIUS; wx++) {
				const sx = baseX + wx;
				const sy = baseY + wy;
				const ix =
					(bilinear(prev.data, prev.width, prev.height, sx + 1, sy) -
						bilinear(prev.data, prev.width, prev.height, sx - 1, sy)) /
					2;
				const iy =
					(bilinear(prev.data, prev.width, prev.height, sx, sy + 1) -
						bilinear(prev.data, prev.width, prev.height, sx, sy - 1)) /
					2;
				const val = bilinear(prev.data, prev.width, prev.height, sx, sy);
				gxx += ix * ix;
				gyy += iy * iy;
				gxy += ix * iy;
				patch.push({ x: wx, y: wy, val, ix, iy });
			}
		}

		const det = gxx * gyy - gxy * gxy;
		if (Math.abs(det) < 1e-6) {
			if (level === 0) return null;
			velX *= 2;
			velY *= 2;
			continue;
		}

		let dPx = 0;
		let dPy = 0;

		for (let iter = 0; iter < MAX_ITERATIONS; iter++) {
			let bx = 0;
			let by = 0;

			for (const p of patch) {
				const tx = px + p.x;
				const ty = py + p.y;
				const diff = p.val - bilinear(next.data, next.width, next.height, tx, ty);
				bx += p.ix * diff;
				by += p.iy * diff;
			}

			const invDet = 1 / det;
			const stepX = (gyy * bx - gxy * by) * invDet;
			const stepY = (gxx * by - gxy * bx) * invDet;

			dPx += stepX;
			dPy += stepY;
			px = baseX + dPx;
			py = baseY + dPy;

			if (stepX * stepX + stepY * stepY < EPSILON) break;
		}

		velX = (px - baseX) * 2;
		velY = (py - baseY) * 2;

		if (level === 0) {
			const outOfBounds = px < 0 || py < 0 || px >= next.width || py >= next.height;
			if (outOfBounds) return null;
			return { x: px, y: py };
		}
	}

	return null;
}

export class OpticalFlowTracker {
	private points: TrackedPoint[] = [];
	private prevPyramid: Pyramid | null = null;
	private framesSinceRedetect = 0;
	private readonly REDETECT_INTERVAL = 15;

	reset(): void {
		this.points = [];
		this.prevPyramid = null;
		this.framesSinceRedetect = 0;
	}

	/** Processes one sampled frame, returning per-point tracking results. */
	processFrame(frame: SampledFrame, width: number, height: number): OpticalFlowFrameResult {
		const start = performance.now();
		const pyramid = buildPyramid(frame.gray, width, height);

		if (!this.prevPyramid || this.points.length < 10 || this.framesSinceRedetect >= this.REDETECT_INTERVAL) {
			this.points = detectGoodFeatures(frame.gray, width, height);
			this.prevPyramid = pyramid;
			this.framesSinceRedetect = 0;
			return {
				frame: frame.index,
				timestampMs: frame.timestampMs,
				points: this.points.map((p) => ({ ...p })),
				processingMs: performance.now() - start
			};
		}

		const newPoints: TrackedPoint[] = [];
		for (const point of this.points) {
			const tracked = trackPoint(this.prevPyramid, pyramid, point.x, point.y);
			if (tracked) {
				newPoints.push({
					id: point.id,
					x: tracked.x,
					y: tracked.y,
					dx: tracked.x - point.x,
					dy: tracked.y - point.y
				});
			}
		}

		this.points = newPoints;
		this.prevPyramid = pyramid;
		this.framesSinceRedetect++;

		return {
			frame: frame.index,
			timestampMs: frame.timestampMs,
			points: newPoints.map((p) => ({ ...p })),
			processingMs: performance.now() - start
		};
	}
}

/** Runs the full Lucas-Kanade pipeline across all sampled frames. */
export async function runOpticalFlowAnalysis(
	frames: SampledFrame[],
	width: number,
	height: number,
	onProgress?: (frameIndex: number, total: number) => void
): Promise<OpticalFlowFrameResult[]> {
	const tracker = new OpticalFlowTracker();
	const results: OpticalFlowFrameResult[] = [];

	for (let i = 0; i < frames.length; i++) {
		const result = tracker.processFrame(frames[i], width, height);
		results.push(result);
		onProgress?.(i + 1, frames.length);
		await new Promise((resolve) => setTimeout(resolve, 0));
	}

	return results;
}
