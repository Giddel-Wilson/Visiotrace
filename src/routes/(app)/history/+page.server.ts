import { redirect } from '@sveltejs/kit';
import { desc, eq } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { db } from '$lib/server/db';
import { analysisRuns } from '$lib/server/db/schema';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) throw redirect(302, '/login');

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

	return { runs };
};
