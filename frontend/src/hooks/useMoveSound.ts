import { useCallback, useContext } from "react";
import { SettingsContext } from "../state/SettingsContext";

let audioContext: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

export default function useMoveSound() {
  const { settings } = useContext(SettingsContext);

  return useCallback(() => {
    if (!settings.reviewSound) return;

    const AudioContextClass =
      window.AudioContext ||
      (
        window as Window & {
          webkitAudioContext?: typeof AudioContext;
        }
      ).webkitAudioContext;
    if (!AudioContextClass) return;

    const context =
      audioContext ?? new AudioContextClass({ latencyHint: "interactive" });
    audioContext = context;

    if (context.state === "suspended") {
      void context.resume();
    }

    if (!noiseBuffer) {
      const sampleCount = Math.floor(context.sampleRate * 0.035);
      const buffer = context.createBuffer(1, sampleCount, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i += 1) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
      }
      noiseBuffer = buffer;
    }

    const now = context.currentTime;
    const output = context.createGain();
    output.gain.setValueAtTime(0.0001, now);
    output.gain.exponentialRampToValueAtTime(0.12, now + 0.004);
    output.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    output.connect(context.destination);

    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1300, now);
    filter.Q.setValueAtTime(1.8, now);
    filter.connect(output);

    const noise = context.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.connect(filter);
    noise.start(now);
    noise.stop(now + 0.055);

    const knock = context.createOscillator();
    const knockGain = context.createGain();
    knock.type = "triangle";
    knock.frequency.setValueAtTime(220, now);
    knock.frequency.exponentialRampToValueAtTime(90, now + 0.045);
    knockGain.gain.setValueAtTime(0.0001, now);
    knockGain.gain.exponentialRampToValueAtTime(0.05, now + 0.003);
    knockGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    knock.connect(knockGain);
    knockGain.connect(output);
    knock.start(now);
    knock.stop(now + 0.05);
  }, [settings.reviewSound]);
}
