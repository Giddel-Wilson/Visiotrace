# VisioTrace

A browser-based video analysis app that runs two completely different computer
vision approaches — side by side, synced, on the same clip:

- **Traditional CV** — a from-scratch TypeScript port of pyramidal Lucas-Kanade
  optical flow (the classic Bouguet 2000 algorithm), tracking feature point
  displacement frame to frame.
- **Deep Learning** — YOLOv8n (COCO-pretrained, 80 classes) running via
  **ONNX Runtime Web**, doing real-time object detection with labeled
  bounding boxes and confidence scores.

Both pipelines run **entirely in the visitor's browser**. No video is ever
uploaded anywhere — only the finished frame-by-frame JSON results are
optionally persisted (after sign-in) to Neon Postgres for history/sharing.

## Why this architecture

The original spec called for a Node.js backend spawning Python/OpenCV/YOLO
scripts via `child_process`. That doesn't run on Vercel: serverless functions
have no Python runtime, no OpenCV bindings, no GPU, and a hard execution time
limit — none of which works for video inference.

Instead:

| Concern | Where it runs |
|---|---|
| Frame extraction | Browser, via `<canvas>` |
| Optical flow (Lucas-Kanade) | Browser, pure TypeScript |
| Object detection (YOLOv8n) | Browser, ONNX Runtime Web (WASM) |
| Auth | Vercel serverless function + Neon Postgres |
| Save / list / share analysis results | Vercel serverless function + Neon Postgres |

This means the deployed app has zero inference infrastructure to pay for or
maintain — it scales for free because the compute happens on each visitor's
own machine.

## Stack

- SvelteKit 5 (Svelte 5 runes) + TypeScript
- Tailwind CSS v4
- ONNX Runtime Web (WASM execution provider)
- Neon Postgres + Drizzle ORM
- Deployed as Vercel serverless functions (`@sveltejs/adapter-vercel`)

## Local setup

```bash
npm install            # also copies ONNX Runtime WASM assets into static/ort/
cp .env.example .env   # then fill in DATABASE_URL from your Neon project
npm run db:push        # creates tables in your Neon database (or db:generate + db:migrate)
npm run dev
```

You'll need a free Neon Postgres project — copy the connection string into
`.env` as `DATABASE_URL`.

## Deploying to Vercel

1. Push this repo to GitHub.
2. Import it in Vercel.
3. Add the `DATABASE_URL` and `AUTH_SECRET` environment variables in the
   Vercel project settings (same values as your local `.env`).
4. Deploy. The adapter is already configured for `nodejs22.x` serverless
   functions — no extra Vercel config needed.

The static `/models/yolov8n.onnx` (~13MB) and `/ort/` WASM runtime (~13MB)
are served as static assets from Vercel's edge — they're cached by the
browser after first load, so only first-time visitors pay that download.

## How the comparison works

1. Upload (or record via webcam) a short clip.
2. The app samples ~40 frames at 5fps onto an offscreen canvas, downscaled to
   a max 640px dimension.
3. Lucas-Kanade runs first: detects "good features to track" (a Shi-Tomasi-style
   corner score) in the first frame, then tracks their pixel displacement
   frame to frame using a 2-level coarse-to-fine image pyramid.
4. YOLOv8n runs second: each frame is letterboxed to 640x640, run through the
   ONNX model, and the raw [84, 8400] output is decoded into bounding boxes
   with confidence filtering + non-max suppression.
5. Both result sets are drawn on synced canvas overlays atop two video
   players, with shared playback controls.
6. If signed in, you can save the frame-by-frame JSON results to Neon — the
   original video file is never part of that payload.

## Known limitations (by design, given the client-side constraint)

- Clips are capped at ~60MB and effectively a few seconds to a couple of
  minutes for smooth processing — this is a demo/portfolio tool, not a
  production video pipeline.
- Saved history replays the captured detection data (frame-by-frame canvas
  overlay), not the original video, since the video itself is never uploaded.
- YOLO confidence/NMS thresholds are tuned for general-purpose clarity, not
  benchmarked against a specific dataset.
