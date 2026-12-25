'use strict';

const fs = require('fs');
const path = require('path');

const MOBILE_ROOT = path.resolve(__dirname, '..');

function patchFile(relPath, target, replacement) {
  const fullPath = path.join(MOBILE_ROOT, relPath);
  if (!fs.existsSync(fullPath)) return false;
  const content = fs.readFileSync(fullPath, 'utf8');
  if (content.includes(replacement)) return false;
  if (!content.includes(target)) return false;
  fs.writeFileSync(fullPath, content.replace(target, replacement), 'utf8');
  return true;
}

/**
 * Node 22 readdir({ withFileTypes: true }) flags Windows OneDrive cloud-filter
 * reparse points (0x9000*) as symlinks, while lstat() accurately reports isFile.
 * Verify with stat.isSymbolicLink() so Metro treats OneDrive files normally.
 */
function patchExpoMetroFileMap() {
  let patchedCount = 0;

  const nodeCrawlerTarget = `                        activeCalls++;
                        _fs().lstat(file, (err, stat)=>{
                            activeCalls--;
                            if (!err && stat) {
                                result.set(childNormal, [
                                    stat.mtime.getTime(),
                                    stat.size,
                                    0,
                                    null,
                                    isSymbolicLink ? 1 : 0,
                                    null
                                ]);
                            }
                            resolveIfDone();
                        });`;

  const nodeCrawlerReplacement = `                        activeCalls++;
                        _fs().lstat(file, (err, stat)=>{
                            activeCalls--;
                            if (!err && stat) {
                                const realSym = isSymbolicLink && stat.isSymbolicLink();
                                if (realSym || (0, _hasIncludedExtension.default)(exts, name)) {
                                    result.set(childNormal, [
                                        stat.mtime.getTime(),
                                        stat.size,
                                        0,
                                        null,
                                        realSym ? 1 : 0,
                                        null
                                    ]);
                                }
                            }
                            resolveIfDone();
                        });`;

  if (
    patchFile(
      'node_modules/@expo/metro-file-map/build/crawlers/node/index.js',
      nodeCrawlerTarget,
      nodeCrawlerReplacement
    )
  ) {
    patchedCount++;
  }

  const autolinkTarget = `const maybeRealpath = async (target)=>{
    try {
        return await _fs().default.promises.realpath(target);`;

  const autolinkReplacement = `const maybeRealpath = async (target)=>{
    try {
        const st = await _fs().default.promises.lstat(target);
        if (!st.isSymbolicLink()) {
            return _path().default.resolve(target);
        }
        return await _fs().default.promises.realpath(target);`;

  if (
    patchFile(
      'node_modules/expo-modules-autolinking/build/utils.js',
      autolinkTarget,
      autolinkReplacement
    )
  ) {
    patchedCount++;
  }

  const watcherTarget = `            } else if (entry.isSymbolicLink()) {
                reported.push(symlinkCallback(entryPath));`;

  const watcherReplacement = `            } else if (entry.isSymbolicLink()) {
                reported.push(
                    fsPromises.lstat(entryPath).then((st) => {
                        if (st.isDirectory()) {
                            if (!isIgnored(entryPath)) pending.push(entryPath);
                        } else if (st.isSymbolicLink()) {
                            return symlinkCallback(entryPath);
                        } else {
                            return fileCallback(entryPath);
                        }
                    }, () => {})
                );`;

  if (
    patchFile(
      'node_modules/@expo/metro-file-map/build/watchers/FallbackWatcher.js',
      watcherTarget,
      watcherReplacement
    )
  ) {
    patchedCount++;
  }

  const indexTarget = `        if (fileMetadata[_constants.default.SYMLINK] === 1) {
            return _fs().promises.readlink(this.#pathUtils.normalToAbsolute(normalPath)).then((symlinkTarget)=>{
                fileMetadata[_constants.default.VISITED] = 1;
                fileMetadata[_constants.default.SYMLINK] = (0, _normalizePathSeparatorsToPosix.default)(this.#pathUtils.resolveSymlinkToNormal(normalPath, symlinkTarget));
            });
        }`;

  const indexReplacement = `        if (fileMetadata[_constants.default.SYMLINK] === 1) {
            return _fs().promises.readlink(this.#pathUtils.normalToAbsolute(normalPath)).then((symlinkTarget)=>{
                fileMetadata[_constants.default.VISITED] = 1;
                fileMetadata[_constants.default.SYMLINK] = (0, _normalizePathSeparatorsToPosix.default)(this.#pathUtils.resolveSymlinkToNormal(normalPath, symlinkTarget));
            }, (err)=>{
                if (err && err.code === 'EINVAL') {
                    fileMetadata[_constants.default.SYMLINK] = 0;
                    return;
                }
                throw err;
            });
        }`;

  if (
    patchFile(
      'node_modules/@expo/metro-file-map/build/index.js',
      indexTarget,
      indexReplacement
    )
  ) {
    patchedCount++;
  }

  return patchedCount;
}

/**
 * Dematerializes OneDrive reparse points in lightweight project directories
 * (src, assets, plugins, root files) so local tools never see EINVAL.
 */
function materializeProjectPlaceholders() {
  let fixed = 0;
  const targets = [
    path.join(MOBILE_ROOT, 'src'),
    path.join(MOBILE_ROOT, 'assets'),
    path.join(MOBILE_ROOT, 'plugins'),
    path.join(MOBILE_ROOT, 'App.tsx'),
    path.join(MOBILE_ROOT, 'index.ts'),
    path.join(MOBILE_ROOT, 'app.json')
  ];

  function visit(entryPath) {
    if (!fs.existsSync(entryPath)) return;
    const lstat = fs.lstatSync(entryPath);
    if (lstat.isDirectory()) {
      for (const ent of fs.readdirSync(entryPath, { withFileTypes: true })) {
        const child = path.join(entryPath, ent.name);
        if (ent.isDirectory()) {
          visit(child);
        } else if (ent.isSymbolicLink()) {
          try {
            fs.readlinkSync(child);
          } catch (err) {
            if (err && err.code === 'EINVAL') {
              const buf = fs.readFileSync(child);
              const tmp = `${child}.tmp_local`;
              fs.writeFileSync(tmp, buf);
              fs.unlinkSync(child);
              fs.renameSync(tmp, child);
              fixed++;
            }
          }
        }
      }
    } else {
      try {
        fs.readlinkSync(entryPath);
      } catch (err) {
        if (err && err.code === 'EINVAL') {
          const buf = fs.readFileSync(entryPath);
          const tmp = `${entryPath}.tmp_local`;
          fs.writeFileSync(tmp, buf);
          fs.unlinkSync(entryPath);
          fs.renameSync(tmp, entryPath);
          fixed++;
        }
      }
    }
  }

  for (const t of targets) {
    visit(t);
  }
  return fixed;
}

if (process.platform === 'win32') {
  const patches = patchExpoMetroFileMap();
  const projectFixed = materializeProjectPlaceholders();
  if (patches > 0 || projectFixed > 0) {
    console.log(`[foot7] OneDrive Metro compatibility ready (patches=${patches}, files=${projectFixed})`);
  }
}
