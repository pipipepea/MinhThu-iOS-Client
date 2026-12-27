(() => {
  const panel = document.getElementById('settings-panel');
  let prefs = {};
  try { prefs = JSON.parse(localStorage.getItem('mt-launcher-ui') || '{}') || {}; } catch (_) {}
  const appearance = document.getElementById('appearance');
  const large = document.getElementById('large-type');
  const motion = document.getElementById('less-motion');
  appearance.value = prefs.appearance === 'light' ? 'light' : 'dark';
  large.checked = !!prefs.large; motion.checked = !!prefs.motion;
  function apply() {
    document.body.dataset.appearance = appearance.value;
    document.body.classList.toggle('large-type', large.checked);
    document.body.classList.toggle('less-motion', motion.checked);
    try { localStorage.setItem('mt-launcher-ui', JSON.stringify({appearance: appearance.value, large: large.checked, motion: motion.checked})); } catch (_) {}
  }
  [appearance, large, motion].forEach(el => el.addEventListener('change', apply));
  document.getElementById('open-settings').onclick = () => panel.showModal();
  document.getElementById('close-settings').onclick = () => panel.close();
  document.querySelectorAll('[data-launch]').forEach(button => button.addEventListener('click', () => {
    if (panel.open) panel.close();
    document.getElementById(button.dataset.launch)?.click();
  }));
  apply();
})();
