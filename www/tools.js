// The tool chooser follows the current Studio configuration and tab order.
(() => {
  if (window.__MT_OFFLINE_STANDBY__) return;
  const pill = document.querySelector('header .status-pill');
  const box = document.createElement('div');
  box.id = 'pc-tools';
  box.setAttribute('role','dialog');
  box.setAttribute('aria-label','Công cụ điều khiển');
  box.hidden = true;
  box.innerHTML = '<div><button class="dismiss" aria-label="Đóng">×</button><h2></h2><p></p><div class="grid"></div><div class="actions"></div></div>';
  document.body.append(box);
  const grid = box.querySelector('.grid');
  const footer = box.querySelector('.actions');
  const close = ()=>{ box.hidden = true; pill.focus(); };
  box.querySelector('.dismiss').onclick = close;
  box.onclick = e=>{ if (e.target === box) close(); };
  document.addEventListener('keydown',e=>{ if (!box.hidden && e.key==='Escape') close(); });
  function action(parent,label,run,active=false) {
    const b = document.createElement('button');
    b.textContent = label;
    b.classList.toggle('selected',active);
    b.onclick = ()=>{ close(); run(); };
    parent.append(b);
    return b;
  }
  const pc = MTNetwork.parse(window.__MT_PC_ORIGIN__);
  function refresh() {
    if (box.hidden) return;
    box.querySelector('p').textContent = [pc.kind,pc.origin,document.getElementById('ping-badge').textContent,
      window.pcChannel || 'Đang nối'].join(' · ');
  }
  new MutationObserver(refresh).observe(pill,{childList:true,subtree:true});
  function open() {
    grid.replaceChildren();
    footer.replaceChildren();
    box.querySelector('h2').textContent = window.__MT_PC_NAME__ || pc.host;
    for (const tab of document.querySelectorAll('.tab-bar .tab-btn')) {
      if (tab.hidden || tab.disabled || tab.style.display==='none') continue;
      const button = action(grid,tab.textContent.trim(),()=>tab.click(),tab.classList.contains('active'));
      const icon = tab.querySelector('svg');
      if (icon) button.prepend(icon.cloneNode(true));
    }
    for (const [id,label] of [['btn-phone-upload','Ảnh và tệp'],['btn-header-voice','Giọng nói'],['btn-header-standby','Màn hình chờ']]) {
      const source = document.getElementById(id);
      if (source && !source.hidden && !source.disabled) action(grid,label,()=>source.click());
    }
    action(footer,'Kết nối lại',()=>window.dispatchEvent(new Event('mt-reconnect')));
    action(footer,'Đổi máy',window.__MT_RETURN_LAUNCHER__);
    box.hidden = false;
    refresh();
    box.querySelector('.dismiss').focus();
  }
  pill.setAttribute('role','button');
  pill.tabIndex=0;
  pill.setAttribute('aria-label','Mở công cụ và kết nối');
  pill.style.pointerEvents='auto';
  pill.onclick=open;
  pill.onkeydown=e=>{if(e.key==='Enter'||e.key===' ') open();};
})();
