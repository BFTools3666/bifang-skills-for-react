import { cpSync, lstatSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const stages = ['dev', 'test', 'beta', 'release'];
const semver = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/u;

export function readJson(root, file) {
  return JSON.parse(readFileSync(path.join(root, file), 'utf8'));
}

export function writeJson(root, file, value) {
  writeFileSync(path.join(root, file), JSON.stringify(value, null, 2) + '\n');
}

/** 后端参数由 Harness 统一校验后以 backend 传入，这里只校验端侧自有参数。 */
export function validateFrontendOptions({ options = {}, backend, identity }) {
  for (const key of Object.keys(options)) {
    if (!['description', 'descriptionZh', 'primaryColor'].includes(key)) throw new Error('未知前端选项：' + key);
  }
  const description = options.description ?? identity.nameEn;
  const descriptionZh = options.descriptionZh ?? identity.nameZh;
  for (const value of [description, descriptionZh]) {
    if (typeof value !== 'string' || !value.trim() || value !== value.trim() || /[\u0000-\u001f\u007f]/u.test(value)) {
      throw new Error('项目描述须为非空单行文本');
    }
  }
  const color = options.primaryColor ?? '#5B5BD6';
  if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/iu.test(color)) throw new Error('primaryColor 应为 #RRGGBB');
  return { serverMode: backend.serverMode, baseUrls: backend.baseUrls, description, descriptionZh, color };
}

/** 三端共用的 React 应用层：HTTP、存储、主题、分页、i18n 与可观测性。 */
export const sharedAppAssets = fileURLToPath(new URL('../assets/app/', import.meta.url));

/** 先铺共用层，再铺宿主层；种子两层不得重名，覆盖层允许宿主替换共用文件。 */
function copyLayer(layer, member, assets, seed = false) {
  for (const [index, base] of [sharedAppAssets, assets].entries()) {
    const source = path.join(base, layer);
    if (!lstatSync(source, { throwIfNoEntry: false })?.isDirectory()) continue;
    if (!seed) cpSync(source, member, { recursive: true });
    else if (index === 0) cpSync(source, member, { recursive: true, errorOnExist: true, force: false });
    else cpSync(source, member, { recursive: true, filter: (from, to) => {
      if (lstatSync(from).isFile() && lstatSync(to, { throwIfNoEntry: false })) {
        throw new Error('宿主种子与共用 React 层重名：' + path.relative(source, from).split(path.sep).join('/'));
      }
      return true;
    } });
  }
}

/** 把源模板的三个服务模式落到成员内，公开地址不写入 Harness 清单。 */
export function initializeFrontend({ root, identity, options, backend }, host, prefix, assets) {
  const { serverMode, baseUrls, description, descriptionZh, color } = validateFrontendOptions({ options, backend, identity });
  const id = identity.projectId + '_' + host;
  const member = path.join(root, id);
  copyLayer('seed', member, assets, true);
  if (serverMode === 'none') copyLayer('local', member, assets);
  const isGoWorkspaceBackend = serverMode === 'create'
    && (backend?.adapterId === undefined || backend.adapterId === 'go-server.adapter');
  if (isGoWorkspaceBackend) {
    copyLayer('workspace', member, assets);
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
    const parts = source.split(/(\r?\n)/u);
    const index = parts.indexOf(key);
    if (index < 0) throw new Error('环境模板缺少 ' + key);
    parts[index] = key + url;
    writeFileSync(file, parts.join(''));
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
  return validateManifestVersion(version, browser);
}

export function validateManifestVersion(version, browser = false) {
  if (typeof version !== 'string' || !semver.test(version) ||
      (browser && (version === '0.0.0' || version.split('.').some(part => Number(part) > 65535)))) {
    throw new Error('package.json.version 应为有效的三段版本号');
  }
  return version;
}

function envKey(prefix) {
  return prefix + '_API_BASE_URL=';
}

/** 读取成员各阶段 .env 中的服务地址，校验由 Harness 统一完成。 */
export function inspectFrontendBackend(root, host, prefix, markers) {
  let member;
  try {
    member = locateMember(root, host, markers);
  } catch {
    return null;
  }
  const relative = path.relative(root, member).split(path.sep).join('/');
  const baseUrls = {};
  const sources = {};
  for (const stage of stages) {
    const file = path.join(member, '.env.' + stage);
    if (!lstatSync(file, { throwIfNoEntry: false })?.isFile()) continue;
    const key = envKey(prefix);
    const line = readFileSync(file, 'utf8').split(/\r?\n/u).findLast(entry => entry.startsWith(key));
    const value = line?.slice(key.length).trim();
    if (!value) continue;
    baseUrls[stage] = value;
    sources[stage] = (relative ? relative + '/' : '') + '.env.' + stage;
  }
  return { connected: Object.keys(baseUrls).length > 0, baseUrls, sources };
}

/** 按完整地址表改写各阶段 .env 的服务地址行，清理同名重复项避免与构建读取冲突。 */
export function renderFrontendBackend(root, host, prefix, markers, baseUrls) {
  const member = locateMember(root, host, markers);
  const relative = path.relative(root, member).split(path.sep).join('/');
  const key = envKey(prefix);
  return stages.filter(stage => baseUrls[stage]).map(stage => {
    const file = path.join(member, '.env.' + stage);
    const before = lstatSync(file, { throwIfNoEntry: false })?.isFile() ? readFileSync(file, 'utf8') : '';
    const newline = before.match(/\r?\n/u)?.[0] ?? '\n';
    const lines = before ? before.replace(/\r?\n$/u, '').split(/\r?\n/u) : [];
    const lastIndex = lines.findLastIndex(entry => entry.startsWith(key));
    const nextLine = key + baseUrls[stage];
    const updated = lastIndex === -1
      ? [...lines, nextLine]
      : lines.reduce((acc, entry, idx) => {
        if (idx === lastIndex) acc.push(nextLine);
        else if (!entry.startsWith(key)) acc.push(entry);
        return acc;
      }, []);
    return { path: (relative ? relative + '/' : '') + '.env.' + stage, content: updated.join(newline) + newline };
  });
}
