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
  element('stepIndicator').textContent = { targetStep: 'انتخاب برنامه مقصد', chooseStep: 'انتخاب ارائه‌دهنده', detailsStep: activeProvider ? 'دریافت مدل‌ها' : 'اطلاعات اتصال', modelsStep: 'انتخاب و ذخیره مدل‌ها' }[step];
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
  catch { throw new Error(`پاسخ برنامه معتبر نیست (HTTP ${response.status}). دوباره تلاش کنید.`); }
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
    element('status').textContent = result.exists ? `تنظیمات ${target === 'codex' ? 'Codex' : 'OpenCode'} شناسایی شد` : 'فایل تنظیمات هنوز وجود ندارد؛ هنگام ذخیره ساخته می‌شود';
    element('path').textContent = result.path;
    element('existing').textContent = target === 'codex' ? (result.existingProvider ? `ارائه‌دهنده موجود: ${result.existingProvider.name}` : 'پیش از تغییر، از فایل موجود پشتیبان گرفته می‌شود.') : result.providers.length ? `ارائه‌دهندگان موجود: ${result.providers.join('، ')}` : 'ارائه‌دهنده‌ای ثبت نشده است';
  } catch (error) { if (request === statusRequest && target === selectedTarget()) { document.querySelector('.status .dot').className = 'dot error'; element('status').textContent = 'خواندن تنظیمات ناموفق بود'; message(error.message, true); } }
}
element('target').addEventListener('change', () => {
  const codex = selectedTarget() === 'codex';
  currentRevision = '';
  resetProvider();
  element('targetBadge').textContent = codex ? 'Codex' : 'OpenCode';
  element('targetBadgeIcon').src = `/icons/${codex ? 'codex' : 'opencode'}.svg`;
  showProvider();
  element('modelDescription').textContent = codex ? 'مدل‌های پیش‌فرض Codex حفظ می‌شوند؛ اگر تنظیم نشده باشند، اولین مدل فهرست استفاده می‌شود. انتخاب‌ها فقط برای تست هستند.' : 'مدل‌های موردنظر را انتخاب کنید؛ مدل‌های قبلی حفظ می‌شوند.';
  element('save').textContent = codex ? 'ذخیره در Codex' : 'ذخیره در OpenCode';
  element('status').textContent = 'در حال بررسی تنظیمات…';
  document.querySelector('.status .dot').className = 'dot pending';
  element('path').textContent = '';
  element('existing').textContent = '';
  element('providerListDescription').textContent = `یک ارائه‌دهنده برای ${codex ? 'Codex' : 'OpenCode'} انتخاب کنید یا ارائه‌دهنده جدید اضافه کنید.`;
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
  element('continueSetup').textContent = activeProvider ? 'مشاهده مدل‌ها' : 'ادامه به اطلاعات اتصال';
  element('backToDetails').textContent = activeProvider ? 'بازگشت به انتخاب ارائه‌دهنده' : 'بازگشت به اطلاعات اتصال';
  element('providerDescription').textContent = activeProvider ? 'از اطلاعات اتصال ذخیره‌شده استفاده می‌شود.' : 'اطلاعات API سازگار با OpenAI را وارد کنید.';
  if (activeProvider) {
    element('providerKeyStatus').textContent = activeProvider.hasApiKey ? '' : 'کلید API در فایل تنظیمات موجود نیست.';
  }
}
function openProviderEdit(provider) {
  editingProvider = provider;
  element('editProviderSource').textContent = `«${provider.name}» در ${provider.source === 'codex' ? 'Codex' : 'OpenCode'} ویرایش می‌شود. پیش از ذخیره، پشتیبان گرفته می‌شود.`;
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
    message(`ارائه‌دهنده ذخیره شد. نسخه پشتیبان: ${result.backup}`);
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
      const title = document.createElement('strong'); title.textContent = provider ? provider.name : 'افزودن ارائه‌دهنده جدید'; title.title = title.textContent;
      info.append(title);
      if (provider) {
        const url = document.createElement('code'); url.textContent = provider.baseUrl || 'آدرس ذخیره نشده'; url.title = url.textContent;
        const key = document.createElement('small'); key.className = 'provider-meta';
        const sourceIcon = document.createElement('img'); sourceIcon.src = `/icons/${provider.source === 'codex' ? 'codex' : 'opencode'}.svg`; sourceIcon.alt = '';
        const source = document.createElement('span'); source.textContent = `در ${provider.source === 'codex' ? 'Codex' : 'OpenCode'}`;
        const keyStatus = document.createElement('span'); keyStatus.textContent = provider.hasApiKey ? 'کلید API ذخیره شده' : 'کلید API ذخیره نشده';
        key.append(sourceIcon, source, keyStatus);
        info.append(url, key);
      }
      radio.addEventListener('change', () => { resetProvider(); activeProvider = provider; showProvider(); element('message').hidden = true; });
      label.append(radio, info); row.append(label);
      if (provider) {
        const actions = document.createElement('div'); actions.className = 'provider-actions';
        const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'provider-action'; edit.textContent = 'ویرایش';
        edit.setAttribute('aria-label', `ویرایش ${provider.name} در ${provider.source === 'codex' ? 'Codex' : 'OpenCode'}`);
        edit.addEventListener('click', () => openProviderEdit(provider));
        const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'provider-action provider-action-danger'; remove.textContent = 'حذف';
        remove.setAttribute('aria-label', `حذف ${provider.name} از ${provider.source === 'codex' ? 'Codex' : 'OpenCode'}`);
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
      if (!latest || latest.sourceRevision !== activeProvider.sourceRevision) { resetProvider(); element('sharedStatus').textContent += ' تنظیمات ارائه‌دهنده تغییر کرد؛ دوباره آن را انتخاب کنید.'; void loadSharedProviders(); }
    }
  } catch { if (request === sharedRequest) element('sharedStatus').textContent = 'خواندن فهرست ارائه‌دهندگان ناموفق بود؛ برنامه را دوباره اجرا کنید.'; }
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
  message(invalid === urlInput ? 'آدرس HTTP یا HTTPS معتبر و بدون اطلاعات ورود یا پارامتر وارد کنید.' : 'کلید API را وارد کنید.', true);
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
  element('loadStatus').textContent = 'در حال دریافت فهرست مدل‌ها از ارائه‌دهنده…';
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
      const check = document.createElement('button'); check.type = 'button'; check.className = 'check-button'; check.textContent = 'تست';
      check.setAttribute('aria-label', `تست مدل ${model.id}`);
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
  element('confirmText').textContent = `برای تست ${count} مدل، ${count} درخواست به ارائه‌دهنده ارسال شود؟`;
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
  if (loadedCredentials !== connectionIdentity()) { message('ارائه‌دهنده یا اطلاعات اتصال تغییر کرده؛ دوباره فهرست مدل‌ها را دریافت کنید.', true); return; }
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
      progress.textContent = `در حال تست مدل ${completed + 1} از ${models.length}…`;
      model.result.className = 'check-result';
      model.result.textContent = 'در حال بررسی…';
      try {
        const response = await api('healthcheck', { ...providerConnection, model: model.id });
        const usage = response.usage;
        const details = [];
        if (usage?.promptTokens != null) details.push(`توکن ورودی: ${usage.promptTokens}`);
        if (usage?.completionTokens != null) details.push(`توکن خروجی: ${usage.completionTokens}`);
        if (usage?.cost != null) details.push(`هزینه گزارش‌شده: ${usage.cost}`);
        if (response.status === 'success') model.result.textContent = 'تست موفق بود';
        else if (response.status === 'empty') model.result.textContent = 'پاسخ خالی بود؛ نتیجه تست مشخص نیست';
        else model.result.textContent = `${response.httpStatus ? `HTTP ${response.httpStatus}: ` : ''}${response.message}`;
        if (details.length) model.result.textContent += ` · ${details.join('، ')}`;
        model.result.classList.add(response.status === 'success' ? 'ok' : response.status === 'empty' ? 'uncertain' : 'failed');
      } catch (error) { model.result.textContent = error.message; model.result.classList.add('failed'); }
      model.result.title = model.result.textContent;
      completed++;
    }
    if (request === modelRequest && identity === connectionIdentity()) progress.textContent = `تست ${completed} مدل تمام شد. نتیجه هر مدل را در فهرست ببینید.`;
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
    if (loadedCredentials !== connectionIdentity()) throw new Error('ارائه‌دهنده یا اطلاعات اتصال تغییر کرده؛ دوباره فهرست مدل‌ها را دریافت کنید.');
    const codex = selectedTarget() === 'codex';
    const request = providerRequest;
    const identity = connectionIdentity();
    const revision = currentRevision;
    const provider = activeProvider;
    const models = [...element('models').querySelectorAll('input:checked')].map(box => box.value);
    if (!currentRevision) throw new Error('تنظیمات مقصد هنوز خوانده نشده است.');
    if (codex && !firstModel) throw new Error('فهرست مدل‌ها خالی است.');
    if (!codex && !models.length) throw new Error('حداقل یک مدل انتخاب کنید.');
    if (codex && !await confirmReplacement()) return;
    if (request !== providerRequest || identity !== connectionIdentity() || revision !== currentRevision) throw new Error('تنظیمات تغییر کرده؛ دوباره تلاش کنید.');
    button.setAttribute('aria-busy', 'true');
    const result = codex
      ? await api('codex/provider', { baseUrl, apiKey, model: firstModel, revision, sourceProvider: provider?.id, source: provider?.source, sourceRevision: provider?.sourceRevision })
      : await api('providers', { id: provider ? provider.source === 'opencode' ? provider.id : 'codex-openai' : element('id').value.trim(), name: provider ? provider.name : element('name').value.trim(), baseUrl, apiKey, existingProvider: provider?.source === 'opencode' ? provider.id : undefined, sourceProvider: provider?.id, source: provider?.source, sourceRevision: provider?.sourceRevision, models, revision });
    if (request === providerRequest && identity === connectionIdentity()) currentRevision = result.revision;
    message(`تنظیمات ذخیره شد.${result.backup ? ` نسخه پشتیبان: ${result.backup}` : ''} برای اعمال تغییرات، ${codex ? 'Codex' : 'OpenCode'} را دوباره اجرا کنید.`);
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
    let description = `ارائه‌دهنده «${provider.name}» و مدل‌های آن از OpenCode حذف می‌شوند. از فایل فعلی نسخه پشتیبان گرفته می‌شود.`;
    if (codex) {
      const details = await api('codex/status');
      if (details.revision !== provider.sourceRevision) throw new Error('تنظیمات Codex تغییر کرده است؛ دوباره تلاش کنید.');
      description = details.willRestore
        ? `برای حذف «${provider.name}»، آخرین نسخه پشتیبان تنظیمات Codex بازیابی می‌شود. از تنظیمات فعلی نیز نسخه پشتیبان گرفته می‌شود.`
        : `ارائه‌دهنده «${provider.name}» و مدل‌های وابسته از Codex حذف می‌شوند. از فایل فعلی نسخه پشتیبان گرفته می‌شود.`;
    }
    if (!await confirmRemoval(description)) return;
    button.setAttribute('aria-busy', 'true');
    const result = await api(codex ? 'codex/remove' : 'providers/remove', codex ? { revision: provider.sourceRevision } : { id: provider.id, revision: provider.sourceRevision });
    if (activeProvider?.source === provider.source) {
      if (codex || activeProvider.id === provider.id) resetProvider();
      else { activeProvider = { ...activeProvider, sourceRevision: result.revision }; resetProvider(true); }
    }
    message(`${result.restored ? 'نسخه پشتیبان بازیابی شد.' : 'ارائه‌دهنده حذف شد.'}${result.backup ? ` پشتیبان تنظیمات قبلی: ${result.backup}` : ''}`);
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
