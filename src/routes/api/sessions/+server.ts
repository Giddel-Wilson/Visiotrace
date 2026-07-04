import { json, error } from '@sveltejs/kit';
import { nanoid } from 'nanoid';
import { desc, eq } from 'drizzle-orm';
import type { RequestHandler } from './$types';
import { db } from '$lib/server/db';
import { analysisRuns } from '$lib/server/db/schema';

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user) throw error(401, 'Sign in to save analyses');

	const body = await request.json().catch(() => null);
	if (!body) throw error(400, 'Invalid request body');

	const {
		title,
		videoName,
		videoDurationSec,
		videoWidth,
		videoHeight,
		frameCount,
		thumbnailDataUrl,
		opticalFlowResults,
		yoloResults,
		stats
	} = body;

	if (
		typeof title !== 'string' ||
		typeof videoName !== 'string' ||
		typeof videoDurationSec !== 'number' ||
		typeof videoWidth !== 'number' ||
		typeof videoHeight !== 'number' ||
		typeof frameCount !== 'number' ||
		!Array.isArray(opticalFlowResults) ||
		!Array.isArray(yoloResults) ||
		!stats
	) {
		throw error(400, 'Missing or invalid fields');
	}

	const id = nanoid();

	const [run] = await db
		.insert(analysisRuns)
		.values({
			id,
			userId: locals.user.id,
			title: title.slice(0, 200) || 'Untitled analysis',
			videoName: videoName.slice(0, 255),
			videoDurationSec,
			videoWidth,
			videoHeight,
			frameCount,
			thumbnailDataUrl: typeof thumbnailDataUrl === 'string' ? thumbnailDataUrl : null,
			opticalFlowResults,
			opticalFlowAvgMs: stats.opticalFlowAvgMs ?? 0,
			opticalFlowTrackedPoints: stats.opticalFlowTrackedPoints ?? 0,
			yoloResults,
			yoloAvgMs: stats.yoloAvgMs ?? 0,
			yoloAvgConfidence: stats.yoloAvgConfidence ?? 0,
			yoloObjectsDetected: stats.yoloObjectsDetected ?? 0
		})
		.returning({ id: analysisRuns.id });

	return json({ id: run.id }, { status: 201 });
};

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) throw error(401, 'Sign in to view history');

	const runs = await db
		.select({
			id: analysisRuns.id,
			title: analysisRuns.title,
			videoName: analysisRuns.videoName,
			videoDurationSec: analysisRuns.videoDurationSec,
			frameCount: analysisRuns.frameCount,
			thumbnailDataUrl: analysisRuns.thumbnailDataUrl,
			opticalFlowAvgMs: analysisRuns.opticalFlowAvgMs,
			yoloAvgMs: analysisRuns.yoloAvgMs,
			yoloObjectsDetected: analysisRuns.yoloObjectsDetected,
			createdAt: analysisRuns.createdAt
		})
		.from(analysisRuns)
		.where(eq(analysisRuns.userId, locals.user.id))
		.orderBy(desc(analysisRuns.createdAt));

	return json({ runs });
};
