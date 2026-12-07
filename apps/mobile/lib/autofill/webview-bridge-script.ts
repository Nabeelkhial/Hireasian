import type { FieldAssignment } from "./types";

/**
 * Audited JS injected into the ATS WebView.
 * Hard rules encoded in static assertions in *.test.ts:
 * - never touch document.cookie / localStorage / sessionStorage
 * - never call form.submit() or click Submit / Apply / Next / Review
 * - use native value setters + input/change/blur for controlled frameworks
 */

export function buildScanFieldsScript(): string {
  return `(function(){
  try {
    var CONFIRM_RE = /application (sent|submitted)|thank you for applying|we've received your application|we have received your application/i;
    var CAPTCHA_RE = /recaptcha|hcaptcha|turnstile|arkose|captcha/i;
    var root = document.querySelector('[role="dialog"]') ||
      document.querySelector('[data-test-modal-id]') ||
      document.querySelector('.jobs-easy-apply-modal') ||
      document.body;
    var fields = [];
    var nodes = root.querySelectorAll('input, textarea, select');
    var idx = 0;
    function labelFor(el) {
      if (!el) return '';
      var id = el.getAttribute('id');
      if (id) {
        var byFor = document.querySelector('label[for=\"' + id.replace(/\"/g, '\\\\\"') + '\"]');
        if (byFor && byFor.textContent) return byFor.textContent.trim();
      }
      var wrap = el.closest('label');
      if (wrap && wrap.textContent) return wrap.textContent.trim();
      var labelled = el.getAttribute('aria-labelledby');
      if (labelled) {
        var bits = labelled.split(/\\s+/).map(function(lid){
          var n = document.getElementById(lid);
          return n && n.textContent ? n.textContent.trim() : '';
        }).filter(Boolean);
        if (bits.length) return bits.join(' ');
      }
      var aria = el.getAttribute('aria-label');
      if (aria) return aria.trim();
      var group = el.closest('fieldset, [role=\"group\"], [role=\"radiogroup\"], [data-test-form-element]');
      if (group) {
        var legend = group.querySelector('legend, [data-test-form-element-label], h3, h4, .fb-dash-form-element__label');
        if (legend && legend.textContent) return legend.textContent.trim();
      }
      var ph = el.getAttribute('placeholder');
      if (ph) return ph.trim();
      var ac = el.getAttribute('autocomplete') || '';
      var name = el.getAttribute('name') || '';
      return (ac + ' ' + name).trim();
    }
    function isVisible(el) {
      if (!el) return false;
      var style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      var r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }
    nodes.forEach(function(el){
      if (!isVisible(el)) return;
      var type = (el.getAttribute('type') || el.tagName || '').toLowerCase();
      if (type === 'password' || type === 'hidden' || type === 'submit' || type === 'button' || type === 'image' || type === 'reset') return;
      var fid = 'ha-' + (idx++);
      el.setAttribute('data-ha-field-id', fid);
      var options = [];
      if (el.tagName === 'SELECT') {
        Array.prototype.forEach.call(el.options || [], function(opt){
          if (opt && opt.text) options.push(String(opt.text).trim());
        });
      } else if (type === 'radio' || type === 'checkbox') {
        var name = el.getAttribute('name');
        if (name) {
          root.querySelectorAll('input[type=\"' + type + '\"][name=\"' + name + '\"]').forEach(function(sib){
            var lab = labelFor(sib);
            if (lab) options.push(lab);
          });
        }
      }
      fields.push({
        fieldId: fid,
        tagName: el.tagName.toLowerCase(),
        inputType: type || el.tagName.toLowerCase(),
        label: labelFor(el),
        currentValue: el.value || '',
        required: !!(el.required || el.getAttribute('aria-required') === 'true'),
        options: options
      });
    });
    var captchaDetected = !!document.querySelector('iframe[src*=\"recaptcha\"], iframe[src*=\"hcaptcha\"], iframe[src*=\"turnstile\"], iframe[src*=\"arkose\"], .g-recaptcha, [data-sitekey]');
    if (!captchaDetected) {
      var bodyText = (document.body && document.body.innerText) || '';
      captchaDetected = CAPTCHA_RE.test(bodyText.slice(0, 4000));
    }
    var confirmationDetected = false;
    var confirmationText = '';
    var scanText = ((root && root.innerText) || (document.body && document.body.innerText) || '').slice(0, 6000);
    var m = scanText.match(CONFIRM_RE);
    if (m) {
      confirmationDetected = true;
      confirmationText = m[0];
    }
    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'SCAN_FIELDS_RESULT',
      fields: fields,
      captchaDetected: captchaDetected,
      confirmationDetected: confirmationDetected,
      confirmationText: confirmationText
    }));
  } catch (err) {
    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'SCAN_FIELDS_RESULT',
      fields: [],
      captchaDetected: false,
      confirmationDetected: false,
      error: String(err && err.message || err)
    }));
  }
})();true;`;
}

