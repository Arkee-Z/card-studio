// 牌匠 CARDWRIGHT — 零依赖 store-only ZIP 写入器
//
// 设计目标：
//  - 不压缩（method 0 / STORE），只负责把若干文件打包成 Windows 资源管理器、
//    PowerShell Expand-Archive、macOS 归档实用工具都能正常打开的 .zip；
//  - 文件名统一按 UTF-8 写入，并设置通用位标记 0x0800（Language encoding flag）；
//  - 支持中文文件名、文件夹项、自定义修改时间；
//  - 不依赖任何第三方库，浏览器与 Node 均可运行（createZip 返回 Blob）。
//
// entry 形如：
//   { name: 'cards/001-星穹织梦者.png', data: Uint8Array | ArrayBuffer | string | Blob }
//   { name: 'cards/', data: '' }            // 文件夹项（或传 dir: true）
//
// 注意：这是 ZIP32 实现，单个条目与整个归档都不能超过 4 GiB / 65535 个条目。

const encoder = new TextEncoder();

/** 预计算 CRC32 查找表（多项式 0xEDB88320，与 ZIP 规范一致）。 */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function toBytes(value, label = 'data') {
  if (value == null) return new Uint8Array(0);
  if (typeof value === 'string') return encoder.encode(value);
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  throw new TypeError(`ZIP 条目 ${label} 必须是 Uint8Array / ArrayBuffer / string / Blob`);
}

/**
 * 计算 CRC32（无符号 32 位整数）。
 * @param {Uint8Array|ArrayBuffer|ArrayBufferView|string} data
 * @returns {number} 0..0xFFFFFFFF
 */
export function crc32(data) {
  const bytes = toBytes(data, '内容');
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** UTF-8 编码辅助（供外部测试/校验使用）。 */
export function utf8Encode(text) {
  return encoder.encode(String(text ?? ''));
}

/**
 * 把 Date 转成 ZIP 使用的 MS-DOS 时间/日期。
 * @param {Date|number|string} [value]
 * @returns {{ time: number, date: number }}
 */
function toDosDateTime(value) {
  let d = value instanceof Date ? value : new Date(value == null ? Date.now() : value);
  if (Number.isNaN(d.getTime())) d = new Date();
  let year = d.getFullYear();
  if (year < 1980) year = 1980;
  if (year > 2107) year = 2107;
  const time =
    ((d.getHours() & 0x1f) << 11) | ((d.getMinutes() & 0x3f) << 5) | ((d.getSeconds() >> 1) & 0x1f);
  const date =
    (((year - 1980) & 0x7f) << 9) | (((d.getMonth() + 1) & 0x0f) << 5) | (d.getDate() & 0x1f);
  return { time, date };
}

/**
 * 规范化 ZIP 内路径：统一用 "/"，去掉空段与 "." 段，拒绝 ".." 越界。
 * @param {string} raw
 * @param {boolean} isDir
 */
function normalizeEntryName(raw, isDir) {
  let name = String(raw ?? '').replace(/\\/g, '/');
  if (/[\u0000-\u001f]/.test(name)) {
    throw new Error(`ZIP 条目名称包含控制字符：${JSON.stringify(raw)}`);
  }
  const parts = name.split('/');
  const out = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') throw new Error(`ZIP 条目路径不允许包含 ".."：${raw}`);
    out.push(part);
  }
  const base = out.join('/');
  if (!base) throw new Error('ZIP 条目名称不能为空');
  return { path: base, name: isDir ? `${base}/` : base };
}

/**
 * 同步构建 ZIP 字节（不接受 Blob 数据；createZip 会先异步读取 Blob）。
 *
 * @param {Array<{name: string, data?: Uint8Array|ArrayBuffer|ArrayBufferView|string, dir?: boolean}>} entries
 * @param {{ date?: Date|number|string, folders?: boolean }} [options]
 *   folders=true 时自动为文件所在目录补文件夹项（已显式提供的不会重复）。
 * @returns {Uint8Array}
 */
