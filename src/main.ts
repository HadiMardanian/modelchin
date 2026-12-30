import 'reflect-metadata';
import { BadGatewayException, BadRequestException, Body, Controller, GatewayTimeoutException, Get, Injectable, Module, Post, Req } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { applyEdits, modify, parse, ParseError } from 'jsonc-parser';
import { getStaticTOMLValue, parseTOML } from 'toml-eslint-parser';
import { createHash, randomBytes } from 'node:crypto';
import { constants, promises as fs } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Request } from 'express';
import { downloadLinks } from './downloads.js';

type ProviderInput = { id: string; name: string; baseUrl: string; apiKey: string; models: string[]; revision: string; existingProvider?: string; source?: 'codex' | 'opencode'; sourceRevision?: string; sourceProvider?: string };
type ConnectionInput = { baseUrl?: string; apiKey?: string; existingProvider?: string; target?: 'codex' | 'opencode'; revision?: string; model?: string };
type CodexInput = { baseUrl: string; apiKey: string; model: string; revision: string; existingProvider?: string; source?: 'codex' | 'opencode'; sourceRevision?: string; sourceProvider?: string };
type EditProviderInput = { source: 'codex' | 'opencode'; id: string; revision: string; name: string; baseUrl: string; apiKey?: string };
type Config = { provider?: Record<string, Record<string, any>>; [key: string]: any };

function configPath(): string {
  return process.env.OPENCODE_CONFIG || join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'opencode', 'opencode.json');
}

function revision(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

function validUrl(value: unknown): string {
  if (typeof value !== 'string') throw new BadRequestException('نشانی سرویس درست نیست.');
  let url: URL;
  try { url = new URL(value); } catch { throw new BadRequestException('نشانی سرویس درست نیست.'); }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new BadRequestException('نشانی سرویس باید با http یا https شروع شود و بخش ورود یا تنظیمات اضافه نداشته باشد.');
  }
  return url.toString().replace(/\/+$/, '');
}

function displayUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return '';
    url.username = ''; url.password = ''; url.search = ''; url.hash = '';
    return url.toString().replace(/\/+$/, '');
  } catch { return ''; }
}

function tomlNodes(text: string): any[] {
  try { return (parseTOML(text).body[0] as any).body; }
  catch { throw new BadRequestException('تنظیمات فعلی ChatGPT سالم نیست؛ لطفاً پیش از ادامه آن را بررسی کنید.'); }
}

function tomlValue(text: string): any {
  try { return getStaticTOMLValue(parseTOML(text)); }
  catch { throw new BadRequestException('تنظیمات فعلی ChatGPT سالم نیست؛ لطفاً پیش از ادامه آن را بررسی کنید.'); }
}

function setToml(text: string, section: string[], key: string, value: string, preserve = false): string {
  const nodes = tomlNodes(text);
  const table = section.length ? nodes.find(node => node.type === 'TOMLTable' && node.kind === 'standard' && JSON.stringify(node.resolvedKey) === JSON.stringify(section)) : undefined;
  const container = section.length ? table?.body || [] : nodes.filter(node => node.type === 'TOMLKeyValue');
  const existing = container.find((node: any) => node.type === 'TOMLKeyValue' && node.key.keys.length === 1 && (node.key.keys[0].name ?? node.key.keys[0].value) === key);
  const data = tomlValue(text);
  let parent = data;
  for (const part of section) parent = parent?.[part];
  if (existing) {
    if (preserve) return text;
    return text.slice(0, existing.value.range[0]) + value + text.slice(existing.value.range[1]);
  }
  if (parent && Object.hasOwn(parent, key)) throw new BadRequestException('برنامه نمی‌تواند تنظیمات فعلی ChatGPT را خودکار تغییر دهد.');
  if (!section.length) {
    const firstTable = nodes.find(node => node.type === 'TOMLTable');
    const position = firstTable ? text.lastIndexOf('\n', firstTable.range[0] - 1) + 1 : text.length;
    const prefix = position > 0 && text[position - 1] !== '\n' ? '\n' : '';
    return text.slice(0, position) + `${prefix}${key} = ${value}\n` + text.slice(position);
  }
  if (table) {
    const endLine = text.indexOf('\n', table.range[1]);
    const position = endLine === -1 ? text.length : endLine + 1;
    const prefix = position > 0 && text[position - 1] !== '\n' ? '\n' : '';
    return text.slice(0, position) + `${prefix}${key} = ${value}\n` + text.slice(position);
  }
  const prefix = text && !text.endsWith('\n') ? '\n' : '';
  return `${text}${prefix}\n[${section.join('.')}]\n${key} = ${value}\n`;
}

