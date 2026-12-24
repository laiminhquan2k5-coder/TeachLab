import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

// Chép sẵn thư viện vào kho để máy mới tải về là chạy, không cần npm install.
const engines = 'voice-engine/node_modules';
const files = {
  '@fontsource/baloo-2/LICENSE': 'public/vendor/fonts/LICENSE-baloo-2.txt',
  '@fontsource/nunito/LICENSE': 'public/vendor/fonts/LICENSE-nunito.txt',
  '@fontsource/playwrite-vn/LICENSE': 'public/vendor/fonts/LICENSE-playwrite-vn.txt',
  'onnxruntime-common/package.json': `${engines}/onnxruntime-common/package.json`,
  'onnxruntime-common/dist/cjs': `${engines}/onnxruntime-common/dist/cjs`,
  'onnxruntime-node/package.json': `${engines}/onnxruntime-node/package.json`,
  'onnxruntime-node/dist': `${engines}/onnxruntime-node/dist`,
  'onnxruntime-node/bin/napi-v6/win32/x64/onnxruntime.dll': `${engines}/onnxruntime-node/bin/napi-v6/win32/x64/onnxruntime.dll`,
  'onnxruntime-node/bin/napi-v6/win32/x64/onnxruntime_binding.node': `${engines}/onnxruntime-node/bin/napi-v6/win32/x64/onnxruntime_binding.node`,
  'onnxruntime-web/package.json': `${engines}/onnxruntime-web/package.json`,
  'onnxruntime-web/dist/ort.node.min.js': `${engines}/onnxruntime-web/dist/ort.node.min.js`,
  'onnxruntime-web/dist/ort-wasm-simd-threaded.mjs': `${engines}/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs`,
  'onnxruntime-web/dist/ort-wasm-simd-threaded.wasm': `${engines}/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm`,
};
const isNeeded = (path) => !/\.(d\.ts|map)$/.test(path);

rmSync(engines, { recursive: true, force: true });
rmSync('public/vendor', { recursive: true, force: true });
for (const [source, target] of Object.entries(files)) {
  cpSync(`node_modules/${source}`, target, { recursive: true, filter: isNeeded });
}

const fontStyles = [...[500, 600, 700, 800].map((weight) => `baloo-2/${weight}.css`), ...[400, 500, 600, 700, 800].map((weight) => `nunito/${weight}.css`), 'playwrite-vn/400.css'];
const css = fontStyles.map((path) => {
  const [family] = path.split('/');
  const rules = readFileSync(`node_modules/@fontsource/${path}`, 'utf8').replace(/\/\* [\w-]*(?:cyrillic|devanagari)[\s\S]*?\n}\n/g, '').replace(/, url\([^)]*\.woff\) format\('woff'\)/g, '');
  for (const [, file] of rules.matchAll(/url\(\.\/files\/([^)]+)\)/g)) {
    cpSync(`node_modules/@fontsource/${family}/files/${file}`, `public/vendor/fonts/files/${file}`);
  }
  return rules;
}).join('\n');
writeFileSync('public/vendor/fonts/fonts.css', css);
