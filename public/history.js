const STORAGE_KEY = 'teachlab-cac-buoi-da-luyen';
const MAX_SESSIONS = 30;

export const readHistory = () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');

// Luyện tiếp cùng một buổi thì cập nhật dòng cũ, không thêm dòng mới.
export function saveToHistory(entry) {
  const others = readHistory().filter(({ startedAt }) => startedAt !== entry.startedAt);
  localStorage.setItem(STORAGE_KEY, JSON.stringify([entry, ...others].slice(0, MAX_SESSIONS)));
}

export const clearHistory = () => localStorage.removeItem(STORAGE_KEY);