function removeCodexProvider(text: string): string {
  const data = tomlValue(text);
  const nodes = tomlNodes(text);
  const tables = nodes.filter(node => node.type === 'TOMLTable' && node.resolvedKey?.[0] === 'model_providers' && node.resolvedKey?.[1] === 'OpenAI');
  if (!tables.length && data.model_providers?.OpenAI) throw new BadRequestException('برنامه نمی‌تواند این سرویس را خودکار حذف کند.');
  if (!tables.length) throw new BadRequestException('سرویس OpenAI در تنظیمات ChatGPT پیدا نشد.');
  const remove = [...tables];
  if (data.model_provider === 'OpenAI') {
    for (const key of ['model_provider', 'model', 'review_model']) {
      const node = nodes.find(item => item.type === 'TOMLKeyValue' && item.key.keys.length === 1 && (item.key.keys[0].name ?? item.key.keys[0].value) === key);
      if (!node && Object.hasOwn(data, key)) throw new BadRequestException('برنامه نمی‌تواند این مدل را خودکار حذف کند.');
      if (node) remove.push(node);
    }
  }
  const ranges = remove.map(node => {
    const start = text.lastIndexOf('\n', node.range[0] - 1) + 1;
    const lineEnd = text.indexOf('\n', node.range[1]);
    return [start, lineEnd === -1 ? text.length : lineEnd + 1];
  }).sort((first, second) => second[0] - first[0]);
  let output = text;
  for (const [start, end] of ranges) output = output.slice(0, start) + output.slice(end);
  tomlValue(output);
  return output;
}

@Injectable()
class OpenCodeAdapter {
  async read() {
    const path = resolve(configPath());
    let text: string;
    let exists = true;
    try { text = await fs.readFile(path, 'utf8'); }
    catch (error: any) {
      if (error.code !== 'ENOENT') throw error;
      exists = false;
      text = '{}';
    }
    const errors: ParseError[] = [];
    const config = parse(text, errors, { allowTrailingComma: true }) as Config;
    if (errors.length || !config || typeof config !== 'object' || Array.isArray(config)) throw new BadRequestException('تنظیمات فعلی OpenCode سالم نیست؛ لطفاً آن را بررسی کنید.');
    if (config.provider !== undefined && (!config.provider || typeof config.provider !== 'object' || Array.isArray(config.provider))) throw new BadRequestException('بخش سرویس‌ها در تنظیمات OpenCode درست نیست.');
    return { path, text, config, exists, revision: revision(text) };
  }

