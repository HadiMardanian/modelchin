const element = id => document.getElementById(id);
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
let savedTheme;
try { savedTheme = document.cookie.split('; ').find(cookie => cookie.startsWith('subai-theme='))?.slice('subai-theme='.length); } catch { savedTheme = null; }
if (savedTheme !== 'light' && savedTheme !== 'dark') savedTheme = null;
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const label = theme === 'dark' ? 'فعال کردن حالت روشن' : 'فعال کردن حالت تیره';
  element('themeToggle').setAttribute('aria-label', label);
  element('themeToggle').title = label;
}
applyTheme(savedTheme || (systemTheme.matches ? 'dark' : 'light'));
element('themeToggle').addEventListener('click', () => {
  savedTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  try { document.cookie = `subai-theme=${savedTheme}; Max-Age=31536000; Path=/; SameSite=Strict`; } catch {}
  applyTheme(savedTheme);
});
systemTheme.addEventListener('change', event => { if (!savedTheme) applyTheme(event.matches ? 'dark' : 'light'); });
const guideSeenKey = 'subai-guide-seen-v2';
const guideSteps = [
  {
    title: 'کلید API را از سرویس‌تان بگیرید',
    body: 'به صفحه سرویس هوش مصنوعی‌تان بروید و یک کلید تازه بسازید. این کلید مثل رمز عبور است؛ آن را در اختیار دیگران نگذارید.',
    actions: [
      'در صفحه سرویس، بخش کلیدهای API یا API Keys را باز کنید.',
      'یک کلید تازه بسازید و همان لحظه آن را کپی کنید.',
      'نشانی سرویس را هم پیدا کنید؛ این نشانی معمولاً با http یا https شروع می‌شود.',
    ],
    tip: 'کلید را در پیام، عکس یا جای عمومی نفرستید. اگر گم شد، کلید تازه بسازید و کلید قبلی را از کار بیندازید.',
  },
  {
    title: 'برنامه‌ای که استفاده می‌کنید را انتخاب کنید',
    body: 'اگر می‌خواهید مدل‌ها را در OpenCode داشته باشید، OpenCode را انتخاب کنید. برای ChatGPT هم کارت ChatGPT را انتخاب کنید.',
    actions: [
      'کارت OpenCode یا ChatGPT را انتخاب کنید.',
      'روی «انتخاب سرویس» بزنید.',
      'اگر بعداً خواستید در هر دو برنامه استفاده کنید، برای هر کدام یک اتصال جدا بسازید.',
    ],
    tip: 'انتخاب شما فقط مشخص می‌کند اطلاعات در تنظیمات کدام برنامه ذخیره شود.',
  },
  {
    title: 'مشخصات اتصال را وارد کنید',
    body: 'یک سرویس قبلی را انتخاب کنید یا یک سرویس تازه بسازید. اطلاعات را از صفحه همان سرویس کپی کنید و در کادرها بگذارید.',
    actions: [
      'اگر سرویس تازه می‌سازید، یک نام کوتاه و یک نام برای سرویس وارد کنید.',
      'نشانی سرویس و کلید API را وارد کنید. برای ChatGPT فقط همین دو مورد لازم است.',
      'روی «دریافت فهرست مدل‌ها» بزنید تا برنامه ببیند چه مدل‌هایی در دسترس‌اند.',
    ],
    tip: 'نشانی سرویس باید کامل باشد؛ برای نمونه: https://example.com/v1',
  },
  {
    title: 'مدل موردنیازتان را انتخاب کنید',
    body: 'برنامه مدل‌هایی را که سرویس‌تان در اختیار شما می‌گذارد نشان می‌دهد.',
    actions: [
      'برای OpenCode، مدل‌هایی را که می‌خواهید تیک بزنید.',
      'برای ChatGPT، اولین مدل فهرست استفاده می‌شود.',
      'اگر خواستید مطمئن شوید یک مدل کار می‌کند، آن را آزمایش کنید. آزمایش ممکن است کمی از اعتبار سرویس شما را مصرف کند.',
    ],
    tip: 'دیده‌شدن مدل در فهرست به این معنی نیست که حتماً کار می‌کند.',
  },
  {
    title: 'ذخیره کنید و برنامه را دوباره باز کنید',
    body: 'با زدن دکمه ذخیره، اطلاعات در تنظیمات OpenCode یا ChatGPT ثبت می‌شود. برنامه از تنظیمات قبلی هم نسخه پشتیبان می‌گیرد.',
    actions: [
      'روی «ذخیره برای OpenCode» یا «ذخیره برای ChatGPT» بزنید.',
      'بعد از دیدن پیام موفقیت، برنامه‌ای را که انتخاب کرده‌اید ببندید و دوباره باز کنید.',
      'اگر اتصال برقرار نشد، نشانی سرویس و کلید API را بررسی کنید و دوباره مدل‌ها را دریافت کنید.',
    ],
    tip: 'هر زمان خواستید این راهنما را دوباره ببینید، روی دکمه «راهنما» در بالای صفحه بزنید.',
  },
];
let guideStep = 0;
const formatGuideNumber = value => value.toLocaleString('fa-IR');
function guideWasSeen() {
  try { return localStorage.getItem(guideSeenKey) === '1'; }
  catch { return false; }
}
function rememberGuideSeen() {
  try { localStorage.setItem(guideSeenKey, '1'); }
  catch {}
}
function renderGuide() {
  const step = guideSteps[guideStep];
  element('guideStepCount').textContent = `مرحله ${formatGuideNumber(guideStep + 1)} از ${formatGuideNumber(guideSteps.length)}`;
  element('guideTitle').textContent = step.title;
  element('guideBody').textContent = step.body;
  element('guideTip').textContent = step.tip;
  element('guideActions').replaceChildren(...step.actions.map(text => {
    const item = document.createElement('li');
    const bullet = document.createElement('span');
    const content = document.createElement('span');
    bullet.className = 'guide-bullet';
    bullet.setAttribute('aria-hidden', 'true');
    content.textContent = text;
    item.append(bullet, content);
    return item;
  }));
  const progress = element('guideProgress');
  progress.replaceChildren(...guideSteps.map((_, index) => {
    const segment = document.createElement('span');
    segment.className = `guide-progress-segment${index < guideStep ? ' is-complete' : ''}${index === guideStep ? ' is-current' : ''}`;
    return segment;
  }));
  progress.setAttribute('aria-valuemax', String(guideSteps.length));
  progress.setAttribute('aria-valuenow', String(guideStep + 1));
  progress.setAttribute('aria-valuetext', `مرحله ${formatGuideNumber(guideStep + 1)} از ${formatGuideNumber(guideSteps.length)}`);
  document.querySelectorAll('[data-guide-art]').forEach(art => { art.hidden = Number(art.dataset.guideArt) !== guideStep; });
  element('previousGuide').disabled = guideStep === 0;
  element('nextGuide').textContent = guideStep === guideSteps.length - 1 ? 'شروع کار' : 'مرحله بعد';
}
function openGuide() {
  guideStep = 0;
  renderGuide();
  const dialog = element('guideDialog');
  if (!dialog.open) dialog.showModal();
}
element('openGuide').addEventListener('click', openGuide);
element('skipGuide').addEventListener('click', () => element('guideDialog').close());
element('previousGuide').addEventListener('click', () => { if (guideStep > 0) { guideStep--; renderGuide(); } });
element('nextGuide').addEventListener('click', () => {
  if (guideStep === guideSteps.length - 1) { element('guideDialog').close(); return; }
  guideStep++;
  renderGuide();
});
element('guideDialog').addEventListener('close', () => {
  rememberGuideSeen();
  if (document.activeElement === document.body) element('openGuide').focus();
});
let currentRevision = '';
let loadedCredentials = '';
let checking = false;
let firstModel = '';
let activeProvider = null;
let editingProvider = null;
let providerRequest = 0;
let modelRequest = 0;
let statusRequest = 0;
let sharedRequest = 0;
let providerPage = 0;
let modelPage = 0;
function modelIcon(modelId) {
  const name = modelId.toLowerCase().split('/').pop();
  const brands = [
    [/^(gpt|chatgpt|o1|o3|o4|codex)(?:[-_.]|$)/, 'openai'],
    [/^claude(?:[-_.]|$)/, 'claude'],
    [/^gemini(?:[-_.]|$)/, 'gemini'],
    [/^(llama|meta-llama)(?:[-_.]|$)/, 'meta'],
    [/^(mistral|mixtral|codestral|ministral)(?:[-_.]|$)/, 'mistral'],
    [/^deepseek(?:[-_.]|$)/, 'deepseek'],
    [/^qwen(?:[-_.0-9]|$)/, 'qwen'],
    [/^grok(?:[-_.0-9]|$)/, 'xai'],
    [/^glm(?:[-_.0-9]|$)/, 'zai'],
    [/^kimi(?:[-_.0-9]|$)/, 'kimi'],
    [/^minimax(?:[-_.0-9]|$)/, 'minimax'],
  ];
  return brands.find(([pattern]) => pattern.test(name))?.[1] || 'model';
}
function showStep(step) {
  const steps = ['targetStep', 'chooseStep', 'detailsStep', 'modelsStep'];
  const current = steps.findIndex(id => !element(id).hidden);
  const next = steps.indexOf(step);
  for (const id of steps) element(id).hidden = id !== step;
  element('stepIndicator').textContent = { targetStep: 'انتخاب برنامه', chooseStep: 'انتخاب سرویس', detailsStep: activeProvider ? 'دیدن مدل‌ها' : 'مشخصات اتصال', modelsStep: 'انتخاب و ذخیره مدل‌ها' }[step];
  const panel = element(step);
  panel.getAnimations().forEach(animation => animation.cancel());
  if (current !== next && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    panel.animate([{ opacity: 0.6, transform: `translateX(${next > current ? '-8px' : '8px'})` }, { opacity: 1, transform: 'translateX(0)' }], { duration: 180, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  }
}
function paginate(listId, prefix, page, size) {
  const rows = [...element(listId).children];
  const pages = Math.max(1, Math.ceil(rows.length / size));
  page = Math.max(0, Math.min(page, pages - 1));
  rows.forEach((row, index) => { row.hidden = index < page * size || index >= (page + 1) * size; });
  element(`${prefix}Pages`).hidden = pages <= 1;
  element(`${prefix}Page`).textContent = `صفحه ${page + 1} از ${pages}`;
  element(`${prefix}Previous`).disabled = page === 0;
  element(`${prefix}Next`).disabled = page === pages - 1;
  return page;
}
function updateProviderPage() { providerPage = paginate('sharedProviders', 'provider', providerPage, 3); }
function updateModelPage() { modelPage = paginate('models', 'model', modelPage, 3); }
element('providerPrevious').addEventListener('click', () => { providerPage--; updateProviderPage(); });
element('providerNext').addEventListener('click', () => { providerPage++; updateProviderPage(); });
element('modelPrevious').addEventListener('click', () => { modelPage--; updateModelPage(); });
element('modelNext').addEventListener('click', () => { modelPage++; updateModelPage(); });
element('continueTarget').addEventListener('click', () => { element('message').hidden = true; showStep('chooseStep'); });
element('backToTarget').addEventListener('click', () => { element('message').hidden = true; showStep('targetStep'); });
element('continueSetup').addEventListener('click', () => {
  element('message').hidden = true;
  if (!activeProvider) { showStep('detailsStep'); return; }
  if (loadedCredentials && loadedCredentials === connectionIdentity() && !element('modelsSection').hidden) { showStep('modelsStep'); return; }
  element('load').click();
});
element('backToProviders').addEventListener('click', () => { element('message').hidden = true; showStep('chooseStep'); });
element('backToDetails').addEventListener('click', () => { element('message').hidden = true; showStep(activeProvider ? 'chooseStep' : 'detailsStep'); });
element('showModels').addEventListener('click', () => { if (loadedCredentials && loadedCredentials === connectionIdentity() && !element('modelsSection').hidden) showStep('modelsStep'); });
const selectedTarget = () => document.querySelector('input[name="target"]:checked').value;
function connection() {
  return activeProvider
    ? { existingProvider: activeProvider.id, target: activeProvider.source, revision: activeProvider.sourceRevision }
    : { baseUrl: element('baseUrl').value.trim(), apiKey: element('apiKey').value.trim() };
}
function connectionIdentity() {
  return activeProvider
    ? JSON.stringify(['existing', selectedTarget(), activeProvider.source, activeProvider.id, activeProvider.sourceRevision])
    : JSON.stringify(['new', selectedTarget(), element('baseUrl').value.trim(), element('apiKey').value.trim()]);
}
const message = (text, error = false) => { const box = element('message'); box.hidden = false; box.className = error ? 'error' : 'success'; box.textContent = text; box.title = text; };
async function api(path, body) {
  const response = await fetch(`/api/${path}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Subai-Local': '1' }, body: JSON.stringify(body) } : {});
  let data;
  try { data = await response.json(); }
  catch { throw new Error(`پاسخ برنامه خوانده نشد (کد ${response.status}). دوباره تلاش کنید.`); }
  if (!response.ok) throw new Error(data.message || 'خطایی رخ داد.');
  return data;
}
async function status() {
  const request = ++statusRequest;
  const target = selectedTarget();
  try {
    const result = await api(target === 'codex' ? 'codex/status' : 'status');
    if (request !== statusRequest || target !== selectedTarget()) return;
    currentRevision = result.revision;
    document.querySelector('.status .dot').className = `dot ${result.exists ? 'ready' : 'missing'}`;
    element('status').textContent = result.exists ? `تنظیمات ${target === 'codex' ? 'ChatGPT' : 'OpenCode'} آماده است` : 'هنوز تنظیمی ذخیره نشده؛ با زدن دکمه ذخیره ساخته می‌شود';
    element('path').textContent = result.path;
    element('existing').textContent = target === 'codex' ? (result.existingProvider ? `سرویس فعلی: ${result.existingProvider.name}` : 'قبل از تغییر، نسخه پشتیبان گرفته می‌شود.') : result.providers.length ? `سرویس‌های ذخیره‌شده: ${result.providers.join('، ')}` : 'هنوز سرویسی اضافه نشده است';
  } catch (error) { if (request === statusRequest && target === selectedTarget()) { document.querySelector('.status .dot').className = 'dot error'; element('status').textContent = 'خواندن تنظیمات ممکن نشد'; message(error.message, true); } }
}
element('target').addEventListener('change', () => {
  const codex = selectedTarget() === 'codex';
  currentRevision = '';
  resetProvider();
  element('targetBadge').textContent = codex ? 'ChatGPT' : 'OpenCode';
  element('targetBadgeIcon').src = `/icons/${codex ? 'codex' : 'opencode'}.svg`;
  showProvider();
  element('modelDescription').textContent = codex ? 'ChatGPT از اولین مدل این فهرست استفاده می‌کند. برای امتحان کردن مدل‌های دیگر، آن‌ها را آزمایش کنید.' : 'مدل‌هایی را که می‌خواهید استفاده کنید تیک بزنید. مدل‌های قبلی حفظ می‌شوند.';
  element('save').textContent = codex ? 'ذخیره برای ChatGPT' : 'ذخیره برای OpenCode';
  element('status').textContent = 'در حال بررسی تنظیمات…';
  document.querySelector('.status .dot').className = 'dot pending';
  element('path').textContent = '';
  element('existing').textContent = '';
  element('providerListDescription').textContent = `یک سرویس قبلی برای ${codex ? 'ChatGPT' : 'OpenCode'} انتخاب کنید یا سرویس تازه بسازید.`;
  providerPage = 0;
  void loadSharedProviders();
  void status();
});
function resetProvider(keepSelection = false) {
  providerRequest++;
  modelRequest++;
  if (!keepSelection) activeProvider = null;
  loadedCredentials = '';
  firstModel = '';
  element('modelsSection').hidden = true;
  showProvider();
  element('load').disabled = false;
  element('load').removeAttribute('aria-busy');
  element('load').textContent = 'دریافت فهرست مدل‌ها ←';
  element('loadStatus').hidden = true;
  element('loadStatus').textContent = '';
  element('showModels').hidden = true;
  element('checkProgress').hidden = true;
  element('continueSetup').disabled = false;
  element('continueSetup').removeAttribute('aria-busy');
  if (element('sharedStatus').textContent === 'در حال دریافت فهرست مدل‌ها…') element('sharedStatus').textContent = '';
}
function showProvider() {
  const codex = selectedTarget() === 'codex';
  element('providerSummary').hidden = !activeProvider;
  element('providerHeading').hidden = !!activeProvider;
  element('providerFields').hidden = !!activeProvider;
  element('idLabel').hidden = codex;
  element('nameLabel').hidden = codex;
  element('baseUrlLabel').hidden = !!activeProvider;
  element('apiKeyLabel').hidden = !!activeProvider;
  element('continueSetup').textContent = activeProvider ? 'دیدن مدل‌ها' : 'ادامه به مشخصات اتصال';
  element('backToDetails').textContent = activeProvider ? 'بازگشت به انتخاب سرویس' : 'بازگشت به مشخصات اتصال';
  element('providerDescription').textContent = activeProvider ? 'از اطلاعات ذخیره‌شده این سرویس استفاده می‌شود.' : 'اطلاعات سرویس هوش مصنوعی خود را وارد کنید.';
  if (activeProvider) {
    element('providerKeyStatus').textContent = activeProvider.hasApiKey ? '' : 'کلید API برای این سرویس ذخیره نشده است.';
  }
}
function openProviderEdit(provider) {
  editingProvider = provider;
  element('editProviderSource').textContent = `«${provider.name}» در ${provider.source === 'codex' ? 'ChatGPT' : 'OpenCode'} ویرایش می‌شود. قبل از ذخیره، نسخه پشتیبان گرفته می‌شود.`;
  element('editName').value = provider.name;
  element('editBaseUrl').value = provider.baseUrl;
  element('editApiKey').value = '';
  element('editProviderError').hidden = true;
  element('editProviderDialog').showModal();
}
element('cancelEditProvider').addEventListener('click', () => element('editProviderDialog').close());
element('editProviderDialog').addEventListener('cancel', event => { if (element('saveEditProvider').disabled) event.preventDefault(); });
element('editProviderDialog').addEventListener('close', () => { element('editApiKey').value = ''; editingProvider = null; });
element('saveEditProvider').addEventListener('click', async () => {
  const provider = editingProvider;
  if (!provider) return;
  const button = element('saveEditProvider');
  const name = element('editName').value.trim();
  const baseUrl = element('editBaseUrl').value.trim();
  const apiKey = element('editApiKey').value.trim();
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  element('cancelEditProvider').disabled = true;
  try {
    const result = await api('shared-providers/edit', { source: provider.source, id: provider.id, revision: provider.sourceRevision, name, baseUrl, apiKey });
    if (activeProvider?.source === provider.source) {
      activeProvider = activeProvider.id === provider.id
        ? { ...activeProvider, sourceRevision: result.revision, name, baseUrl, hasApiKey: provider.hasApiKey || !!apiKey }
        : { ...activeProvider, sourceRevision: result.revision };
      resetProvider(true);
    }
    element('editProviderDialog').close();
    message(`اطلاعات اتصال ذخیره شد. نسخه پشتیبان: ${result.backup}`);
    await status();
    await loadSharedProviders();
  } catch (error) {
    element('editProviderError').textContent = error.message;
    element('editProviderError').hidden = false;
  } finally { button.disabled = false; button.removeAttribute('aria-busy'); element('cancelEditProvider').disabled = false; }
});
async function loadSharedProviders() {
  const request = ++sharedRequest;
  try {
    const result = await api('shared-providers');
    if (request !== sharedRequest) return;
    const list = element('sharedProviders');
    const rows = document.createDocumentFragment();
    const target = selectedTarget();
    const items = [null, ...result.providers.filter(provider => provider.source === target), ...result.providers.filter(provider => provider.source !== target)];
    for (const provider of items) {
      const row = document.createElement('div'); row.className = 'provider-row';
      const label = document.createElement('label'); label.className = 'shared-provider';
      const radio = document.createElement('input'); radio.type = 'radio'; radio.name = 'sharedProvider';
      radio.checked = provider ? !!activeProvider && provider.source === activeProvider.source && provider.id === activeProvider.id : !activeProvider;
      const info = document.createElement('span'); info.className = 'shared-provider-info';
      const title = document.createElement('strong'); title.textContent = provider ? provider.name : 'افزودن سرویس جدید'; title.title = title.textContent;
      info.append(title);
      if (provider) {
        const url = document.createElement('code'); url.textContent = provider.baseUrl || 'نشانی ذخیره نشده'; url.title = url.textContent;
        const key = document.createElement('small'); key.className = 'provider-meta';
        const sourceIcon = document.createElement('img'); sourceIcon.src = `/icons/${provider.source === 'codex' ? 'codex' : 'opencode'}.svg`; sourceIcon.alt = '';
        const source = document.createElement('span'); source.textContent = `در ${provider.source === 'codex' ? 'ChatGPT' : 'OpenCode'}`;
        const keyStatus = document.createElement('span'); keyStatus.textContent = provider.hasApiKey ? 'کلید API ذخیره شده' : 'کلید API ذخیره نشده';
        key.append(sourceIcon, source, keyStatus);
        info.append(url, key);
      }
      radio.addEventListener('change', () => { resetProvider(); activeProvider = provider; showProvider(); element('message').hidden = true; });
      label.append(radio, info); row.append(label);
      if (provider) {
        const actions = document.createElement('div'); actions.className = 'provider-actions';
        const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'provider-action'; edit.textContent = 'ویرایش';
        edit.setAttribute('aria-label', `ویرایش ${provider.name} در ${provider.source === 'codex' ? 'ChatGPT' : 'OpenCode'}`);
        edit.addEventListener('click', () => openProviderEdit(provider));
        const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'provider-action provider-action-danger'; remove.textContent = 'حذف';
        remove.setAttribute('aria-label', `حذف ${provider.name} از ${provider.source === 'codex' ? 'ChatGPT' : 'OpenCode'}`);
        remove.addEventListener('click', () => { void removeSharedProvider(provider, remove); });
        actions.append(edit, remove); row.append(actions);
      }
      rows.append(row);
    }
    list.replaceChildren(rows);
    updateProviderPage();
    element('sharedStatus').textContent = result.errors.join(' ');
    if (activeProvider) {
      const latest = result.providers.find(provider => provider.source === activeProvider.source && provider.id === activeProvider.id);
      if (!latest || latest.sourceRevision !== activeProvider.sourceRevision) { resetProvider(); element('sharedStatus').textContent += ' تنظیمات این سرویس تغییر کرد؛ دوباره آن را انتخاب کنید.'; void loadSharedProviders(); }
    }
  } catch { if (request === sharedRequest) element('sharedStatus').textContent = 'خواندن فهرست سرویس‌ها ممکن نشد؛ برنامه را دوباره باز کنید.'; }
}
for (const id of ['baseUrl', 'apiKey']) {
  element(id).addEventListener('input', () => {
    element(id).removeAttribute('aria-invalid');
    if (loadedCredentials && loadedCredentials !== connectionIdentity()) {
      loadedCredentials = '';
      firstModel = '';
      element('modelsSection').hidden = true;
      element('loadStatus').hidden = true;
      element('showModels').hidden = true;
    }
  });
}
function validateConnection() {
  if (activeProvider) return true;
  const urlInput = element('baseUrl');
  let validUrl = false;
  try { const url = new URL(urlInput.value.trim()); validUrl = ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && !url.search && !url.hash; } catch {}
  const invalid = !validUrl ? urlInput : !element('apiKey').value.trim() ? element('apiKey') : null;
  if (!invalid) return true;
  invalid.setAttribute('aria-invalid', 'true');
  invalid.focus();
  message(invalid === urlInput ? 'نشانی سرویس را کامل و بدون بخش‌های اضافه وارد کنید؛ باید با http یا https شروع شود.' : 'کلید API را وارد کنید.', true);
  return false;
}
element('load').addEventListener('click', async () => {
  if (!validateConnection()) return;
  const button = element('load');
  const request = ++modelRequest;
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  const originalText = button.textContent;
  button.textContent = 'در حال دریافت مدل‌ها…';
  element('loadStatus').classList.remove('error');
  element('loadStatus').textContent = 'در حال گرفتن مدل‌ها از سرویس…';
  element('loadStatus').hidden = false;
  element('message').hidden = true;
  const identity = connectionIdentity();
  const loadingFromChoice = !!activeProvider && !element('chooseStep').hidden;
  if (loadingFromChoice) {
    element('continueSetup').disabled = true;
    element('continueSetup').setAttribute('aria-busy', 'true');
    element('sharedStatus').textContent = 'در حال دریافت فهرست مدل‌ها…';
  }
  try {
    const result = await api('models', connection());
    if (request !== modelRequest || identity !== connectionIdentity()) return;
    firstModel = result.models[0]?.id || '';
    loadedCredentials = identity;
    const list = element('models');
    const rows = document.createDocumentFragment();
    for (const model of result.models) {
      const row = document.createElement('div'); row.className = 'model';
      const label = document.createElement('label'); label.className = 'model-label';
      const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.value = model.id; checkbox.checked = true;
      const icon = document.createElement('img'); icon.className = 'model-icon'; icon.src = `/icons/${modelIcon(model.id)}.svg`; icon.alt = '';
      const text = document.createElement('span'); text.textContent = model.id; text.title = model.id;
      const check = document.createElement('button'); check.type = 'button'; check.className = 'check-button'; check.textContent = 'آزمایش';
      check.setAttribute('aria-label', `آزمایش مدل ${model.id}`);
      const result = document.createElement('span'); result.className = 'check-result'; result.setAttribute('role', 'status');
      check.addEventListener('click', () => runChecks([{ id: model.id, result }]));
      label.append(checkbox, icon, text); row.append(label, check, result); rows.append(row);
    }
    list.replaceChildren(rows);
    modelPage = 0;
    updateModelPage();
    element('checkProgress').hidden = true;
    element('count').textContent = `${result.models.length} مدل پیدا شد`;
    element('modelsSection').hidden = !result.models.length;
    element('showModels').hidden = !result.models.length;
    const status = element('loadStatus');
    status.classList.toggle('error', !result.models.length);
    status.textContent = result.models.length ? `${result.models.length} مدل دریافت شد.` : 'فهرست مدل‌ها خالی است.';
    status.hidden = false;
    if (result.models.length) showStep('modelsStep');
    else if (loadingFromChoice) showStep('detailsStep');
  } catch (error) {
    if (request === modelRequest && identity === connectionIdentity()) {
      const status = element('loadStatus');
      status.classList.add('error');
      status.textContent = error.message;
      status.hidden = false;
      if (loadingFromChoice) showStep('detailsStep');
    }
  }
  finally { if (request === modelRequest) { button.disabled = false; button.removeAttribute('aria-busy'); button.textContent = originalText; if (loadingFromChoice) { element('continueSetup').disabled = false; element('continueSetup').removeAttribute('aria-busy'); element('sharedStatus').textContent = ''; } } }
});
function confirmChecks(count) {
  const dialog = element('confirmCheck');
  element('confirmText').textContent = `برای آزمایش ${count} مدل، ${count} درخواست کوتاه به سرویس فرستاده شود؟`;
  return new Promise(resolve => {
    const finish = accepted => { dialog.close(); resolve(accepted); };
    element('acceptCheck').onclick = () => finish(true);
    element('cancelCheck').onclick = () => finish(false);
    dialog.oncancel = event => { event.preventDefault(); finish(false); };
    dialog.showModal();
  });
}
async function runChecks(models) {
  if (checking) return;
  const providerConnection = connection();
  const identity = connectionIdentity();
  const request = modelRequest;
  if (loadedCredentials !== connectionIdentity()) { message('اطلاعات اتصال تغییر کرده؛ دوباره فهرست مدل‌ها را دریافت کنید.', true); return; }
  if (!models.length) { message('حداقل یک مدل انتخاب کنید.', true); return; }
  checking = true;
  try {
    if (!await confirmChecks(models.length)) return;
    if (request !== modelRequest || identity !== connectionIdentity()) { message('اطلاعات اتصال تغییر کرده؛ دوباره فهرست مدل‌ها را دریافت کنید.', true); return; }
    element('checkAll').disabled = true;
    element('load').disabled = true;
    document.querySelectorAll('.check-button').forEach(button => { button.disabled = true; });
    let completed = 0;
    const progress = element('checkProgress');
    progress.hidden = false;
    progress.dataset.loading = 'true';
    for (const model of models) {
      if (request !== modelRequest || identity !== connectionIdentity()) break;
      progress.textContent = `در حال آزمایش مدل ${completed + 1} از ${models.length}…`;
      model.result.className = 'check-result';
      model.result.textContent = 'در حال بررسی…';
      try {
        const response = await api('healthcheck', { ...providerConnection, model: model.id });
        const usage = response.usage;
        const details = [];
        if (usage?.promptTokens != null) details.push(`مصرف ورودی: ${usage.promptTokens}`);
        if (usage?.completionTokens != null) details.push(`مصرف خروجی: ${usage.completionTokens}`);
        if (usage?.cost != null) details.push(`هزینه گزارش‌شده: ${usage.cost}`);
        if (response.status === 'success') model.result.textContent = 'آزمایش موفق بود';
        else if (response.status === 'empty') model.result.textContent = 'پاسخ خالی بود؛ نمی‌توان نتیجه را با قطعیت گفت';
        else model.result.textContent = `${response.httpStatus ? `کد ${response.httpStatus}: ` : ''}${response.message}`;
        if (details.length) model.result.textContent += ` · ${details.join('، ')}`;
        model.result.classList.add(response.status === 'success' ? 'ok' : response.status === 'empty' ? 'uncertain' : 'failed');
      } catch (error) { model.result.textContent = error.message; model.result.classList.add('failed'); }
      model.result.title = model.result.textContent;
      completed++;
    }
    if (request === modelRequest && identity === connectionIdentity()) progress.textContent = `آزمایش ${completed} مدل تمام شد. نتیجه هر مدل را در فهرست ببینید.`;
  } finally {
    checking = false;
    delete element('checkProgress').dataset.loading;
    element('checkAll').disabled = false;
    if (request === modelRequest) element('load').disabled = false;
    document.querySelectorAll('.check-button').forEach(button => { button.disabled = false; });
  }
}
element('checkAll').addEventListener('click', () => {
  const models = [...element('models').querySelectorAll('.model')].filter(row => row.querySelector('input').checked).map(row => ({ id: row.querySelector('input').value, result: row.querySelector('.check-result') }));
  void runChecks(models);
});
element('toggle').addEventListener('click', () => {
  const boxes = [...element('models').querySelectorAll('input')];
  const checked = boxes.some(box => !box.checked);
  boxes.forEach(box => { box.checked = checked; });
});
element('save').addEventListener('click', async () => {
  const button = element('save');
  if (button.disabled) return;
  button.disabled = true;
  try {
    const baseUrl = element('baseUrl').value.trim();
    const apiKey = element('apiKey').value.trim();
    if (loadedCredentials !== connectionIdentity()) throw new Error('اطلاعات اتصال تغییر کرده؛ دوباره فهرست مدل‌ها را دریافت کنید.');
    const codex = selectedTarget() === 'codex';
    const request = providerRequest;
    const identity = connectionIdentity();
    const revision = currentRevision;
    const provider = activeProvider;
    const models = [...element('models').querySelectorAll('input:checked')].map(box => box.value);
    if (!currentRevision) throw new Error('تنظیمات فعلی هنوز آماده نشده است؛ کمی بعد دوباره تلاش کنید.');
    if (codex && !firstModel) throw new Error('فهرست مدل‌ها خالی است.');
    if (!codex && !models.length) throw new Error('حداقل یک مدل انتخاب کنید.');
    if (codex && !await confirmReplacement()) return;
    if (request !== providerRequest || identity !== connectionIdentity() || revision !== currentRevision) throw new Error('تنظیمات تغییر کرده؛ دوباره تلاش کنید.');
    button.setAttribute('aria-busy', 'true');
    const result = codex
      ? await api('codex/provider', { baseUrl, apiKey, model: firstModel, revision, sourceProvider: provider?.id, source: provider?.source, sourceRevision: provider?.sourceRevision })
      : await api('providers', { id: provider ? provider.source === 'opencode' ? provider.id : 'codex-openai' : element('id').value.trim(), name: provider ? provider.name : element('name').value.trim(), baseUrl, apiKey, existingProvider: provider?.source === 'opencode' ? provider.id : undefined, sourceProvider: provider?.id, source: provider?.source, sourceRevision: provider?.sourceRevision, models, revision });
    if (request === providerRequest && identity === connectionIdentity()) currentRevision = result.revision;
    message(`اطلاعات ذخیره شد.${result.backup ? ` نسخه پشتیبان: ${result.backup}` : ''} برای استفاده از تغییرات، ${codex ? 'ChatGPT' : 'OpenCode'} را دوباره باز کنید.`);
    await status();
    await loadSharedProviders();
  } catch (error) { message(error.message, true); }
  finally { button.disabled = false; button.removeAttribute('aria-busy'); }
});
function confirmReplacement() {
  const dialog = element('confirmReplace');
  return new Promise(resolve => {
    const finish = accepted => { dialog.close(); resolve(accepted); };
    element('acceptReplace').onclick = () => finish(true);
    element('cancelReplace').onclick = () => finish(false);
    dialog.oncancel = event => { event.preventDefault(); finish(false); };
    dialog.showModal();
  });
}
function confirmRemoval(text) {
  const dialog = element('confirmRemove');
  element('removeText').textContent = text;
  return new Promise(resolve => {
    const finish = accepted => { dialog.close(); resolve(accepted); };
    element('acceptRemove').onclick = () => finish(true);
    element('cancelRemove').onclick = () => finish(false);
    dialog.oncancel = event => { event.preventDefault(); finish(false); };
    dialog.showModal();
  });
}
async function removeSharedProvider(provider, button) {
  if (button.disabled) return;
  const codex = provider.source === 'codex';
  button.disabled = true;
  try {
    let description = `سرویس «${provider.name}» و مدل‌هایش از OpenCode حذف می‌شوند. قبل از حذف، نسخه پشتیبان گرفته می‌شود.`;
    if (codex) {
      const details = await api('codex/status');
      if (details.revision !== provider.sourceRevision) throw new Error('تنظیمات ChatGPT تغییر کرده است؛ دوباره تلاش کنید.');
      description = details.willRestore
        ? `برای حذف «${provider.name}»، آخرین نسخه پشتیبان تنظیمات ChatGPT برمی‌گردد. از تنظیمات فعلی هم نسخه پشتیبان گرفته می‌شود.`
        : `سرویس «${provider.name}» و مدل‌های وابسته به آن از ChatGPT حذف می‌شوند. قبل از حذف، نسخه پشتیبان گرفته می‌شود.`;
    }
    if (!await confirmRemoval(description)) return;
    button.setAttribute('aria-busy', 'true');
    const result = await api(codex ? 'codex/remove' : 'providers/remove', codex ? { revision: provider.sourceRevision } : { id: provider.id, revision: provider.sourceRevision });
    if (activeProvider?.source === provider.source) {
      if (codex || activeProvider.id === provider.id) resetProvider();
      else { activeProvider = { ...activeProvider, sourceRevision: result.revision }; resetProvider(true); }
    }
    message(`${result.restored ? 'نسخه پشتیبان برگشت.' : 'سرویس حذف شد.'}${result.backup ? ` نسخه پشتیبان قبلی: ${result.backup}` : ''}`);
    await status();
    await loadSharedProviders();
  } catch (error) { message(error.message, true); }
  finally { button.disabled = false; button.removeAttribute('aria-busy'); }
}
async function showDownloads() {
  try {
    const links = await api('downloads');
    for (const [id, key] of [['downloadOpencode', 'opencode'], ['downloadCodex', 'codex']]) {
      element(id).href = links[key].url;
      element(id).textContent = links[key].label;
    }
  } catch {}
}
status();
loadSharedProviders();
showDownloads();
if (!guideWasSeen()) requestAnimationFrame(openGuide);
