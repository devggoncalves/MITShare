import { QUALITY_PRESETS, QualityPresetId } from "@mitshare/shared";

export async function captureSource(
  sourceId: string,
  quality: QualityPresetId,
  includeAudio: boolean,
): Promise<MediaStream> {
  const preset = QUALITY_PRESETS[quality];

  // Electron/Chromium desktop capture constraints
  const video = {
    mandatory: {
      chromeMediaSource: "desktop",
      chromeMediaSourceId: sourceId,
      maxWidth: preset.width,
      maxHeight: preset.height,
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

  return navigator.mediaDevices.getUserMedia({
    audio,
    video,
  });
}