  async save(input: ProviderInput) {
    if (!input || typeof input.id !== 'string' || !input.id.trim() || (!input.existingProvider && !/^[a-z0-9][a-z0-9_-]*$/.test(input.id)) || typeof input.name !== 'string' || !input.name.trim() || (!input.existingProvider && (typeof input.apiKey !== 'string' || !input.apiKey.trim())) || !Array.isArray(input.models) || !input.models.length || input.models.some(model => typeof model !== 'string' || !model.trim())) throw new BadRequestException('نام کوتاه، نام سرویس، کلید API و دست‌کم یک مدل لازم است.');
    if (['__proto__', 'constructor', 'prototype'].includes(input.id) || input.models.some(model => ['__proto__', 'constructor', 'prototype'].includes(model))) throw new BadRequestException('نام کوتاه انتخاب‌شده درست نیست.');
    const current = await this.read();
    if (input.revision !== current.revision) throw new BadRequestException('تنظیمات تغییر کرده است؛ صفحه را تازه‌سازی کنید.');
    if (input.existingProvider && (input.existingProvider !== input.id || !Object.hasOwn(current.config.provider || {}, input.id))) throw new BadRequestException('سرویس انتخاب‌شده در تنظیمات پیدا نشد.');
    if (input.source === 'codex' && Object.hasOwn(current.config.provider || {}, input.id)) throw new BadRequestException('این نام کوتاه قبلاً برای OpenCode استفاده شده است؛ نام دیگری انتخاب کنید.');
    const existing = current.config.provider?.[input.id] || {};
    const models = { ...(existing.models || {}) };
    for (const id of input.models) models[id] = models[id] || { name: id };
    const provider = input.existingProvider
      ? { ...existing, models }
      : { ...existing, name: input.name.trim(), npm: '@ai-sdk/openai-compatible', options: { ...(existing.options || {}), baseURL: validUrl(input.baseUrl), apiKey: input.apiKey }, models };
    const output = applyEdits(current.text, modify(current.text, ['provider', input.id], provider, { formattingOptions: { insertSpaces: true, tabSize: 2 } }));
    await fs.mkdir(dirname(current.path), { recursive: true });
    const temporary = `${current.path}.tmp-${randomBytes(8).toString('hex')}`;
    let backup: string | undefined;
    try {
      await fs.writeFile(temporary, output, { mode: 0o600, flag: 'wx' });
      if (revision((await this.read()).text) !== current.revision) throw new BadRequestException('تنظیمات هم‌زمان تغییر کرد؛ دوباره تلاش کنید.');
      if (current.exists) {
        backup = `${current.path}.backup-${Date.now()}-${randomBytes(4).toString('hex')}`;
        await fs.copyFile(current.path, backup, constants.COPYFILE_EXCL);
        await fs.chmod(backup, 0o600);
      }
      await fs.rename(temporary, current.path);
    } finally { await fs.rm(temporary, { force: true }); }
    return { path: current.path, backup, revision: revision(output) };
  }

  async remove(input: { id: string; revision: string }) {
    if (!input || typeof input.id !== 'string' || !input.id || typeof input.revision !== 'string') throw new BadRequestException('یک سرویس معتبر انتخاب کنید.');
    const current = await this.read();
    if (input.revision !== current.revision) throw new BadRequestException('تنظیمات تغییر کرده است؛ دوباره تلاش کنید.');
    if (!current.exists || !Object.hasOwn(current.config.provider || {}, input.id)) throw new BadRequestException('این سرویس در تنظیمات پیدا نشد.');
    const output = applyEdits(current.text, modify(current.text, ['provider', input.id], undefined, { formattingOptions: { insertSpaces: true, tabSize: 2 } }));
    const temporary = `${current.path}.tmp-${randomBytes(8).toString('hex')}`;
    const backup = `${current.path}.backup-${Date.now()}-${randomBytes(4).toString('hex')}`;
    try {
      await fs.writeFile(temporary, output, { mode: 0o600, flag: 'wx' });
      const latest = await this.read();
      if (!latest.exists || latest.revision !== current.revision) throw new BadRequestException('تنظیمات هم‌زمان تغییر کرد؛ دوباره تلاش کنید.');
      await fs.copyFile(current.path, backup, constants.COPYFILE_EXCL);
      await fs.chmod(backup, 0o600);
      await fs.rename(temporary, current.path);
    } finally { await fs.rm(temporary, { force: true }); }
    return { path: current.path, backup, revision: revision(output) };
  }
}

@Injectable()
class CodexAdapter {
  async read() {
    const path = resolve(process.env.CODEX_HOME || join(homedir(), '.codex'), 'config.toml');
    try {
      const text = await fs.readFile(path, 'utf8');
      return { path, text, exists: true, revision: revision(text) };
    } catch (error: any) {
      if (error.code !== 'ENOENT') throw error;
      return { path, text: '', exists: false, revision: revision('') };
    }
  }

