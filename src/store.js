import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// Kho dữ liệu bằng file JSON ngay trên máy này. Ghi ra file tạm rồi đổi tên, nên mất điện giữa chừng không hỏng file cũ.
export function createStore(folder) {
  const waiting = new Map();
  const fileOf = (name) => join(folder, `${name}.json`);

  async function read(name, whenMissing) {
    try {
      return JSON.parse(await readFile(fileOf(name), 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return whenMissing;
      throw error;
    }
  }

  // Mỗi file chỉ có một lượt sửa một lúc, để hai yêu cầu cùng tới không ghi đè nhau.
  function change(name, whenMissing, edit) {
    const job = (waiting.get(name) ?? Promise.resolve()).catch(() => {}).then(async () => {
      const content = await read(name, whenMissing);
      const result = await edit(content);
      await mkdir(folder, { recursive: true });
      await writeFile(`${fileOf(name)}.tam`, JSON.stringify(content, null, 1));
      await rename(`${fileOf(name)}.tam`, fileOf(name));
      return result;
    });
    waiting.set(name, job);
    return job;
  }

  return { read, change, remove: (name) => rm(fileOf(name), { force: true }) };
}
