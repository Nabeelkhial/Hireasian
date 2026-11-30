// Minimal runtime so canvas screens (.dc.html) open in a normal browser.
// ponytail: full re-render on every setState; fine for a reference prototype,
// not for production. Drag-to-swipe on Discover needs the canvas; buttons work here.
(function () {
  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(p) { this.state = Object.assign({}, this.state, typeof p === 'function' ? p(this.state) : p); if (this._render) this._render(); }
    forceUpdate() { if (this._render) this._render(); }
  }
  window.DCLogic = DCLogic;
  window.DC = window.DC || {};

  function lookup(ctx, path) {
    path = path.trim();
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    if (/^['"].*['"]$/.test(path)) return path.slice(1, -1);
    let v = ctx;
    for (const part of path.split('.')) { if (v == null) return undefined; v = v[part]; }
    return v;
  }
  const WHOLE = /^\s*\{\{([^}]+)\}\}\s*$/;
  function interp(str, ctx) {
    const m = str.match(WHOLE);
    if (m) return lookup(ctx, m[1]);
    return str.replace(/\{\{([^}]+)\}\}/g, (_, p) => { const v = lookup(ctx, p); return v == null ? '' : v; });
  }
  const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

  function walk(node, ctx, out) {
    if (node.nodeType === 3) { out.push(document.createTextNode(node.data.includes('{{') ? String(interp(node.data, ctx) ?? '') : node.data)); return; }
    if (node.nodeType !== 1) return;
    const tag = node.tagName.toLowerCase();
    if (tag === 'template' && node.hasAttribute('data-if')) {
      if (interp(node.getAttribute('data-if'), ctx)) node.content.childNodes.forEach((c) => walk(c, ctx, out));
      return;
    }
    if (tag === 'template' && node.hasAttribute('data-for')) {
      const list = interp(node.getAttribute('data-for'), ctx) || [];
      const as = node.getAttribute('as') || 'item';
      list.forEach((item, i) => {
        const child = Object.create(ctx); child[as] = item; child.$index = i;
        node.content.childNodes.forEach((c) => walk(c, child, out));
      });
      return;
    }
    if (tag === 'dc-import') { out.push(mountChild(node, ctx)); return; }
    const el = node.cloneNode(false);
    let selectValue;
    for (const a of [...node.attributes]) {
      if (!a.value.includes('{{')) continue;
      const v = interp(a.value, ctx);
      const name = a.name;
      if (name.startsWith('on')) {
        el.removeAttribute(name);
        if (typeof v !== 'function') continue;
        let ev = name.slice(2);
        if (ev === 'change' && (tag === 'input' && el.type !== 'checkbox' || tag === 'textarea')) ev = 'input';
        el.addEventListener(ev, (e) => v(e));
      } else if (name === 'value') {
        el.removeAttribute('value');
        if (tag === 'select') selectValue = v; else el.value = v ?? '';
      } else if (name === 'checked') { el.removeAttribute('checked'); el.checked = !!v; }
      else if (name === 'disabled') { if (v) el.setAttribute('disabled', ''); else el.removeAttribute('disabled'); }
      else el.setAttribute(name, v == null ? '' : v);
    }
    const kids = [];
    node.childNodes.forEach((c) => walk(c, ctx, kids));
    kids.forEach((k) => el.appendChild(k));
    if (selectValue !== undefined) el.value = selectValue;
    out.push(el);
  }

  function mountChild(node, ctx) {
    const name = node.getAttribute('name');
    const def = window.DC[name];
    const holder = document.createElement('div');
    holder.style.display = 'contents';
    if (!def) return holder;
    const props = {};
    for (const a of [...node.attributes]) {
      if (a.name === 'name' || a.name.startsWith('hint-')) continue;
      props[camel(a.name)] = a.value.includes('{{') ? interp(a.value, ctx) : a.value;
    }
    mount(def, props, holder);
    return holder;
  }

  function parse(tplText) {
    // <sc-if>/<sc-for> become <template> so they survive inside <select> and tables
    const t = document.createElement('template');
    t.innerHTML = tplText
      .replace(/<sc-if\s+value=/g, '<template data-if=').replace(/<\/sc-if>/g, '</template>')
      .replace(/<sc-for\s+list=/g, '<template data-for=').replace(/<\/sc-for>/g, '</template>');
    return t.content;
  }

  function mount(def, props, target) {
    const tpl = def.tpl || (def.tpl = parse(def.template));
    const comp = new def.Component(props);
    comp._render = () => {
      const active = document.activeElement && document.activeElement.id;
      const sel = active && document.activeElement.selectionStart;
      const out = [];
      const vals = comp.renderVals() || {};
      tpl.childNodes.forEach((c) => walk(c, vals, out));
      target.replaceChildren(...out);
      if (active) { const el = document.getElementById(active); if (el) { el.focus(); try { el.setSelectionRange(sel, sel); } catch (e) {} } }
    };
    comp._render();
    if (comp.componentDidMount) comp.componentDidMount();
    return comp;
  }

  window.DCMount = function (name, target) { window.DCRoot = mount(window.DC[name], {}, target); };
})();
