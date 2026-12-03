'use strict';
// Existing v1.3.12 settings remain backward-compatible.
const defaults = { thin: 3, thick: 6, color: '#ffffff', opacity: 96, thumb: 'circle', compact: true, compactPrimaryAction: 'fullscreen', idleThumbSize: 12, thumbSize: 20, language: 'auto', hideUi: false, previewMode: 'auto', hoverControls: true, rememberVolume: true };
const keys = Object.keys(defaults);
const thumbSizeKeys = ['idleThumbSize', 'thumbSize'];
const i18n = globalThis.IGSeekI18n;
const previewBox = document.querySelector('.preview-box');
const previewTrack = previewBox.querySelector('.preview-track');
const previewSeek = document.getElementById('preview-seek');
const previewCurrentTime = document.getElementById('preview-current-time');
const previewHoverTime = document.getElementById('preview-hover-time');
const previewOrientations = document.querySelectorAll('input[name="preview-orientation"]');
const compactPrimaryField = document.getElementById('compact-primary-field');
const previewCompactEnd = previewBox.querySelector('.preview-compact-end');
const previewMore = document.getElementById('preview-more');
const previewActions = document.getElementById('preview-actions');
const previewActionIcons = previewActions.querySelectorAll('[data-preview-action]');
const previewPrimary = document.getElementById('preview-primary');
const previewPrimaryUse = document.getElementById('preview-primary-use');
const previewMin = Number(previewSeek.min);
const previewMax = Number(previewSeek.max);
const previewPrimaryLabels = {
  fullscreen: 'compactPrimaryFullscreen',
  pip: 'compactPrimaryPip',
  screenshot: 'screenshot',
  peopleTags: 'peopleTags'
};
let values = { ...defaults };
let previewPointerTime = null;
let previewActionsOpenedByHover = false;
let previewActionsCloseTimer;
let ignorePreviewActionHover = false;

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}
function sanitizeSetting(key, value) {
  switch (key) {
    case 'thin': return Math.round(clampNumber(value, 2, 10, defaults.thin));
    case 'thick': return Math.round(clampNumber(value, 4, 16, defaults.thick));
    case 'idleThumbSize':
    case 'thumbSize': return Math.round(clampNumber(value, 6, 26, defaults[key]));
    case 'opacity': return Math.round(clampNumber(value, 30, 100, defaults.opacity));
    case 'color': return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : defaults.color;
    case 'thumb': return value === 'none' || value === 'circle' ? value : defaults.thumb;
    case 'compact': return value !== false;
    case 'compactPrimaryAction':
      return ['fullscreen', 'pip', 'screenshot', 'peopleTags'].includes(value)
        ? value : defaults.compactPrimaryAction;
    case 'hideUi': return value === true;
    case 'hoverControls': return value !== false;
    case 'rememberVolume': return value !== false;
    case 'previewMode': return ['auto','time','off'].includes(value) ? value : 'auto';
    case 'language': return i18n.languages.includes(value) ? value : 'auto';
    default: return defaults[key];
  }
}
function applyLanguage() {
  const locale = values.language;
  document.documentElement.lang = i18n.resolve(locale);
  document.title = i18n.t('popupTitle', locale);
  for (const element of document.querySelectorAll('[data-i18n]')) {
    element.textContent = i18n.t(element.dataset.i18n, locale);
  }
  previewSeek.setAttribute('aria-label', i18n.t('seekPosition', locale));
}
function formatPreviewTime(time) {
  const seconds = Math.floor(time);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
function renderPreviewPosition() {
  const current = previewSeek.valueAsNumber;
  const position = previewPointerTime ?? current;
  const percentage = time => `${(time - previewMin) / (previewMax - previewMin) * 100}%`;
  const timeRange = `${formatPreviewTime(current)} / ${formatPreviewTime(previewMax)}`;
  const hoverTime = formatPreviewTime(position);
  previewBox.style.setProperty('--preview-progress', percentage(current));
  previewBox.style.setProperty('--preview-position', percentage(position));
  previewBox.toggleAttribute('data-previewing', previewPointerTime !== null || previewSeek.matches(':focus-visible'));
  if (previewCurrentTime.textContent !== timeRange) previewCurrentTime.textContent = timeRange;
  if (previewHoverTime.textContent !== hoverTime) previewHoverTime.textContent = hoverTime;
  if (previewSeek.getAttribute('aria-valuetext') !== timeRange) previewSeek.setAttribute('aria-valuetext', timeRange);
}
function updatePreviewPointer(event) {
  const bounds = previewTrack.getBoundingClientRect();
  if (!bounds.width) return;
  const fraction = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
  previewPointerTime = previewMin + fraction * (previewMax - previewMin);
  renderPreviewPosition();
}
function clearPreviewPointer() {
  previewPointerTime = null;
  renderPreviewPosition();
}
function updatePreviewMoreLabel() {
  const key = previewBox.hasAttribute('data-actions-open') ? 'hidePlayerActions' : 'showPlayerActions';
  const label = i18n.t(key, values.language);
  previewMore.title = label;
  previewMore.setAttribute('aria-label', label);
}
function setPreviewActionsOpen(open, byHover = false) {
  clearTimeout(previewActionsCloseTimer);
  previewActionsOpenedByHover = byHover;
  previewBox.toggleAttribute('data-actions-open', open);
  previewActions.inert = !open;
  previewMore.setAttribute('aria-expanded', String(open));
  updatePreviewMoreLabel();
}
function schedulePreviewActionsClose() {
  if (!previewActionsOpenedByHover) return;
  clearTimeout(previewActionsCloseTimer);
  previewActionsCloseTimer = setTimeout(() => {
    if (!previewCompactEnd.matches(':hover') && !previewMore.matches(':focus-visible')) {
      setPreviewActionsOpen(false);
    }
  }, 160);
}
function setPreviewOrientation(orientation) {
  previewBox.dataset.orientation = orientation;
  compactPrimaryField.hidden = orientation !== 'portrait';
  ignorePreviewActionHover = false;
  setPreviewActionsOpen(false);
  clearPreviewPointer();
}
function render() {
  for (const key of ['thin', 'thick', 'opacity', ...thumbSizeKeys]) {
    const output = document.getElementById(`${key}-value`);
    output.textContent = values[key] + (key === 'opacity' ? '%' : 'px');
  }
  const previewStyle = previewBox.style;
  previewStyle.setProperty('--preview-color', values.color);
  previewStyle.setProperty('--preview-thin', `${values.thin}px`);
  previewStyle.setProperty('--preview-thick', `${Math.max(values.thin, values.thick)}px`);
  previewStyle.setProperty('--preview-idle-thumb-size', `${values.idleThumbSize}px`);
  previewStyle.setProperty('--preview-hover-thumb-size', `${values.thumbSize}px`);
  previewStyle.setProperty('--preview-alpha', String(values.opacity / 100));
  previewBox.dataset.previewMode = values.previewMode;
  const primary = values.compactPrimaryAction;
  const primaryLabel = i18n.t(previewPrimaryLabels[primary], values.language);
  for (const action of previewActionIcons) {
    action.hidden = action.dataset.previewAction === primary;
  }
  previewPrimaryUse.setAttribute('href', `#preview-icon-${primary}`);
  previewPrimary.title = primaryLabel;
  previewPrimary.setAttribute('role', 'img');
  previewPrimary.setAttribute('aria-label', primaryLabel);
  updatePreviewMoreLabel();
  renderPreviewPosition();
  const thumbHidden = values.thumb === 'none';
  document.getElementById('preview-thumb').classList.toggle('is-hidden', thumbHidden);
  for (const key of thumbSizeKeys) {
    document.getElementById(`${key}-field`).classList.toggle('disabled-field', thumbHidden);
    document.getElementById(key).disabled = thumbHidden;
  }
}
function setInputs() {
  for (const key of keys) {
    const input = document.getElementById(key);
    if (!input) continue;
    if (input.type === 'checkbox') input.checked = values[key];
    else input.value = String(values[key]);
  }
  applyLanguage();
  render();
}

for (const event of ['pointerenter', 'pointermove', 'pointerdown']) {
  previewSeek.addEventListener(event, updatePreviewPointer);
}
for (const event of ['pointerleave', 'pointercancel', 'keydown']) {
  previewSeek.addEventListener(event, clearPreviewPointer);
}
previewSeek.addEventListener('pointerup', event => {
  if (event.pointerType === 'touch') clearPreviewPointer();
});
for (const event of ['input', 'focus', 'blur']) {
  previewSeek.addEventListener(event, renderPreviewPosition);
}
for (const option of previewOrientations) {
  option.addEventListener('change', () => {
    if (option.checked) setPreviewOrientation(option.value);
  });
}
previewMore.addEventListener('pointerenter', event => {
  if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
  if (!ignorePreviewActionHover && !previewBox.hasAttribute('data-actions-open')) {
    setPreviewActionsOpen(true, true);
  }
});
previewCompactEnd.addEventListener('pointerenter', () => clearTimeout(previewActionsCloseTimer));
previewCompactEnd.addEventListener('pointerleave', () => {
  ignorePreviewActionHover = false;
  schedulePreviewActionsClose();
});
previewMore.addEventListener('focusout', schedulePreviewActionsClose);
previewMore.addEventListener('click', () => {
  const open = !previewBox.hasAttribute('data-actions-open');
  ignorePreviewActionHover = !open && previewCompactEnd.matches(':hover');
  setPreviewActionsOpen(open);
});
previewMore.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !previewBox.hasAttribute('data-actions-open')) return;
  event.preventDefault();
  event.stopPropagation();
  ignorePreviewActionHover = previewCompactEnd.matches(':hover');
  setPreviewActionsOpen(false);
});
setPreviewOrientation([...previewOrientations].find(option => option.checked)?.value ?? 'landscape');
applyLanguage();
render();

chrome.storage.local.get(defaults, stored => {
  if (chrome.runtime.lastError) return;
  for (const key of keys) values[key] = sanitizeSetting(key, stored[key]);
  setInputs();
});
for (const key of keys) {
  const input = document.getElementById(key);
  if (!input) continue;
  const eventType = input.type === 'checkbox' || input.tagName === 'SELECT' ? 'change' : 'input';
  input.addEventListener(eventType, () => {
    const value = sanitizeSetting(key, input.type === 'checkbox' ? input.checked : input.value);
    values[key] = value;
    chrome.storage.local.set({ [key]: value });
    if (key === 'language') applyLanguage();
    render();
  });
}
// Reflect edits from other popups/windows without overwriting untouched settings.
chrome.storage.onChanged?.addListener((changes, area) => {
  if (area !== 'local') return;
  let changed = false;
  for (const key of keys) {
    if (changes[key]) {
      const updated = sanitizeSetting(key, changes[key].newValue);
      if (values[key] !== updated) { values[key] = updated; changed = true; }
    }
  }
  if (changed) setInputs();
});
