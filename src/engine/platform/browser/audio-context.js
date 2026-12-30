export function openAudio(options) {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) throw new Error('Web Audio is unavailable');
  return new Context(options);
}