  async save(input: CodexInput) {
    const baseUrl = validUrl(input?.baseUrl);
    if (typeof input?.apiKey !== 'string' || !input.apiKey.trim() || typeof input?.model !== 'string' || !input.model.trim()) throw new BadRequestException('کلید API و یک مدل معتبر لازم است.');
    const current = await this.read();
    if (current.revision !== input.revision) throw new BadRequestException('تنظیمات ChatGPT تغییر کرده است؛ دوباره تلاش کنید.');
    const value = (text: string) => JSON.stringify(text);
    let output = current.text;
    const settings: Array<[string[], string, string, boolean?]> = [
      [[], 'model_provider', '"OpenAI"'], [[], 'model', value(input.model), true], [[], 'review_model', value(input.model), true],
      [[], 'web_search', '"live"', true], [[], 'model_reasoning_effort', '"low"', true],
      [['sandbox_workspace_write'], 'network_access', 'true', true],
      [['model_providers', 'OpenAI'], 'name', '"OpenAI"'], [['model_providers', 'OpenAI'], 'base_url', value(baseUrl)],
      [['model_providers', 'OpenAI'], 'model_catalog_url', value(`${baseUrl}/models`)], [['model_providers', 'OpenAI'], 'wire_api', '"responses"'],
      [['model_providers', 'OpenAI'], 'requires_openai_auth', 'false'], [['model_providers', 'OpenAI'], 'experimental_bearer_token', value(input.apiKey)],
      [['model_providers', 'OpenAI'], 'http_headers', '{ "x-openai-actor-authorization" = "local-image-extension" }', true],
      [['features'], 'api_key_model_discovery', 'true', true], [['features'], 'image_generation', 'true', true], [['features'], 'goals', 'true', true],
    ];
    for (const [section, key, setting, preserve] of settings) output = setToml(output, section, key, setting, preserve);
    tomlValue(output);
    await fs.mkdir(dirname(current.path), { recursive: true });
    const temporary = `${current.path}.tmp-${randomBytes(8).toString('hex')}`;
    let backup: string | undefined;
    try {
      await fs.writeFile(temporary, output, { mode: 0o600, flag: 'wx' });
      const latest = await this.read();
      if (latest.revision !== current.revision || latest.exists !== current.exists) throw new BadRequestException('تنظیمات ChatGPT هم‌زمان تغییر کرد؛ دوباره تلاش کنید.');
      if (current.exists) {
        backup = `${current.path}.backup-${Date.now()}-${randomBytes(4).toString('hex')}`;
        await fs.copyFile(current.path, backup, constants.COPYFILE_EXCL);
        await fs.chmod(backup, 0o600);
      }
      await fs.rename(temporary, current.path);
    } finally { await fs.rm(temporary, { force: true }); }
    return { path: current.path, backup, revision: revision(output) };
  }

  async backups(path: string) {
    let names: string[];
    try { names = await fs.readdir(dirname(path)); }
    catch (error: any) { if (error.code === 'ENOENT') return []; throw error; }
    return names.filter(name => /^config\.toml\.backup-\d+-[0-9a-f]{8}$/.test(name)).sort((first, second) => Number(second.split('-')[1]) - Number(first.split('-')[1]));
  }

  async remove(input: { revision: string }) {
    const current = await this.read();
    if (!input || current.revision !== input.revision) throw new BadRequestException('تنظیمات ChatGPT تغییر کرده است؛ دوباره تلاش کنید.');
    const backups = await this.backups(current.path);
    let output: string;
    let restored: string | undefined;
    if (backups.length) {
      restored = join(dirname(current.path), backups[0]);
      const backupStats = await fs.lstat(restored);
      if (!backupStats.isFile()) throw new BadRequestException('فایل پشتیبان معتبر نیست.');
      output = await fs.readFile(restored, 'utf8');
    } else {
      if (!current.exists) throw new BadRequestException('هنوز تنظیماتی برای ChatGPT ذخیره نشده است.');
      output = removeCodexProvider(current.text);
    }
    const temporary = `${current.path}.tmp-${randomBytes(8).toString('hex')}`;
    let backup: string | undefined;
    try {
      await fs.writeFile(temporary, output, { mode: 0o600, flag: 'wx' });
      const latest = await this.read();
      if (latest.revision !== current.revision || latest.exists !== current.exists) throw new BadRequestException('تنظیمات ChatGPT هم‌زمان تغییر کرد؛ دوباره تلاش کنید.');
      if (current.exists) {
        backup = `${current.path}.before-delete-${Date.now()}-${randomBytes(4).toString('hex')}`;
        await fs.copyFile(current.path, backup, constants.COPYFILE_EXCL);
        await fs.chmod(backup, 0o600);
      }
      await fs.rename(temporary, current.path);
    } finally { await fs.rm(temporary, { force: true }); }
    return { path: current.path, backup, restored, revision: revision(output) };
  }
}

@Controller('api')
class AppController {
  constructor(private readonly adapter: OpenCodeAdapter, private readonly codex: CodexAdapter) {}

