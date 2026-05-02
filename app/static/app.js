/* ─────────────────────────────────────────
   snip. — URL Shortener Frontend
───────────────────────────────────────── */

const HISTORY_KEY = 'snip_history';
const MAX_HISTORY = 8;

/* ── DOM refs ── */
const urlInput    = document.getElementById('url-input');
const shortenBtn  = document.getElementById('shorten-btn');
const inputError  = document.getElementById('input-error');
const resultBox   = document.getElementById('result');
const resultLink  = document.getElementById('result-link');
const resultOrig  = document.getElementById('result-original');
const copyBtn     = document.getElementById('copy-btn');
const histSection = document.getElementById('history-section');
const histList    = document.getElementById('history-list');
const clearBtn    = document.getElementById('clear-history');

/* ── Init ── */
renderHistory();

urlInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') handleShorten();
});
shortenBtn.addEventListener('click', handleShorten);
copyBtn.addEventListener('click', () => copyToClipboard(resultLink.href, copyBtn));
clearBtn.addEventListener('click', clearHistory);

/* ── Main action ── */
async function handleShorten() {
  const url = urlInput.value.trim();

  // Validate
  if (!url || !isValidUrl(url)) {
    showError(true);
    urlInput.focus();
    return;
  }
  showError(false);

  setLoading(true);

  try {
    const data = await shortenUrl(url);
    showResult(data.short_url, url);
    saveToHistory(data.code, data.short_url, url);
  } catch (err) {
    showError(true, err.message || 'Something went wrong. Try again.');
  } finally {
    setLoading(false);
  }
}

/* ── API call ── */
async function shortenUrl(url) {
  const response = await fetch('/shorten', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.detail || `Server error ${response.status}`);
  }

  return response.json();
  // expects: { code, short_url, original_url }
}

/* ── Result ── */
function showResult(shortUrl, originalUrl) {
  resultLink.href        = shortUrl;
  resultLink.textContent = shortUrl;
  resultOrig.textContent = originalUrl;

  resultBox.classList.remove('hidden');
  resultBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  // reset copy button
  copyBtn.classList.remove('copied');
  copyBtn.querySelector('.copy-text').textContent = 'copy';
}

/* ── Copy to clipboard ── */
async function copyToClipboard(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    btn.classList.add('copied');
    btn.querySelector('.copy-text').textContent = 'copied!';
    setTimeout(() => {
      btn.classList.remove('copied');
      btn.querySelector('.copy-text').textContent = 'copy';
    }, 2000);
  } catch {
    // Fallback for browsers without clipboard API
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity  = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    btn.querySelector('.copy-text').textContent = 'copied!';
    setTimeout(() => {
      btn.querySelector('.copy-text').textContent = 'copy';
    }, 2000);
  }
}

/* ── Loading state ── */
function setLoading(on) {
  shortenBtn.disabled = on;
  shortenBtn.querySelector('.btn-text').classList.toggle('hidden', on);
  shortenBtn.querySelector('.btn-icon').classList.toggle('hidden', on);
  shortenBtn.querySelector('.btn-loader').classList.toggle('hidden', !on);
}

/* ── Error display ── */
function showError(on, msg = 'please enter a valid url') {
  inputError.textContent = msg;
  inputError.classList.toggle('hidden', !on);
  urlInput.parentElement.style.borderColor = on ? 'var(--accent2)' : '';
}

urlInput.addEventListener('input', () => showError(false));

/* ── Validation ── */
function isValidUrl(str) {
  try {
    const u = new URL(str);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

/* ── History (localStorage) ── */
function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
  } catch {
    return [];
  }
}

function saveToHistory(code, shortUrl, originalUrl) {
  let history = getHistory();
  // avoid duplicates
  history = history.filter(item => item.code !== code);
  history.unshift({ code, shortUrl, originalUrl, ts: Date.now() });
  history = history.slice(0, MAX_HISTORY);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  renderHistory();
}

function renderHistory() {
  const history = getHistory();

  if (history.length === 0) {
    histSection.classList.add('hidden');
    return;
  }

  histSection.classList.remove('hidden');
  histList.innerHTML = history.map(item => `
    <li class="history-item">
      <span class="h-code">${item.shortUrl.split('/').pop()}</span>
      <span class="h-url" title="${item.originalUrl}">${item.originalUrl}</span>
      <button class="h-copy" onclick="copyToClipboard('${item.shortUrl}', this)">copy</button>
    </li>
  `).join('');
}

function clearHistory() {
  localStorage.removeItem(HISTORY_KEY);
  renderHistory();
  histSection.classList.add('hidden');
}