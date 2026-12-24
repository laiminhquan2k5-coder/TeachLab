import { cpSync } from 'node:fs';

const files = {
  'three/build/three.module.js': 'three.module.js',
  'three/build/three.core.js': 'three.core.js',
  'three/examples/jsm/loaders/GLTFLoader.js': 'addons/loaders/GLTFLoader.js',
  'three/examples/jsm/utils/BufferGeometryUtils.js': 'addons/utils/BufferGeometryUtils.js',
  'three/examples/jsm/geometries/RoundedBoxGeometry.js': 'addons/geometries/RoundedBoxGeometry.js',
  'three/examples/jsm/utils/SkeletonUtils.js': 'addons/utils/SkeletonUtils.js',
  '@pixiv/three-vrm/lib/three-vrm.module.min.js': 'three-vrm.module.min.js',
};
for (const [source, target] of Object.entries(files)) cpSync(`node_modules/${source}`, `public/vendor/${target}`);