  @Get('downloads')
  downloads() {
    return downloadLinks(process.platform, process.arch);
  }

  @Post('shared-providers/edit')
  async editProvider(@Body() body: EditProviderInput, @Req() request: Request) {
    if (request.headers['x-subai-local'] !== '1') throw new BadRequestException('درخواست معتبر نیست.');
    if (!body || !['opencode', 'codex'].includes(body.source) || typeof body.id !== 'string' || !body.id || typeof body.revision !== 'string' || typeof body.name !== 'string' || !body.name.trim() || (body.apiKey !== undefined && typeof body.apiKey !== 'string')) throw new BadRequestException('اطلاعات سرویس معتبر نیست.');
    const baseUrl = validUrl(body.baseUrl);
    const adapter = body.source === 'codex' ? this.codex : this.adapter;
    const current = await adapter.read();
    if (!current.exists || current.revision !== body.revision) throw new BadRequestException('تنظیمات تغییر کرده است؛ دوباره سرویس را انتخاب کنید.');
    let output: string;
    if (body.source === 'opencode') {
      const config = (current as Awaited<ReturnType<OpenCodeAdapter['read']>>).config;
      if (!Object.hasOwn(config.provider || {}, body.id)) throw new BadRequestException('این سرویس در تنظیمات پیدا نشد.');
      const provider = config.provider![body.id];
      if (!provider || typeof provider !== 'object' || Array.isArray(provider)) throw new BadRequestException('اطلاعات این سرویس در تنظیمات درست نیست.');
      const options = provider.options && typeof provider.options === 'object' && !Array.isArray(provider.options) ? provider.options : {};
      const updated = { ...provider, name: body.name.trim(), options: { ...options, baseURL: baseUrl, ...(body.apiKey?.trim() ? { apiKey: body.apiKey.trim() } : {}) } };
      output = applyEdits(current.text, modify(current.text, ['provider', body.id], updated, { formattingOptions: { insertSpaces: true, tabSize: 2 } }));
    } else {
      if (body.id !== 'OpenAI') throw new BadRequestException('این سرویس ChatGPT پیدا نشد.');
      const provider = tomlValue(current.text)?.model_providers?.OpenAI;
      if (!provider || typeof provider !== 'object' || Array.isArray(provider)) throw new BadRequestException('این سرویس در تنظیمات پیدا نشد.');
      const section = ['model_providers', 'OpenAI'];
      output = setToml(current.text, section, 'name', JSON.stringify(body.name.trim()));
      output = setToml(output, section, 'base_url', JSON.stringify(baseUrl));
      if (typeof provider.base_url === 'string' && provider.model_catalog_url === `${provider.base_url.replace(/\/+$/, '')}/models`) output = setToml(output, section, 'model_catalog_url', JSON.stringify(`${baseUrl}/models`));
      if (body.apiKey?.trim()) output = setToml(output, section, 'experimental_bearer_token', JSON.stringify(body.apiKey.trim()));
      tomlValue(output);
    }
    const temporary = `${current.path}.tmp-${randomBytes(8).toString('hex')}`;
    const backup = `${current.path}.backup-${Date.now()}-${randomBytes(4).toString('hex')}`;
    try {
      await fs.writeFile(temporary, output, { mode: 0o600, flag: 'wx' });
      const latest = await adapter.read();
      if (!latest.exists || latest.revision !== current.revision) throw new BadRequestException('تنظیمات هم‌زمان تغییر کرد؛ دوباره تلاش کنید.');
      await fs.copyFile(current.path, backup, constants.COPYFILE_EXCL);
      await fs.chmod(backup, 0o600);
      await fs.rename(temporary, current.path);
    } finally { await fs.rm(temporary, { force: true }); }
    return { path: current.path, backup, revision: revision(output) };
  }

