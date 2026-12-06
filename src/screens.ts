// Behaviour of the HTML shown on the two screens.
import { playSound, isMuted, setMuted } from './sound';

export function initScreens() {
  // Small clicks for the rest of the on-screen UI. Dock apps and window buttons get
  // their sounds in windows.js.
  document.querySelectorAll('.dock i:not([data-app]), .menubar .mb-l > *').forEach((el) => {
    el.addEventListener('click', () => playSound('tick'));
  });

  // Sound on / off (remembered between visits).
  const mute = document.querySelector<HTMLButtonElement>('#mute');
  const showMute = (): void => {
    if (!mute) return;
    mute.setAttribute('aria-pressed', String(isMuted()));
    mute.title = isMuted() ? 'Sound off — click to turn on' : 'Sound on — click to mute';
  };
  mute?.addEventListener('click', (e) => {
    e.stopPropagation();
    setMuted(!isMuted());
    showMute();
    playSound('tick');
  });
  if (mute) showMute();

  // Menu bar clocks.
  const tick = () => {
    const d = new Date();
    const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const day = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).replace(',', '');
    document.querySelectorAll('.clock').forEach((el) => { el.textContent = `${day}  ${time}`; });
    document.querySelectorAll('.clock-short').forEach((el) => { el.textContent = time; });
  };
  tick();
  setInterval(tick, 15000);
}
