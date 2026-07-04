import { sampleVideoFrames, type SampledFrame } from '$lib/vision/shared/types';
import type { OpticalFlowFrameResult, YoloFrameResult } from '$lib/vision/shared/types';
import { runOpticalFlowAnalysis } from '$lib/vision/optical-flow/lucas-kanade';
import { YoloDetector, runYoloAnalysis } from '$lib/vision/yolo/detector';

export type PipelineStage =
	| 'idle'
	| 'sampling'
	| 'loading-model'
	| 'optical-flow'
	| 'yolo'
	| 'done'
	| 'error';

export interface AnalysisStats {
	opticalFlowAvgMs: number;
	opticalFlowTrackedPoints: number;
	yoloAvgMs: number;
	yoloAvgConfidence: number;
	yoloObjectsDetected: number;
}

class AnalysisPipeline {
	stage = $state<PipelineStage>('idle');
	progressCurrent = $state(0);
	progressTotal = $state(0);
	errorMessage = $state('');

	videoUrl = $state('');
	videoWidth = $state(0);
	videoHeight = $state(0);
	videoDuration = $state(0);
	videoName = $state('');

	frames: SampledFrame[] = [];
	opticalFlowResults = $state<OpticalFlowFrameResult[]>([]);
	yoloResults = $state<YoloFrameResult[]>([]);
	stats = $state<AnalysisStats | null>(null);

	private detector = new YoloDetector();

	get isProcessing() {
		return !['idle', 'done', 'error'].includes(this.stage);
	}

	reset() {
		this.stage = 'idle';
		this.progressCurrent = 0;
		this.progressTotal = 0;
		this.errorMessage = '';
		this.frames = [];
		this.opticalFlowResults = [];
		this.yoloResults = [];
		this.stats = null;
	}

	async runFullAnalysis(video: HTMLVideoElement, fileName: string) {
		this.reset();
		this.videoName = fileName;
		this.videoWidth = video.videoWidth;
		this.videoHeight = video.videoHeight;
		this.videoDuration = video.duration;

		try {
			this.stage = 'sampling';
			this.frames = await sampleVideoFrames(video, { fps: 5, maxFrames: 40, maxDimension: 640 });
			const sampleWidth = this.frames[0]?.imageData.width ?? video.videoWidth;
			const sampleHeight = this.frames[0]?.imageData.height ?? video.videoHeight;

			this.stage = 'loading-model';
			await this.detector.load();

			this.stage = 'optical-flow';
			this.progressCurrent = 0;
			this.progressTotal = this.frames.length;
			this.opticalFlowResults = await runOpticalFlowAnalysis(
				this.frames,
				sampleWidth,
				sampleHeight,
				(cur, total) => {
					this.progressCurrent = cur;
					this.progressTotal = total;
				}
			);

			this.stage = 'yolo';
			this.progressCurrent = 0;
			this.yoloResults = await runYoloAnalysis(this.detector, this.frames, (cur, total) => {
				this.progressCurrent = cur;
				this.progressTotal = total;
			});

			this.computeStats();
			this.stage = 'done';
		} catch (err) {
			console.error('Analysis pipeline failed:', err);
			this.errorMessage = err instanceof Error ? err.message : 'Analysis failed unexpectedly';
			this.stage = 'error';
		}
	}

	private computeStats() {
		const ofTimes = this.opticalFlowResults.map((r) => r.processingMs);
		const yoloTimes = this.yoloResults.map((r) => r.processingMs);
		const allConfidences = this.yoloResults.flatMap((r) => r.boxes.map((b) => b.confidence));
		const totalObjects = this.yoloResults.reduce((sum, r) => sum + r.boxes.length, 0);
		const totalPoints = this.opticalFlowResults.reduce((sum, r) => sum + r.points.length, 0);
		const avgPoints = this.opticalFlowResults.length
			? Math.round(totalPoints / this.opticalFlowResults.length)
			: 0;

		this.stats = {
			opticalFlowAvgMs: average(ofTimes),
			opticalFlowTrackedPoints: avgPoints,
			yoloAvgMs: average(yoloTimes),
			yoloAvgConfidence: average(allConfidences),
			yoloObjectsDetected: totalObjects
		};
	}

	dispose() {
		this.detector.dispose();
	}
}

function average(nums: number[]): number {
	if (nums.length === 0) return 0;
	return nums.reduce((a, b) => a + b, 0) / nums.length;
}

export const analysisPipeline = new AnalysisPipeline();