  @Get('shared-providers')
  async sharedProviders() {
    const [opencode, codex] = await Promise.allSettled([this.adapter.read(), this.codex.read()]);
    const providers: Array<{ id: string; name: string; source: 'opencode' | 'codex'; sourceRevision: string; baseUrl: string; hasApiKey: boolean }> = [];
    const errors: string[] = [];
    if (opencode.status === 'fulfilled') {
      for (const [id, value] of Object.entries(opencode.value.config.provider || {})) {
        if (!value || typeof value !== 'object') continue;
        providers.push({ id, name: typeof value.name === 'string' && value.name.trim() ? value.name : id, source: 'opencode', sourceRevision: opencode.value.revision, baseUrl: displayUrl(value.options?.baseURL), hasApiKey: typeof value.options?.apiKey === 'string' && !!value.options.apiKey.trim() });
      }
    } else errors.push('خواندن سرویس‌های OpenCode ممکن نشد.');
    if (codex.status === 'fulfilled') {
      try {
        const value = codex.value.exists ? tomlValue(codex.value.text)?.model_providers?.OpenAI : null;
        if (value && typeof value === 'object' && !Array.isArray(value)) providers.push({ id: 'OpenAI', name: typeof value.name === 'string' && value.name.trim() ? value.name : 'OpenAI', source: 'codex', sourceRevision: codex.value.revision, baseUrl: displayUrl(value.base_url), hasApiKey: typeof value.experimental_bearer_token === 'string' && !!value.experimental_bearer_token.trim() });
      } catch { errors.push('خواندن سرویس‌های ChatGPT ممکن نشد.'); }
    } else errors.push('خواندن سرویس‌های ChatGPT ممکن نشد.');
    return { providers, errors };
  }

  @Get('status')
  async status() {
    const config = await this.adapter.read();
    return { path: config.path, exists: config.exists, revision: config.revision, providers: Object.keys(config.config.provider || {}) };
  }

  @Post('providers/details')
  async providerDetails(@Body() body: { id: string; revision: string }, @Req() request: Request) {
    if (request.headers['x-subai-local'] !== '1') throw new BadRequestException('درخواست معتبر نیست.');
    const current = await this.adapter.read();
    if (!body || body.revision !== current.revision) throw new BadRequestException('تنظیمات تغییر کرده است؛ صفحه را تازه‌سازی کنید.');
    if (typeof body.id !== 'string' || !Object.hasOwn(current.config.provider || {}, body.id)) throw new BadRequestException('این سرویس در تنظیمات پیدا نشد.');
    const provider = current.config.provider![body.id];
    return { id: body.id, name: typeof provider.name === 'string' && provider.name.trim() ? provider.name : body.id, baseUrl: typeof provider.options?.baseURL === 'string' ? provider.options.baseURL : '', hasApiKey: typeof provider.options?.apiKey === 'string' && !!provider.options.apiKey.trim() };
  }

  private async connection(body: ConnectionInput) {
    if (body?.existingProvider) {
      if (body.target === 'codex') {
        const current = await this.codex.read();
        if (body.revision !== current.revision) throw new BadRequestException('تنظیمات ChatGPT تغییر کرده است؛ دوباره سرویس را انتخاب کنید.');
        if (body.existingProvider !== 'OpenAI') throw new BadRequestException('این سرویس ChatGPT پیدا نشد.');
        const provider = tomlValue(current.text)?.model_providers?.OpenAI;
        if (!provider || typeof provider !== 'object' || Array.isArray(provider)) throw new BadRequestException('سرویس OpenAI در تنظیمات ChatGPT پیدا نشد.');
        if (typeof provider.base_url !== 'string' || !provider.base_url.trim()) throw new BadRequestException('نشانی این سرویس در تنظیمات ChatGPT ذخیره نشده است.');
        if (typeof provider.experimental_bearer_token !== 'string' || !provider.experimental_bearer_token.trim()) throw new BadRequestException('کلید API این سرویس در تنظیمات ChatGPT ذخیره نشده است؛ برای وارد کردن اطلاعات تازه، «افزودن سرویس جدید» را انتخاب کنید.');
        return { baseUrl: validUrl(provider.base_url), apiKey: provider.experimental_bearer_token };
      }
      const current = await this.adapter.read();
      if (body.revision !== current.revision) throw new BadRequestException('تنظیمات تغییر کرده است؛ دوباره سرویس را انتخاب کنید.');
      if (typeof body.existingProvider !== 'string' || !Object.hasOwn(current.config.provider || {}, body.existingProvider)) throw new BadRequestException('این سرویس در تنظیمات پیدا نشد.');
      const options = current.config.provider![body.existingProvider]?.options;
      if (typeof options?.baseURL !== 'string' || !options.baseURL.trim()) throw new BadRequestException('نشانی این سرویس در تنظیمات ذخیره نشده است.');
      if (typeof options?.apiKey !== 'string' || !options.apiKey.trim()) throw new BadRequestException('کلید API این سرویس در تنظیمات ذخیره نشده است.');
      const environmentKey = options.apiKey.match(/^\{env:([A-Za-z_][A-Za-z0-9_]*)\}$/);
      const apiKey = environmentKey ? process.env[environmentKey[1]] : options.apiKey;
      if (!apiKey) throw new BadRequestException('کلید API این سرویس از تنظیمات سیستم خوانده نشد؛ مقدار آن را بررسی کنید.');
      return { baseUrl: validUrl(options.baseURL), apiKey };
    }
    const baseUrl = validUrl(body?.baseUrl);
    if (typeof body?.apiKey !== 'string' || !body.apiKey.trim()) throw new BadRequestException('کلید API را وارد کنید.');
    return { baseUrl, apiKey: body.apiKey };
  }