export function buildFillFieldsScript(
  assignments: Array<Pick<FieldAssignment, "fieldId" | "value" | "inputType" | "status">>,
): string {
  const payload = JSON.stringify(
    assignments
      .filter((a) => a.status === "ready" || a.status === "needs_user_input")
      .map((a) => ({
        fieldId: a.fieldId,
        value: a.status === "ready" ? a.value : null,
        inputType: a.inputType,
        status: a.status,
      })),
  );
  return `(function(){
  try {
    var items = ${payload};
    var filled = 0, skipped = 0, needsInput = 0, errors = [];
    function setNativeValue(el, val) {
      var proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype
        : el.tagName === 'SELECT' ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
      var desc = Object.getOwnPropertyDescriptor(proto, 'value');
      if (desc && desc.set) desc.set.call(el, val);
      else el.value = val;
      el.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      el.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
      el.dispatchEvent(new Event('blur', { bubbles: true }));
    }
    function highlight(el, kind) {
      el.style.outline = kind === 'filled' ? '2px solid #10B981' : '2px solid #F59E0B';
      el.style.outlineOffset = '2px';
    }
    function matchOption(el, wanted) {
      var w = String(wanted || '').trim().toLowerCase();
      if (!w) return false;
      if (el.tagName === 'SELECT') {
        var opts = el.options || [];
        for (var i = 0; i < opts.length; i++) {
          var t = String(opts[i].text || '').trim().toLowerCase();
          var v = String(opts[i].value || '').trim().toLowerCase();
          if (t === w || v === w || t.indexOf(w) >= 0) {
            setNativeValue(el, opts[i].value);
            return true;
          }
        }
        return false;
      }
      var type = (el.getAttribute('type') || '').toLowerCase();
      if (type === 'radio' || type === 'checkbox') {
        var name = el.getAttribute('name');
        var group = name ? document.querySelectorAll('input[type=\"' + type + '\"][name=\"' + name + '\"]') : [el];
        for (var j = 0; j < group.length; j++) {
          var sib = group[j];
          var lab = '';
          var id = sib.getAttribute('id');
          if (id) {
            var lf = document.querySelector('label[for=\"' + id + '\"]');
            if (lf) lab = lf.textContent || '';
          }
          if (!lab) {
            var wrap = sib.closest('label');
            if (wrap) lab = wrap.textContent || '';
          }
          if (String(lab).trim().toLowerCase().indexOf(w) >= 0 || String(sib.value || '').toLowerCase() === w) {
            sib.checked = true;
            sib.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
            sib.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
            return true;
          }
        }
        return false;
      }
      if (el.getAttribute('role') === 'combobox') return false;
      setNativeValue(el, wanted);
      return true;
    }
    items.forEach(function(item){
      var el = document.querySelector('[data-ha-field-id=\"' + item.fieldId + '\"]');
      if (!el) { skipped++; return; }
      if (item.status === 'needs_user_input') {
        highlight(el, 'need');
        needsInput++;
        return;
      }
      if (item.value == null) { skipped++; return; }
      var type = (item.inputType || '').toLowerCase();
      if (type === 'password' || type === 'hidden' || type === 'submit' || type === 'button') {
        skipped++;
        return;
      }
      if (el.getAttribute('role') === 'combobox') {
        skipped++;
        errors.push('skipped_complex:' + item.fieldId);
        highlight(el, 'need');
        return;
      }
      var ok = matchOption(el, item.value);
      if (ok) {
        highlight(el, 'filled');
        filled++;
      } else {
        skipped++;
        errors.push('skipped_complex:' + item.fieldId);
        highlight(el, 'need');
      }
    });
    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'FILL_FIELDS_RESULT',
      filled: filled,
      skipped: skipped,
      needsInput: needsInput,
      errors: errors
    }));
  } catch (err) {
    window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'FILL_FIELDS_RESULT',
      filled: 0,
      skipped: 0,
      needsInput: 0,
      errors: [String(err && err.message || err)]
    }));
  }
})();true;`;
}

/** Static audit helpers for tests */
export const BRIDGE_FORBIDDEN_TOKENS = [
  "document.cookie",
  "localStorage",
  "sessionStorage",
  ".submit()",
  "form.submit",
] as const;

export const BRIDGE_REQUIRED_FILL_TOKENS = [
  "getOwnPropertyDescriptor",
  "HTMLInputElement.prototype",
  "HTMLTextAreaElement.prototype",
  "HTMLSelectElement.prototype",
  "new Event('input'",
  "new Event('change'",
  "new Event('blur'",
] as const;
