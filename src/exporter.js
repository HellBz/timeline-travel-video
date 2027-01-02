import { tr } from './i18n/index.js';
import {
  BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality, canEncodeVideo,
} from 'mediabunny';

export class ExportCancelled extends Error {}

export async function exportMp4(renderer, fps = 30, progress = () => {}, shouldCancel = () => false) {
  const width = renderer.canvas.width, height = renderer.canvas.height;
  let bitrate = 12e6;
  if (!await canEncodeVideo('avc', { width, height, frameRate: fps, quality: new Quality({ bitrate }) })) {
    bitrate = 6e6;
    if (!await canEncodeVideo('avc', { width, height, frameRate: fps, quality: new Quality({ bitrate }) })) {
      throw new Error(tr('This browser cannot create MP4 files. Please use a current version of Chrome or Edge.'));
    }
  }
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const source = new CanvasSource(renderer.canvas, { codec: 'avc', quality: new Quality({ bitrate }), keyFrameInterval: 3 });
  output.addVideoTrack(source, { frameRate: fps });
  await output.start();
  const frames = Math.ceil(renderer.duration * fps);
  try {
    for (let i = 0; i < frames; i++) {
      if (shouldCancel()) throw new ExportCancelled('cancelled');
      await renderer.draw(i / fps, true);
      await source.add(i / fps, 1 / fps);
      if (i % fps === 0) progress(i / frames);
    }
  } catch (error) {
    if (error instanceof ExportCancelled) {
      try { await output.cancel(); } catch { /* encoder may already be gone */ }
    }
    throw error;
  }
  await output.finalize();
  progress(1);
  return new Blob([target.buffer], { type: 'video/mp4' });
}