  @Get('codex/status')
  async codexStatus() {
    const config = await this.codex.read();
    const backups = await this.codex.backups(config.path);
    const data = config.exists ? tomlValue(config.text) : {};
    const provider = data?.model_providers?.OpenAI;
    const existingProvider = provider && typeof provider === 'object' && !Array.isArray(provider) ? {
      id: 'OpenAI', name: typeof provider.name === 'string' && provider.name.trim() ? provider.name : 'OpenAI',
      baseUrl: typeof provider.base_url === 'string' ? provider.base_url : '',
      hasApiKey: typeof provider.experimental_bearer_token === 'string' && !!provider.experimental_bearer_token.trim(),
    } : null;
    return { path: config.path, exists: config.exists, revision: config.revision, canRemove: config.exists || backups.length > 0, willRestore: backups.length > 0, existingProvider };
  }

  @Post('codex/provider')
  async saveCodex(@Body() body: CodexInput, @Req() request: Request) {
    if (request.headers['x-subai-local'] !== '1') throw new BadRequestException('درخواست معتبر نیست.');
    const savedConnection = body?.sourceProvider ? await this.connection({ existingProvider: body.sourceProvider, target: body.source, revision: body.sourceRevision }) : body?.existingProvider ? await this.connection({ ...body, target: 'codex' }) : null;
    return this.codex.save(savedConnection ? { ...body, ...savedConnection } : body);
  }

  @Post('codex/remove')
  async removeCodex(@Body() body: { revision: string }, @Req() request: Request) {
    if (request.headers['x-subai-local'] !== '1') throw new BadRequestException('درخواست معتبر نیست.');
    return this.codex.remove(body);
  }

