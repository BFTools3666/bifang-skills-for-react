import { cpSync, lstatSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);
const modes = new Set(['none', 'create', 'existing']);
const semver = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/u;

export function readJson(root, file) {
  return JSON.parse(readFileSync(path.join(root, file), 'utf8'));
}

export function writeJson(root, file, value) {
  writeFileSync(path.join(root, file), JSON.stringify(value, null, 2) + '\n');
}

function serviceUrl(value, key, requireHttps) {
  if (value === undefined || value === '') return '';
  if (typeof value !== 'string' || /[\s\u0000-\u001f\u007f"'#?]/u.test(value)) {
    throw new Error(key + ' 应为无凭据的 HTTP(S) 地址');
  }
  const url = URL.parse(value);
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      (requireHttps && url.protocol === 'http:' && !loopback.has(url.hostname))) {
    throw new Error(key + ' 应为无凭据的 HTTP(S) 地址，正式远端使用 HTTPS');
  }
  return url.href.replace(/\/+$/u, '');
}

export function validateFrontendOptions({ options = {}, plan, identity }) {
  for (const key of Object.keys(options)) {
    if (!['description', 'descriptionZh', 'primaryColor', 'serverMode', 'devBaseUrl', 'developmentBaseUrl',
      'testBaseUrl', 'betaBaseUrl', 'releaseBaseUrl'].includes(key)) {
      throw new Error('未知前端选项：' + key);
    }
  }
  const serverSelected = plan.steps.some(step => step.workspaceRole === 'backend' || step.id === 'go-server.adapter');
  const serverMode = options.serverMode ?? (serverSelected ? 'create' : 'none');
  if (!modes.has(serverMode)) throw new Error('serverMode 请选择 none、create 或 existing');
  if (serverMode === 'create' && !serverSelected) throw new Error('serverMode=create 需要选择 go-server.adapter');
  if (options.devBaseUrl !== undefined && options.developmentBaseUrl !== undefined &&
      options.devBaseUrl !== options.developmentBaseUrl) throw new Error('devBaseUrl 与旧字段 developmentBaseUrl 冲突');
  const baseUrls = {
    dev: serviceUrl(options.devBaseUrl ?? options.developmentBaseUrl ??
      (serverMode === 'create' ? 'http://127.0.0.1:8080' : ''), 'devBaseUrl', false),
    test: serviceUrl(options.testBaseUrl, 'testBaseUrl', false),
    beta: serviceUrl(options.betaBaseUrl, 'betaBaseUrl', true),
    release: serviceUrl(options.releaseBaseUrl, 'releaseBaseUrl', true),
  };
  if (serverMode === 'none' && Object.values(baseUrls).some(Boolean)) throw new Error('serverMode=none 不能配置服务地址');
  if (serverMode !== 'none' && !baseUrls.dev) throw new Error('服务接线需要 devBaseUrl');
  const description = options.description ?? identity.nameEn;
  const descriptionZh = options.descriptionZh ?? identity.nameZh;
  for (const value of [description, descriptionZh]) {
    if (typeof value !== 'string' || !value.trim() || value !== value.trim() || /[\u0000-\u001f\u007f]/u.test(value)) {
      throw new Error('项目描述须为非空单行文本');
    }
  }
  const color = options.primaryColor ?? '#5B5BD6';
  if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/iu.test(color)) throw new Error('primaryColor 应为 #RRGGBB');
  return { baseUrls, serverMode, description, descriptionZh, color };
}

export const validateBackendOptions = validateFrontendOptions;

/** 把源模板的三个服务模式落到成员内，公开地址不写入 Harness 清单。 */
export function initializeFrontend({ root, identity, plan, options }, host, prefix, assets) {
  const { serverMode, baseUrls, description, descriptionZh, color } = validateFrontendOptions({ options, plan, identity });
  const id = identity.projectId + '_' + host;
  const member = path.join(root, id);
  cpSync(path.join(assets, 'seed'), member, { recursive: true, errorOnExist: true, force: false });
  if (serverMode === 'none') cpSync(path.join(assets, 'local'), member, { recursive: true });
  if (serverMode === 'create') {
    cpSync(path.join(assets, 'workspace'), member, { recursive: true });
    const runtime = path.join(member, 'src/data/api/client/httpRuntime.ts');
    const text = readFileSync(runtime, 'utf8');
    const anchor = 'client ??= createHttpClient({';
    if (text.split(anchor).length !== 2) throw new Error('HTTP 模板接线点变化');
    writeFileSync(runtime, 'import { requestGoTransport } from "./goTransport"\n' +
      text.replace(anchor, anchor + '\n    fetch: requestGoTransport,'));
  }
  for (const [profile, url] of Object.entries(baseUrls)) {
    const file = path.join(member, '.env.' + profile);
    const key = prefix + '_API_BASE_URL=';
    const source = readFileSync(file, 'utf8');
    if (!source.split('\n').includes(key)) throw new Error('环境模板缺少 ' + key);
    writeFileSync(file, source.replace(key + '\n', () => key + url + '\n'));
  }

  const manifest = readJson(member, 'package.json');
  const brand = {
    name: identity.nameEn, id, description, primaryColor: color,
    identity: {
      en: { projectName: identity.nameEn, projectDescription: description },
      zh: { projectName: identity.nameZh, projectDescription: descriptionZh },
    },
    ...(host === 'web' ? { logoPath: '/logo.png' } : {}),
  };
  writeFileSync(path.join(member, 'src/brand.ts'), 'export const BRAND = ' +
    JSON.stringify(brand, null, 2) + ' as const\n');
  return { member, id, brand, manifest, serverMode };
}

export function locateMember(root, host, markers) {
  const nested = path.join(root, path.basename(root) + '_' + host);
  const state = lstatSync(nested, { throwIfNoEntry: false });
  const member = state ? nested : root;
  if (state && !state.isDirectory()) throw new Error(host + ' 成员应为普通目录');
  for (const marker of markers) {
    let current = member;
    const parts = marker.split('/');
    for (const [index, part] of parts.entries()) {
      current = path.join(current, part);
      const entry = lstatSync(current, { throwIfNoEntry: false });
      if (!(index === parts.length - 1 ? entry?.isFile() : entry?.isDirectory())) {
        throw new Error(host + ' 成员缺少普通文件：' + marker);
      }
    }
  }
  return member;
}

export function manifestVersion(member, browser = false) {
  const { version } = readJson(member, 'package.json');
  if (typeof version !== 'string' || !semver.test(version) ||
      (browser && (version === '0.0.0' || version.split('.').some(part => Number(part) > 65535)))) {
    throw new Error('package.json.version 应为有效的三段版本号');
  }
  return version;
}