export function buildZipBytes(entries, options = {}) {
  if (!Array.isArray(entries)) throw new TypeError('createZip(entries)：entries 必须是数组');
  const { time, date } = toDosDateTime(options.date);
  const folders = Boolean(options.folders);

  // 第一遍：规范化条目、校验重名、读取数据（Blob 已由 createZip 转换）。
  const explicit = [];
  const explicitNames = new Set();
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') throw new TypeError('ZIP 条目必须是对象 { name, data }');
    const rawName = String(entry.name ?? '');
    const isDir = entry.dir === true || /[\\/]$/.test(rawName);
    const { name } = normalizeEntryName(rawName, isDir);
    if (explicitNames.has(name)) throw new Error(`ZIP 条目重名：${name}`);
    explicitNames.add(name);
    const data = isDir ? new Uint8Array(0) : toBytes(entry.data, name);
    explicit.push({ name, dir: isDir, data });
  }

  // 第二遍：按原顺序输出，folders=true 时在首个子项前插入缺失的父目录项。
  const ordered = [];
  const seen = new Set();
  const addFolderChain = (filePath) => {
    const segments = filePath.split('/').slice(0, -1);
    let prefix = '';
    for (const segment of segments) {
      prefix += `${segment}/`;
      if (seen.has(prefix) || explicitNames.has(prefix)) continue;
      seen.add(prefix);
      ordered.push({ name: prefix, dir: true, data: new Uint8Array(0) });
    }
  };
  for (const item of explicit) {
    if (folders && !item.dir) addFolderChain(item.name);
    if (seen.has(item.name)) continue;
    seen.add(item.name);
    ordered.push(item);
  }

  if (ordered.length > 0xffff) throw new Error('ZIP 条目数量超过 65535，当前实现不支持 ZIP64');
  const nameBytes = ordered.map((item) => encoder.encode(item.name));

  // 计算各段偏移与总长度。
  let localSize = 0;
  let centralSize = 0;
  for (let i = 0; i < ordered.length; i++) {
    const item = ordered[i];
    if (item.data.length > 0xffffffff) throw new Error(`ZIP 条目过大（>4GiB）：${item.name}`);
    localSize += 30 + nameBytes[i].length + item.data.length;
    centralSize += 46 + nameBytes[i].length;
  }
  const total = localSize + centralSize + 22;
  if (total > 0xffffffff) throw new Error('ZIP 归档超过 4GiB，当前实现不支持 ZIP64');

  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  let offset = 0;
  let cursor = 0;
  const u16 = (v) => {
    view.setUint16(offset, v & 0xffff, true);
    offset += 2;
  };
  const u32 = (v) => {
    view.setUint32(offset, v >>> 0, true);
    offset += 4;
  };
  const bytes = (arr) => {
    out.set(arr, offset);
    offset += arr.length;
  };

  const flags = 0x0800; // UTF-8 文件名
  const method = 0; // STORE
  const versionNeeded = 20;
  const localOffsets = [];

  // —— 本地文件头 + 数据 ——
  for (let i = 0; i < ordered.length; i++) {
    const item = ordered[i];
    const name = nameBytes[i];
    const crc = item.dir ? 0 : crc32(item.data);
    localOffsets.push(offset);
    u32(0x04034b50); // local file header signature
    u16(versionNeeded);
    u16(flags);
    u16(method);
    u16(time);
    u16(date);
    u32(crc);
    u32(item.data.length);
    u32(item.data.length);
    u16(name.length);
    u16(0); // extra field length
    bytes(name);
    if (item.data.length) bytes(item.data);
    cursor += 30 + name.length + item.data.length;
  }
  if (cursor !== localSize || offset !== localSize) throw new Error('ZIP 本地段长度计算异常');

  // —— 中央目录 ——
  const centralStart = offset;
  for (let i = 0; i < ordered.length; i++) {
    const item = ordered[i];
    const name = nameBytes[i];
    const crc = item.dir ? 0 : crc32(item.data);
    u32(0x02014b50); // central directory file header signature
    u16(versionNeeded); // version made by (MS-DOS / 2.0)
    u16(versionNeeded); // version needed to extract
    u16(flags);
    u16(method);
    u16(time);
    u16(date);
    u32(crc);
    u32(item.data.length);
    u32(item.data.length);
    u16(name.length);
    u16(0); // extra field length
    u16(0); // file comment length
    u16(0); // disk number start
    u16(0); // internal file attributes
    u32(item.dir ? 0x10 : 0); // external file attributes (DOS directory bit)
    u32(localOffsets[i]); // relative offset of local header
    bytes(name);
  }
  const centralEnd = offset;
  if (centralEnd - centralStart !== centralSize) throw new Error('ZIP 中央目录长度计算异常');

  // —— EOCD ——
  u32(0x06054b50); // end of central directory signature
  u16(0); // number of this disk
  u16(0); // disk where central directory starts
  u16(ordered.length); // entries on this disk
  u16(ordered.length); // total entries
  u32(centralSize);
  u32(centralStart);
  u16(0); // comment length
  if (offset !== total) throw new Error('ZIP 结束记录长度计算异常');

  return out;
}

/**
 * 把若干条目打成 store-only ZIP。
 *
 * @param {Array<{name: string, data?: Uint8Array|ArrayBuffer|ArrayBufferView|string|Blob, dir?: boolean}>} entries
 * @param {{ date?: Date|number|string, folders?: boolean }} [options]
 * @returns {Promise<Blob>} type: application/zip
 */
export async function createZip(entries, options = {}) {
  if (!Array.isArray(entries)) throw new TypeError('createZip(entries)：entries 必须是数组');
  const prepared = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') throw new TypeError('ZIP 条目必须是对象 { name, data }');
    let data = entry.data;
    if (typeof Blob !== 'undefined' && data instanceof Blob) {
      data = new Uint8Array(await data.arrayBuffer());
    }
    prepared.push({ name: entry.name, data, dir: entry.dir === true });
  }
  const bytes = buildZipBytes(prepared, options);
  return new Blob([bytes], { type: 'application/zip' });
}

export default { createZip, buildZipBytes, crc32, utf8Encode };