  @Post('models')
  async models(@Body() body: ConnectionInput, @Req() request: Request) {
    if (request.headers['x-subai-local'] !== '1') throw new BadRequestException('درخواست معتبر نیست.');
    const { baseUrl, apiKey } = await this.connection(body);
    let response: Response | undefined;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        response = await fetch(`${baseUrl}/models`, { headers: { Authorization: `Bearer ${apiKey}` }, signal: AbortSignal.timeout(20000), redirect: 'error' });
      } catch (error) {
        if (error instanceof Error && error.name === 'TimeoutError') {
          if (attempt === 0) { await new Promise(resolve => setTimeout(resolve, 500)); continue; }
          throw new GatewayTimeoutException('دریافت فهرست مدل‌ها بیش از حد طول کشید. اتصال اینترنت یا وضعیت سرویس را بررسی کنید.');
        }
        throw new BadGatewayException('اتصال به سرویس برقرار نشد. نشانی سرویس و اتصال اینترنت را بررسی کنید.');
      }
      if ([502, 503, 504].includes(response.status) && attempt === 0) {
        await response.body?.cancel();
        await new Promise(resolve => setTimeout(resolve, 500));
        continue;
      }
      break;
    }
    if (!response) throw new BadGatewayException('گرفتن فهرست مدل‌ها ممکن نشد.');
    if (!response.ok) {
      if ([502, 503, 504].includes(response.status)) {
        const requestId = response.headers.get('x-request-id');
        const reference = requestId && /^[a-zA-Z0-9_.-]{1,100}$/.test(requestId) ? ` کد پیگیری: ${requestId}` : '';
        throw new BadGatewayException(`سرویس پس از تلاش دوباره پاسخ درست نداد (کد ${response.status}).${reference}`);
      }
      throw new BadRequestException(`گرفتن مدل‌ها ممکن نشد (کد ${response.status}).`);
    }
    const result: any = await response.json().catch(() => null);
    if (!Array.isArray(result?.data)) throw new BadRequestException('پاسخ سرویس برای فهرست مدل‌ها درست نیست.');
    return { models: result.data.filter((model: any) => typeof model?.id === 'string' && model.id.trim()).map((model: any) => ({ id: model.id, name: typeof model.display_name === 'string' ? model.display_name : model.id })) };
  }

  @Post('healthcheck')
  async healthcheck(@Body() body: ConnectionInput, @Req() request: Request) {
    if (request.headers['x-subai-local'] !== '1') throw new BadRequestException('درخواست معتبر نیست.');
    const { baseUrl, apiKey } = await this.connection(body);
    if (typeof body?.model !== 'string' || !body.model.trim()) throw new BadRequestException('یک مدل معتبر انتخاب کنید.');
    let response: Response;
    try {
      response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: body.model, messages: [{ role: 'user', content: '.' }], max_tokens: 1 }),
        signal: AbortSignal.timeout(30000),
        redirect: 'error',
      });
    } catch {
      return { status: 'connection_error', message: 'اتصال برقرار نشد یا زمان درخواست تمام شد.' };
    }
    const result: any = await response.json().catch(() => null);
    if (!response.ok) {
      const upstreamMessage = typeof result?.error?.message === 'string' ? result.error.message.split(apiKey).join('[REDACTED]').slice(0, 500) : '';
      return { status: 'error', httpStatus: response.status, message: upstreamMessage || `خطای سرویس (کد ${response.status})` };
    }
    if (!Array.isArray(result?.choices) || !result.choices.length || !result.choices[0]?.message) return { status: 'invalid_response', httpStatus: response.status, message: 'پاسخ سرویس درست نیست.' };
    const choice = result.choices[0];
    const content = choice.message.content;
    return {
      status: typeof content === 'string' && content.trim() ? 'success' : 'empty',
      httpStatus: response.status,
      finishReason: typeof choice.finish_reason === 'string' ? choice.finish_reason : null,
      usage: result.usage && typeof result.usage === 'object' ? {
        promptTokens: typeof result.usage.prompt_tokens === 'number' ? result.usage.prompt_tokens : null,
        completionTokens: typeof result.usage.completion_tokens === 'number' ? result.usage.completion_tokens : null,
        cost: typeof result.usage.cost === 'number' ? result.usage.cost : null,
      } : null,
    };
  }

  @Post('providers')
  async save(@Body() body: ProviderInput, @Req() request: Request) {
    if (request.headers['x-subai-local'] !== '1') throw new BadRequestException('درخواست معتبر نیست.');
    if (!body?.sourceProvider) return this.adapter.save(body);
    const savedConnection = await this.connection({ existingProvider: body.sourceProvider, target: body.source, revision: body.sourceRevision });
    if (body.source === 'codex') {
      const current = await this.adapter.read();
      if (body.revision !== current.revision) throw new BadRequestException('تنظیمات تغییر کرده است؛ صفحه را تازه‌سازی کنید.');
      let id = 'codex-openai';
      let suffix = 2;
      while (Object.hasOwn(current.config.provider || {}, id)) id = `codex-openai-${suffix++}`;
      body = { ...body, id };
    }
    return this.adapter.save({ ...body, ...savedConnection });
  }

  @Post('providers/remove')
  async remove(@Body() body: { id: string; revision: string }, @Req() request: Request) {
    if (request.headers['x-subai-local'] !== '1') throw new BadRequestException('درخواست معتبر نیست.');
    return this.adapter.remove(body);
  }
}

@Module({ controllers: [AppController], providers: [OpenCodeAdapter, CodexAdapter] })
class AppModule {}

export async function startServer(port = 0) {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.use((request: Request, response: any, next: () => void) => {
    const host = request.headers.host;
    if (!host || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return response.status(403).end();
    const origin = request.headers.origin;
    if (origin && origin !== `http://${host}`) return response.status(403).end();
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.useStaticAssets(join(dirname(fileURLToPath(import.meta.url)), '..', 'public'));
  await app.listen(port, '127.0.0.1');
  return app;
}
