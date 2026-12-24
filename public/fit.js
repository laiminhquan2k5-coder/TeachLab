// Giao diện vẽ cho màn hình 1366x720. Màn hình lớn hơn thì phóng cả trang theo cùng tỉ lệ, nhiều nhất 2 lần.
const fitScreen = () => document.documentElement.style.setProperty('--k', Math.min(2, Math.max(1, Math.min(innerWidth / 1366, innerHeight / 720))).toFixed(3));
fitScreen();
addEventListener('resize', fitScreen);
