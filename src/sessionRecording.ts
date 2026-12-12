type RecordingOptions = {
  displayStream: MediaStream;
  width: number;
  height: number;
  frameRate?: number;
  getCameraStream: () => MediaStream | null;
  isReaction: () => boolean;
  isFinalCountdown: () => boolean;
  resultSize: { width: number; height: number };
  getResultImage: () => string;
  drawCameraFrame: (video: HTMLVideoElement) => HTMLCanvasElement;
};

// This canvas affects only the saved video. The guest display stays unchanged.
export async function createSessionRecordingStream(options: RecordingOptions) {
  const display = document.createElement('video');
  const camera = document.createElement('video');
  for (const video of [display, camera]) {
    video.muted = true;
    video.playsInline = true;
  }
  const canvas = document.createElement('canvas');
  canvas.width = options.width;
  canvas.height = options.height;
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Recording canvas is unavailable.');
  display.srcObject = options.displayStream;
  let timer: number | undefined;
  let stream: MediaStream | undefined;
  let resultSource = '';
  let resultImage: HTMLImageElement | null = null;
  let lastCameraFrame: HTMLCanvasElement | null = null;
  const frameRate = options.frameRate ?? 15;
  let displayReleased = false;
  const cleanup = () => {
    window.clearInterval(timer);
    for (const video of [display, camera]) { video.pause(); video.srcObject = null; }
    options.displayStream.getTracks().forEach(track => track.stop());
    stream?.getTracks().forEach(track => track.stop());
  };
  try {
    await display.play();
    const draw = () => {
      const reaction = options.isReaction();
      if (!reaction) {
        if (display.readyState >= 2) context.drawImage(display, 0, 0, canvas.width, canvas.height);
        if (!options.isFinalCountdown()) return;
      } else if (!displayReleased) {
        displayReleased = true;
        display.pause();
        display.srcObject = null;
        options.displayStream.getTracks().forEach(track => track.stop());
      }
      // Prime playback on the existing stream during the last countdown only.
      const cameraStream = options.getCameraStream();
      if (camera.srcObject !== cameraStream) {
        camera.srcObject = cameraStream;
        if (cameraStream) void camera.play().catch(() => undefined);
      }
      if ((reaction || !lastCameraFrame) && camera.readyState >= 2 && camera.videoWidth > 0) {
        lastCameraFrame = options.drawCameraFrame(camera);
      }
      // Keep the last screen frame intact if playback hasn't delivered a frame yet.
      if (!reaction || !lastCameraFrame) return;
      context.drawImage(lastCameraFrame, 0, 0, canvas.width, canvas.height);

      // Show only the final image, never the thank-you page or phone entry UI.
      const source = options.getResultImage();
      if (source !== resultSource) {
        resultSource = source;
        resultImage = source ? new Image() : null;
        if (resultImage) resultImage.src = source;
      }
      const ready = resultImage?.complete && resultImage.naturalWidth > 0;
      const size = ready ? { width: resultImage!.naturalWidth, height: resultImage!.naturalHeight } : options.resultSize;
      const maxWidth = canvas.width * (size.width > size.height ? 0.75 : 0.42);
      const maxHeight = canvas.height * 0.45;
      const scale = Math.min(maxWidth / size.width, maxHeight / size.height);
      const width = size.width * scale;
      const height = size.height * scale;
      const margin = Math.max(8, Math.round(canvas.width * 0.02));
      const left = canvas.width - width - margin;
      const top = canvas.height - height - margin;
      context.fillStyle = ready ? '#fff' : 'rgba(0, 0, 0, 0.10)';
      context.fillRect(left - 2, top - 2, width + 4, height + 4);
      if (ready) {
        context.drawImage(resultImage!, left, top, width, height);
      } else {
        const x = left + width / 2, y = top + height / 2;
        const radius = Math.max(10, Math.min(width, height) * 0.12);
        const angle = performance.now() / 500;
        context.lineWidth = Math.max(2, radius * 0.18);
        context.strokeStyle = '#555';
        context.beginPath(); context.arc(x, y, radius, 0, Math.PI * 2); context.stroke();
        context.strokeStyle = '#fff';
        context.beginPath(); context.arc(x, y, radius, angle, angle + Math.PI * 1.4); context.stroke();
      }
    };
    draw();
    stream = canvas.captureStream(frameRate);
    timer = window.setInterval(draw, 1000 / frameRate);
    return { stream, cleanup };
  } catch (error) {
    cleanup();
    throw error;
  }
}
