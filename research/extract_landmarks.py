"""Offline, frame-exact pose extraction for BoxVision research.

Runs MediaPipe Pose Landmarker on *every* frame of a video file (no real-time playback,
so no frame is ever skipped) and writes the landmarks as JSON in the same shape the web
app uses (`PoseFrame`). The TypeScript analyser can then replay them deterministically:

    python research/extract_landmarks.py data/raw/clip.mp4 --model full
    npx tsx research/replay.ts data/raw/landmarks/clip.full.json

Requires: pip install mediapipe opencv-python
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import cv2
import mediapipe as mp
from mediapipe.tasks.python import BaseOptions
from mediapipe.tasks.python.vision import PoseLandmarker, PoseLandmarkerOptions, RunningMode

ROOT = Path(__file__).resolve().parent.parent


def extract(video: Path, model: str) -> dict:
    options = PoseLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(ROOT / "public" / "models" / f"pose_landmarker_{model}.task")),
        running_mode=RunningMode.VIDEO,
        num_poses=1,
        min_pose_detection_confidence=0.5,
        min_pose_presence_confidence=0.5,
        min_tracking_confidence=0.5,
    )
    cap = cv2.VideoCapture(str(video))
    fps = cap.get(cv2.CAP_PROP_FPS)
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    frames: list[dict | None] = []
    with PoseLandmarker.create_from_options(options) as landmarker:
        index = 0
        while True:
            ok, bgr = cap.read()
            if not ok:
                break
            t_ms = index * 1000.0 / fps  # exact frame time, not a wall clock
            rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
            result = landmarker.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb), int(round(t_ms)))
            if result.pose_landmarks and result.pose_world_landmarks:
                frames.append(
                    {
                        "t": round(t_ms, 3),
                        "image": [
                            {"x": p.x, "y": p.y, "z": p.z, "visibility": p.visibility or 0.0}
                            for p in result.pose_landmarks[0]
                        ],
                        "world": [{"x": p.x, "y": p.y, "z": p.z} for p in result.pose_world_landmarks[0]],
                    }
                )
            else:
                frames.append({"t": round(t_ms, 3), "image": None, "world": None})
            index += 1
    cap.release()
    return {"video": video.name, "model": model, "fps": fps, "width": width, "height": height, "frames": frames}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("videos", nargs="+", type=Path)
    parser.add_argument("--model", choices=["lite", "full", "heavy"], default="full")
    parser.add_argument("--out", type=Path, default=ROOT / "data" / "raw" / "landmarks")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    for video in args.videos:
        data = extract(video, args.model)
        target = args.out / f"{video.stem}.{args.model}.json"
        target.write_text(json.dumps(data, separators=(",", ":")))
        tracked = sum(1 for f in data["frames"] if f["image"])
        print(f"{video.name}: {len(data['frames'])} frames at {data['fps']:.2f} fps, pose in {tracked} -> {target}")


if __name__ == "__main__":
    main()
