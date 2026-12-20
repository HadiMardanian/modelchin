const element = id => document.getElementById(id);
let currentRevision = '';
let loadedCredentials = '';
let checking = false;
let firstModel = '';
let codexWillRestore = false;
let activeProvider = null;
let providerRequest = 0;
let modelRequest = 0;
let statusRequest = 0;
let sharedRequest = 0;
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
const message = (text, error = false) => { const box = element('message'); box.hidden = false; box.className = error ? 'error' : 'success'; box.textContent = text; };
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
    element('status').textContent = result.exists ? `تنظیمات ${target === 'codex' ? 'Codex' : 'OpenCode'} شناسایی شد` : 'فایل تنظیمات هنوز وجود ندارد؛ هنگام ذخیره ساخته می‌شود';
    element('path').textContent = result.path;
    element('existing').textContent = target === 'codex' ? (result.existingProvider ? `ارائه‌دهنده موجود: ${result.existingProvider.name}` : 'پیش از تغییر، از فایل موجود پشتیبان گرفته می‌شود.') : result.providers.length ? `ارائه‌دهندگان موجود: ${result.providers.join('، ')}` : 'ارائه‌دهنده‌ای ثبت نشده است';
    const codex = target === 'codex';
    codexWillRestore = codex && result.willRestore;
    element('manageSection').hidden = codex ? !result.canRemove : !result.providers.length;
    element('existingProvider').hidden = codex;
    element('manageDescription').textContent = codex ? (codexWillRestore ? 'آخرین نسخه پشتیبان تنظیمات Codex بازیابی می‌شود.' : 'ارائه‌دهنده OpenAI و مدل‌های وابسته از تنظیمات حذف می‌شوند.') : 'ارائه‌دهنده‌ای را که می‌خواهید از OpenCode حذف کنید انتخاب کنید.';
    const options = element('existingProvider');
    const previous = options.value;
    options.replaceChildren();
    if (!codex) {
      const option = document.createElement('option'); option.value = ''; option.textContent = 'انتخاب ارائه‌دهنده برای حذف'; options.append(option);
      for (const provider of result.providers) { const item = document.createElement('option'); item.value = provider; item.textContent = provider; options.append(item); }
      if (result.providers.includes(previous)) options.value = previous;
    }
    element('removeProvider').disabled = !codex && !options.value;
  } catch (error) { if (request === statusRequest && target === selectedTarget()) { element('status').textContent = 'خواندن تنظیمات ناموفق بود'; message(error.message, true); } }
}
element('target').addEventListener('change', () => {
  const codex = selectedTarget() === 'codex';
  currentRevision = '';
  resetProvider(true);
  element('targetBadge').textContent = codex ? 'Codex' : 'OpenCode';
  showProvider();
  element('modelDescription').textContent = codex ? 'مدل‌های پیش‌فرض موجود حفظ می‌شوند؛ در صورت نبود، اولین مدل فهرست استفاده می‌شود.' : 'مدل‌های دلخواه را انتخاب کنید. مدل‌های قبلی ارائه‌دهنده حذف نمی‌شوند.';
  element('save').textContent = codex ? 'ذخیره در Codex' : 'ذخیره در OpenCode';
  element('status').textContent = 'در حال بررسی تنظیمات…';
  element('path').textContent = '';
  element('existing').textContent = '';
  element('manageSection').hidden = true;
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
  element('load').textContent = 'دریافت فهرست مدل‌ها ←';
}
function showProvider() {
  const codex = selectedTarget() === 'codex';
  const addingToOpenCode = !!activeProvider && activeProvider.source === 'codex' && !codex;
  element('providerSummary').hidden = !activeProvider;
  element('retryProvider').hidden = true;
  element('providerFields').hidden = !!activeProvider && !addingToOpenCode;
  element('idLabel').hidden = codex;
  element('nameLabel').hidden = codex;
  element('baseUrlLabel').hidden = !!activeProvider;
  element('apiKeyLabel').hidden = !!activeProvider;
  element('providerDescription').textContent = activeProvider ? 'اطلاعات اتصال از تنظیمات ذخیره‌شده استفاده می‌شود.' : 'آدرس پایه API سازگار با OpenAI را وارد کنید.';
  if (activeProvider) {
    element('providerName').textContent = activeProvider.name;
    element('providerUrl').textContent = activeProvider.baseUrl || 'آدرس API در تنظیمات موجود نیست';
    element('providerKeyStatus').textContent = activeProvider.hasApiKey ? 'کلید API از تنظیمات خوانده می‌شود.' : 'کلید API در فایل تنظیمات موجود نیست.';
    if (addingToOpenCode) { element('id').value = 'codex-openai'; element('name').value = activeProvider.name; }
  }
}
element('existingProvider').addEventListener('change', () => { element('removeProvider').disabled = !element('existingProvider').value; });
element('editProvider').addEventListener('click', () => {
  if (!activeProvider) return;
  element('editProviderSource').textContent = `ویرایش «${activeProvider.name}» در ${activeProvider.source === 'codex' ? 'Codex' : 'OpenCode'}؛ پیش از ذخیره نسخه پشتیبان ساخته می‌شود.`;
  element('editName').value = activeProvider.name;
  element('editBaseUrl').value = activeProvider.baseUrl;
  element('editApiKey').value = '';
  element('editProviderError').hidden = true;
  element('editProviderDialog').showModal();
});
element('cancelEditProvider').addEventListener('click', () => element('editProviderDialog').close());
element('editProviderDialog').addEventListener('cancel', event => { if (element('saveEditProvider').disabled) event.preventDefault(); });
element('editProviderDialog').addEventListener('close', () => { element('editApiKey').value = ''; });
element('saveEditProvider').addEventListener('click', async () => {
  const provider = activeProvider;
  if (!provider) return;
  const button = element('saveEditProvider');
  const name = element('editName').value.trim();
  const baseUrl = element('editBaseUrl').value.trim();
  const apiKey = element('editApiKey').value.trim();
  button.disabled = true;
  element('cancelEditProvider').disabled = true;
  try {
    const result = await api('shared-providers/edit', { source: provider.source, id: provider.id, revision: provider.sourceRevision, name, baseUrl, apiKey });
    if (activeProvider === provider) {
      activeProvider = { ...provider, sourceRevision: result.revision, name, baseUrl, hasApiKey: provider.hasApiKey || !!apiKey };
      resetProvider(true);
    }
    element('editProviderDialog').close();
    message(`ارائه‌دهنده ذخیره شد. نسخه پشتیبان: ${result.backup}`);
    await status();
    await loadSharedProviders();
  } catch (error) {
    element('editProviderError').textContent = error.message;
    element('editProviderError').hidden = false;
  } finally { button.disabled = false; element('cancelEditProvider').disabled = false; }
});
async function loadSharedProviders() {
  const request = ++sharedRequest;
  try {
    const result = await api('shared-providers');
    if (request !== sharedRequest) return;
    const list = element('sharedProviders');
    const rows = document.createDocumentFragment();
    const items = [null, ...result.providers];
    for (const provider of items) {
      const label = document.createElement('label'); label.className = 'shared-provider';
      const radio = document.createElement('input'); radio.type = 'radio'; radio.name = 'sharedProvider';
      radio.checked = provider ? !!activeProvider && provider.source === activeProvider.source && provider.id === activeProvider.id : !activeProvider;
      const info = document.createElement('span'); info.className = 'shared-provider-info';
      const title = document.createElement('strong'); title.textContent = provider ? `${provider.name} · ${provider.source === 'codex' ? 'Codex' : 'OpenCode'}` : 'افزودن ارائه‌دهنده جدید';
      info.append(title);
      if (provider) {
        const url = document.createElement('code'); url.textContent = provider.baseUrl || 'آدرس ذخیره نشده';
        const key = document.createElement('small'); key.textContent = provider.hasApiKey ? 'کلید ذخیره شده است' : 'کلید ذخیره نشده است';
        info.append(url, key);
      }
      radio.addEventListener('change', () => { resetProvider(); activeProvider = provider; showProvider(); element('message').hidden = true; });
      label.append(radio, info); rows.append(label);
    }
    list.replaceChildren(rows);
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
  const originalText = button.textContent;
  button.textContent = 'در حال دریافت مدل‌ها…';
  element('message').hidden = true;
  const identity = connectionIdentity();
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
      const text = document.createElement('span'); text.textContent = model.id;
      const check = document.createElement('button'); check.type = 'button'; check.className = 'check-button'; check.textContent = 'تست';
      check.setAttribute('aria-label', `تست مدل ${model.id}`);
      const result = document.createElement('span'); result.className = 'check-result'; result.setAttribute('role', 'status');
      check.addEventListener('click', () => runChecks([{ id: model.id, result }]));
      label.append(checkbox, text); row.append(label, check, result); rows.append(row);
    }
    list.replaceChildren(rows);
    element('count').textContent = `${result.models.length} مدل پیدا شد`;
    element('modelsSection').hidden = false;
    if (!result.models.length) message('سرویس مدلی برنگرداند.', true);
  } catch (error) { if (request === modelRequest && identity === connectionIdentity()) message(error.message, true); }
  finally { if (request === modelRequest) { button.disabled = false; button.textContent = originalText; } }
});
function confirmChecks(count) {
  const dialog = element('confirmCheck');
  element('confirmText').textContent = `برای ${count} مدل، ${count} درخواست واقعی ارسال شود؟`;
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
    for (const model of models) {
      if (request !== modelRequest || identity !== connectionIdentity()) break;
      model.result.className = 'check-result';
      model.result.textContent = 'در حال بررسی…';
      try {
        const response = await api('healthcheck', { ...providerConnection, model: model.id });
        const usage = response.usage;
        const details = [];
        if (usage?.promptTokens != null) details.push(`ورودی: ${usage.promptTokens}`);
        if (usage?.completionTokens != null) details.push(`خروجی: ${usage.completionTokens}`);
        if (usage?.cost != null) details.push(`هزینه گزارش‌شده: ${usage.cost}`);
        if (response.status === 'success') model.result.textContent = 'موفق';
        else if (response.status === 'empty') model.result.textContent = 'پاسخ خالی؛ نتیجه نامشخص';
        else model.result.textContent = `${response.httpStatus ? `HTTP ${response.httpStatus}: ` : ''}${response.message}`;
        if (details.length) model.result.textContent += ` · ${details.join('، ')}`;
        model.result.classList.add(response.status === 'success' ? 'ok' : response.status === 'empty' ? 'uncertain' : 'failed');
      } catch (error) { model.result.textContent = error.message; model.result.classList.add('failed'); }
    }
  } finally {
    checking = false;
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
    const result = codex
      ? await api('codex/provider', { baseUrl, apiKey, model: firstModel, revision, sourceProvider: provider?.id, source: provider?.source, sourceRevision: provider?.sourceRevision })
      : await api('providers', { id: provider?.source === 'opencode' ? provider.id : element('id').value.trim(), name: provider?.source === 'opencode' ? provider.name : element('name').value.trim(), baseUrl, apiKey, existingProvider: provider?.source === 'opencode' ? provider.id : undefined, sourceProvider: provider?.id, source: provider?.source, sourceRevision: provider?.sourceRevision, models, revision });
    if (request === providerRequest && identity === connectionIdentity()) currentRevision = result.revision;
    message(`تنظیمات ذخیره شد.${result.backup ? ` نسخه پشتیبان: ${result.backup}` : ''} برای اعمال تغییرات، ${codex ? 'Codex' : 'OpenCode'} را دوباره اجرا کنید.`);
    await status();
    await loadSharedProviders();
  } catch (error) { message(error.message, true); }
  finally { button.disabled = false; }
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
element('removeProvider').addEventListener('click', async () => {
  const button = element('removeProvider');
  if (button.disabled) return;
  const codex = selectedTarget() === 'codex';
  const id = element('existingProvider').value;
  const request = providerRequest;
  const revision = currentRevision;
  if (!currentRevision || (!codex && !id)) { message('تنظیمات یا ارائه‌دهنده انتخاب نشده است.', true); return; }
  const description = codex
    ? codexWillRestore ? 'آخرین نسخه پشتیبان تنظیمات Codex بازیابی می‌شود. از تنظیمات فعلی نیز نسخه پشتیبان گرفته می‌شود.' : 'ارائه‌دهنده OpenAI و مدل‌های وابسته حذف می‌شوند. از فایل فعلی نسخه پشتیبان گرفته می‌شود.'
    : `ارائه‌دهنده «${id}» و مدل‌های آن حذف می‌شوند. از فایل فعلی نسخه پشتیبان گرفته می‌شود.`;
  button.disabled = true;
  try {
    if (!await confirmRemoval(description)) return;
    if (request !== providerRequest || revision !== currentRevision) throw new Error('تنظیمات تغییر کرده؛ دوباره تلاش کنید.');
    const result = await api(codex ? 'codex/remove' : 'providers/remove', codex ? { revision } : { id, revision });
    if (request === providerRequest) currentRevision = result.revision;
    message(`${result.restored ? 'نسخه پشتیبان بازیابی شد.' : 'ارائه‌دهنده حذف شد.'}${result.backup ? ` پشتیبان تنظیمات قبلی: ${result.backup}` : ''}`);
    await status();
    await loadSharedProviders();
  } catch (error) { message(error.message, true); }
  finally { button.disabled = selectedTarget() === 'opencode' && !element('existingProvider').value; }
});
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
