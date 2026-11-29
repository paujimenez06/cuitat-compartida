/**
 * The "tic-tic" of a sound traffic light (accessible pedestrian signal), synthesised with Web Audio:
 * no audio files. Browsers only allow sound after the player has clicked, which always happens in a game.
 */
let context: AudioContext | null = null;

export function chirp(volume = 0.05): void {
  try {
    const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    context ??= new AudioCtor();
    if (context.state === 'suspended') void context.resume();
    const start = context.currentTime + 0.02;
    // Four short high ticks, like the crossing signal in Spanish cities.
    for (let i = 0; i < 4; i++) {
      const at = start + i * 0.16;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2300, at);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(volume, at + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
      osc.connect(gain).connect(context.destination);
      osc.start(at);
      osc.stop(at + 0.06);
    }
  } catch {
    // No audio available (tests, locked-down browsers): the light still works visually.
  }
}
