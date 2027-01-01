import { tr } from './i18n.js';
import {
  BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality, canEncodeVideo,
} from 'mediabunny';

export async function exportMp4(renderer, fps = 30, progress = () => {}) {
  const width = renderer.canvas.width, height = renderer.canvas.height;
  if (!await canEncodeVideo('avc', { width, height, frameRate: fps, quality: new Quality({ bitrate: 12e6 }) })) {
    throw new Error(tr('Dieser Browser kann MP4 nicht direkt erstellen. Bitte nutze aktuelles Chrome oder Edge.'));
  }
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const source = new CanvasSource(renderer.canvas, { codec: 'avc', quality: new Quality({ bitrate: 12e6 }), keyFrameInterval: 3 });
  output.addVideoTrack(source, { frameRate: fps });
  await output.start();
  const frames = Math.ceil(renderer.duration * fps);
  for (let i = 0; i < frames; i++) {
    await renderer.draw(i / fps, true);
    await source.add(i / fps, 1 / fps);
    if (i % fps === 0) progress(i / frames);
  }
  await output.finalize();
  progress(1);
  return new Blob([target.buffer], { type: 'video/mp4' });
}
