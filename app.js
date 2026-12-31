window.level = 1;
try {
  const saved = localStorage.getItem('dino-level');
  if (['0','1','2'].includes(saved)) window.level = Number(saved);
} catch {}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(console.warn);

let installPrompt;
window.addEventListener('beforeinstallprompt', event => {
  if (!document.querySelector('#install')) return;
  event.preventDefault();
  installPrompt = event;
});
document.addEventListener('DOMContentLoaded', () => {
  const buttons = document.querySelectorAll('#levels button');
  function update() {
    buttons.forEach((button,i) => button.setAttribute('aria-pressed', i === window.level));
  }
  update();
  buttons.forEach((button,i) => button.onclick = () => {
    window.level = i;
    try { localStorage.setItem('dino-level', String(i)); } catch {}
    update();
  });
  const install = document.querySelector('#install');
  if (!install) return;
  install.onclick = async () => {
    if (!installPrompt) return document.querySelector('dialog').showModal();
    await installPrompt.prompt();
    installPrompt = null;
  };
  window.addEventListener('appinstalled', () => install.hidden = true);
});

// Navigation ends DOM fullscreen. Request it in the game document on the
// first completed gesture, after any drag, and respect a subsequent exit.
if (/Android/i.test(navigator.userAgent) && document.fullscreenEnabled &&
    !matchMedia('(display-mode: fullscreen)').matches) {
  document.addEventListener('DOMContentLoaded', () => {
    if (document.querySelector('#levels')) return;
    function enterPlay(event) {
      if (!event.isTrusted || !event.isPrimary || event.button !== 0 ||
          event.target.closest('header, a, dialog')) return;
      document.removeEventListener('pointerup', enterPlay, true);
      if (!document.fullscreenElement) {
        // Some Android browsers disallow fullscreen. Keep the game playable.
        document.documentElement.requestFullscreen({navigationUI:'hide'}).catch(() => {});
      }
    }
    document.addEventListener('pointerup', enterPlay, true);
  });
}
