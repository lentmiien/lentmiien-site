// Local effects only. Speech is always paired with its visible transcript.
export function sound() {
  let context,
    noise,
    wind,
    voice,
    muted = false,
    lastStep = 0;
  function enable() {
    if (muted || !window.AudioContext) return;
    try {
      if (!context) {
        context = new AudioContext();
        noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        const air = context.createBufferSource();
        air.buffer = noise;
        air.loop = true;
        const filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 410;
        wind = context.createGain();
        wind.gain.value = 0.052;
        air.connect(filter).connect(wind).connect(context.destination);
        air.start();
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
    } catch {
      context = null;
    }
  }
  function stop() {
    voice?.pause();
    voice = null;
  }
  function speak(key) {
    stop();
    if (muted || !key) return;
    voice = new Audio('assets/' + key + '.mp3');
    voice.play().catch(() => {});
  }
  function step() {
    if (!context || muted || context.currentTime - lastStep < 0.32) return;
    const source = context.createBufferSource(),
      filter = context.createBiquadFilter(),
      gain = context.createGain();
    lastStep = context.currentTime;
    source.buffer = noise;
    filter.type = 'lowpass';
    filter.frequency.value = 540 + Math.random() * 300;
    gain.gain.setValueAtTime(0.32, lastStep);
    gain.gain.exponentialRampToValueAtTime(0.001, lastStep + 0.16);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(lastStep, Math.random(), 0.17);
  }
  function mute(value) {
    muted = value;
    if (value) {
      stop();
      context?.suspend().catch(() => {});
    } else enable();
  }
  return { enable, stop, speak, step, mute };
}
