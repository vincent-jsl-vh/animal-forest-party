'use strict';
Store.load();
Voice.init();
Rest.init();

// Browsers only allow sound after a touch.
addEventListener('pointerdown', () => Sfx.unlock(), true);
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('dragstart', e => e.preventDefault());
addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());

let asleep = false;
document.addEventListener('visibilitychange', () => {
  if (document.hidden === asleep) return;
  asleep = document.hidden;
  if (asleep) { Pause.on(); Store.save(); } else { Sfx.unlock(); Pause.off(); }
});
addEventListener('pagehide', () => { if (Voice.supported) speechSynthesis.cancel(); Store.save(); });

Pictures.start().then(() => Game.go('title'));
