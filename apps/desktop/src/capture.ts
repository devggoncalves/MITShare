import { QUALITY_PRESETS, QualityPresetId } from "@mitshare/shared";

export type CaptureStats = {
  width: number;
  height: number;
  frameRate: number;
};

export async function captureSource(
  sourceId: string,
  quality: QualityPresetId,
  includeAudio: boolean,
): Promise<{ stream: MediaStream; stats: CaptureStats }> {
  const preset = QUALITY_PRESETS[quality];

  // Electron/Chromium desktop capture: pin min+max so it does not silently drop to 720p30.
  const video = {
    mandatory: {
      chromeMediaSource: "desktop",
      chromeMediaSourceId: sourceId,
      minWidth: preset.width,
      maxWidth: preset.width,
      minHeight: preset.height,
      maxHeight: preset.height,
      minFrameRate: preset.maxFramerate,
      maxFrameRate: preset.maxFramerate,
    },
  } as unknown as MediaTrackConstraints;

  const audio = includeAudio
    ? ({
        mandatory: {
          chromeMediaSource: "desktop",
        },
      } as unknown as MediaTrackConstraints)
    : false;

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio, video });
  } catch {
    // Fallback if the display cannot hit exact WxH (scaled displays / multi-monitor).
    const looseVideo = {
      mandatory: {
        chromeMediaSource: "desktop",
        chromeMediaSourceId: sourceId,
        maxWidth: preset.width,
        maxHeight: preset.height,
        maxFrameRate: preset.maxFramerate,
        minFrameRate: Math.min(30, preset.maxFramerate),
      },
    } as unknown as MediaTrackConstraints;
    stream = await navigator.mediaDevices.getUserMedia({ audio, video: looseVideo });
  }

  const [track] = stream.getVideoTracks();
  if (track) {
    track.contentHint = preset.maxFramerate >= 60 ? "motion" : "detail";
    try {
      await track.applyConstraints({
        width: { ideal: preset.width, min: Math.min(1280, preset.width) },
        height: { ideal: preset.height, min: Math.min(720, preset.height) },
        frameRate: { ideal: preset.maxFramerate, min: Math.min(30, preset.maxFramerate) },
      });
    } catch {
      // Some Electron builds reject advanced constraints after desktop capture.
    }
  }

  const settings = track?.getSettings() ?? {};
  const stats: CaptureStats = {
    width: settings.width || preset.width,
    height: settings.height || preset.height,
    frameRate: Math.round(settings.frameRate || preset.maxFramerate),
  };

  return { stream, stats };
}
