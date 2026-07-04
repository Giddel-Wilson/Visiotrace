import { pgTable, text, timestamp, integer, real, jsonb, boolean, index } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

/**
 * Auth: users + sessions (simple email/password, no third-party auth provider).
 * Passwords are hashed with scrypt via @oslojs/crypto — see src/lib/server/auth/password.ts
 */
export const users = pgTable('users', {
	id: text('id').primaryKey(), // nanoid
	email: text('email').notNull().unique(),
	passwordHash: text('password_hash').notNull(),
	displayName: text('display_name').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

export const sessions = pgTable(
	'sessions',
	{
		id: text('id').primaryKey(), // sha256 hash of the session token
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull()
	},
	(table) => [index('sessions_user_id_idx').on(table.userId)]
);

/**
 * An analysisRun represents one uploaded video that has been processed by
 * BOTH the traditional (Lucas-Kanade optical flow) and deep learning (YOLO/ONNX)
 * pipelines, entirely client-side. The browser POSTs the finished JSON results
 * here for persistence/history/sharing — raw video is never uploaded.
 */
export const analysisRuns = pgTable(
	'analysis_runs',
	{
		id: text('id').primaryKey(), // nanoid
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		title: text('title').notNull(),

		// Source video metadata (the file itself stays in the browser / IndexedDB,
		// never uploaded — only its descriptive metadata is persisted).
		videoName: text('video_name').notNull(),
		videoDurationSec: real('video_duration_sec').notNull(),
		videoWidth: integer('video_width').notNull(),
		videoHeight: integer('video_height').notNull(),
		frameCount: integer('frame_count').notNull(),
		thumbnailDataUrl: text('thumbnail_data_url'), // small base64 jpeg, for history list

		// Traditional CV (Lucas-Kanade optical flow) results
		opticalFlowResults: jsonb('optical_flow_results').notNull().$type<OpticalFlowFrameResult[]>(),
		opticalFlowAvgMs: real('optical_flow_avg_ms').notNull(),
		opticalFlowTrackedPoints: integer('optical_flow_tracked_points').notNull(),

		// Deep learning (YOLOv8n via ONNX Runtime Web) results
		yoloResults: jsonb('yolo_results').notNull().$type<YoloFrameResult[]>(),
		yoloAvgMs: real('yolo_avg_ms').notNull(),
		yoloAvgConfidence: real('yolo_avg_confidence').notNull(),
		yoloObjectsDetected: integer('yolo_objects_detected').notNull(),
		yoloModel: text('yolo_model').notNull().default('yolov8n'),

		isPublic: boolean('is_public').notNull().default(false),
		shareToken: text('share_token').unique(), // nanoid, set when first shared

		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		index('analysis_runs_user_id_idx').on(table.userId),
		index('analysis_runs_share_token_idx').on(table.shareToken)
	]
);

export const usersRelations = relations(users, ({ many }) => ({
	sessions: many(sessions),
	analysisRuns: many(analysisRuns)
}));

export const analysisRunsRelations = relations(analysisRuns, ({ one }) => ({
	user: one(users, { fields: [analysisRuns.userId], references: [users.id] })
}));

// ---- Shared result shapes (also used client-side, kept here as the source of truth) ----

export interface TrackedPoint {
	id: number;
	x: number;
	y: number;
	/** Displacement since previous frame, used to draw motion vectors */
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

export type User = typeof users.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type AnalysisRun = typeof analysisRuns.$inferSelect;
export type NewAnalysisRun = typeof analysisRuns.$inferInsert;
