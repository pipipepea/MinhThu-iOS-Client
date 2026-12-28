(() => {
  const panel = document.getElementById('settings-panel');
  const menu = document.getElementById('open-settings');
  menu.textContent = '☰';
  menu.setAttribute('aria-label', 'Menu và cài đặt');
  menu.setAttribute('aria-haspopup', 'dialog');
  const actions = document.createElement('div');
  actions.className = 'settings-actions';
  for (const [id, title] of [['btn-hdr-qr', 'Quét QR kết nối'], ['btn-hdr-add', 'Thêm máy tính'], ['btn-refresh-all', 'Dò lại máy tính'], ['btn-hdr-about', 'Thông tin ứng dụng']]) {
    const button = document.getElementById(id);
    if (!button) continue;
    button.textContent = title;
    button.className = 'settings-action';
    button.addEventListener('click', () => panel.close());
    actions.append(button);
  }
  panel.insertBefore(actions, panel.children[1]);
  const hardware = document.querySelector('.hw-bar');
  if (hardware) {
    const section = document.createElement('section');
    section.className = 'settings-hardware';
    const title = document.createElement('h3');
    title.textContent = 'Kiểm tra phần cứng';
    section.append(title, hardware);
    panel.append(section);
    for (const [id, text] of [['btn-test-haptic','Thử rung'], ['btn-test-motion','Cảm biến'], ['btn-test-speech','Mic tiếng Việt'], ['btn-open-standby-offline','Màn hình chờ']]) {
      const button = document.getElementById(id);
      if (button) button.textContent = text;
    }
  }
  const auto = document.querySelector('.hdr-row-2');
  if (auto) panel.append(auto);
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
