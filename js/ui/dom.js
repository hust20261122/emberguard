// 极简 DOM 工具
export function h(tag, attrs = {}, ...children) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const k in attrs) {
    const v = attrs[k];
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className += (el.className ? ' ' : '') + v;
    else if (k === 'style' && typeof v === 'object') {
      for (const sk in v) {
        if (sk.startsWith('--')) el.style.setProperty(sk, v[sk]);
        else el.style[sk] = v[sk];
      }
    }
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  return el;
}

export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }

// 点击（兼容触屏，避免 300ms 延迟与穿透）
export function tap(el, fn) {
  el.addEventListener('click', (e) => { e.stopPropagation(); fn(e); });
  return el;
}

const _imgCache = new Map();
export function canvasImg(key, factory, cls = '') {
  let url = _imgCache.get(key);
  if (!url) {
    url = factory().toDataURL();
    _imgCache.set(key, url);
  }
  return h('img.' + (cls || 'cimg'), { src: url, alt: '', draggable: 'false' });
}
export function canvasUrl(key, factory) {
  let url = _imgCache.get(key);
  if (!url) { url = factory().toDataURL(); _imgCache.set(key, url); }
  return url;
}
