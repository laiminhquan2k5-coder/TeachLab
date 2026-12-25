// Nút nói: bấm một cái để mở micro và bấm lần nữa để gửi, hoặc giữ nút hay Space rồi thả ra để gửi.
// Ở chế độ chỉ giữ để nói thì bấm ngắn không để micro ở lại.
// Có AI thì ghi âm để chép được hai thứ tiếng.
import { callApi } from '../api.js';
import { CONFIG } from '../engine/config.js';
import { canListen, connectMicrophone, listen, readLoudness, record } from '../voice.js';

const byId = (id) => document.getElementById(id);
const hasMouse = matchMedia('(pointer: fine)').matches;
const labels = {
  connecting: 'Đang nối micro',
  opening: 'Chờ một chút',
  listening: 'Đang nghe, thả ra để gửi',
  transcribing: 'Đang chép lời',
  blocked: 'Micro đang bị chặn',
  unsupported: 'Chưa nghe được',
};

const readyLabel = (isHoldOnly) => `${isHoldOnly ? 'Giữ' : 'Bấm'}${hasMouse ? ' Space' : ''} để nói`;

const problems = {
  NotAllowedError: 'Bật micro ở bên trái địa chỉ trang.',
  NotFoundError: 'Máy chưa thấy micro nào. Bạn cắm hoặc kết nối micro rồi bấm nút micro để thử lại.',
  NotReadableError: 'Ứng dụng khác đang giữ micro. Bạn đóng ứng dụng đó rồi bấm nút micro để thử lại.',
};

export function createMic({ hasAi, isRoomOpen, onTalkStart, onWords, onHeard, onProblem }) {
  let state = 'connecting';
  let talk;
  let hasRecordingFailed = false;
  let lesson = { situationId: undefined, language: 'vi' };
  let baseline = [];
  let countdown;
  let spoken = 0;
  let isHeld = false;
  let isLatched = false;
  let isHoldOnly = false;
  let pressedAt;
  // Đang nghe nốt chữ cuối sau khi thả phím, và các câu đang được chép lần lượt ở phía sau.
  let tail;
  let delivery = Promise.resolve();

  const shouldRecord = () => hasAi() && !(hasRecordingFailed && canListen);

  function setState(next) {
    state = next;
    byId('talk-button').dataset.state = next;
    byId('talk-label').textContent = next === 'ready' ? readyLabel(isHoldOnly) : next === 'listening' && isLatched ? 'Đang nghe, bấm để gửi' : labels[next];
    clearInterval(countdown);
    if (next === 'listening') startCountdown();
  }

  function startCountdown() {
    const { wrapUpSeconds, maxSeconds } = CONFIG.talk;
    byId('talk-button').style.setProperty('--spoken', spoken / maxSeconds);
    countdown = setInterval(() => {
      spoken += 1;
      byId('talk-button').style.setProperty('--spoken', spoken / maxSeconds);
      if (spoken >= wrapUpSeconds) byId('talk-label').textContent = `Chốt ý, còn ${maxSeconds - spoken} giây`;
      if (spoken >= maxSeconds) stop();
    }, 1000);
  }

  async function connect() {
    setState('connecting');
    try {
      await connectMicrophone();
      setState(canListen || hasAi() ? 'ready' : 'unsupported');
    } catch (error) {
      console.warn('Không mở được micro', error);
      setState('blocked');
      onProblem(problems[error.name] ?? problems.NotAllowedError);
    }
  }

  // Vừa được cho phép thì mở micro luôn, không bắt tải lại trang.
  async function watchPermission() {
    const permission = await navigator.permissions.query({ name: 'microphone' }).catch(() => undefined);
    permission?.addEventListener('change', () => { if (permission.state === 'granted' && state === 'blocked') connect(); });
  }

  function press() {
    if (state === 'blocked') { connect(); return; }
    if (isLatched) { stop(); return; }
    pressedAt = performance.now();
    start();
  }

  function release() {
    if (!isHeld || isLatched) return;
    // Micro chưa mở được thì bỏ lần bấm này, kẻo lần bấm sau bị hiểu là bấm để gửi.
    if (isHoldOnly || !talk || performance.now() - pressedAt >= CONFIG.talk.tapMs) { stop(); return; }
    isLatched = true;
    if (state === 'listening') setState('listening');
  }

  async function start() {
    isHeld = true;
    // Vừa thả đã nhấn lại thì nói tiếp câu đang nói, trừ khi câu đó đã hết giờ.
    if (tail && spoken < CONFIG.talk.maxSeconds) { clearTimeout(tail); tail = undefined; return; }
    if (talk || state !== 'ready' || !isRoomOpen()) return;
    onTalkStart();
    spoken = 0;
    setState('opening');
    const onReady = () => { if (state === 'opening') setState('listening'); };
    const isRecording = shouldRecord();
    const giveUp = (error) => { onHeard([], undefined); explain(error, isRecording); };
    talk = isRecording ? record({ onReady }) : listen({ language: lesson.language, onReady, onWords });
    let heard;
    try {
      heard = await talk.heard;
    } catch (error) {
      // Coi như đã thả nút, kẻo micro đang lỗi cứ tự mở lại mãi.
      isHeld = false;
      isLatched = false;
      setReady();
      giveUp(error);
      return;
    }
    setReady();
    // Bắt lỗi của riêng từng câu, để câu trước chép hỏng thì câu sau vẫn tới và micro đang mở không bị đụng.
    delivery = delivery.then(() => (isRecording ? transcribe(heard) : tell(heard))).catch(giveUp);
  }

  // Nghe xong là micro mở lại ngay, còn giữ phím thì nghe luôn câu tiếp theo.
  function setReady() {
    clearTimeout(tail);
    tail = undefined;
    talk = undefined;
    setState('ready');
    if (isHeld) start();
  }

  const tell = (guesses, audio) => onHeard(guesses.map((guess) => guess.normalize('NFC')).filter(Boolean), audio);

  async function transcribe(recording) {
    if (!recording) { tell([]); return; }
    onWords('Đang chép lời bạn vừa nói');
    const [audio, { text }] = await Promise.all([measure(recording), callApi(`/api/transcribe?situationId=${lesson.situationId}`, recording)]);
    tell([text], audio);
  }

  function explain(error, isRecording) {
    console.warn('Không chép được lời nói', error);
    if (error.message === 'not-allowed' || error.name === 'NotAllowedError') { setState('blocked'); return; }
    if (isRecording) hasRecordingFailed = true;
    if (!talk) setState(canListen || shouldRecord() ? 'ready' : 'unsupported');
    onProblem('Chưa nghe được câu vừa rồi. Bạn nói lại nhé.');
  }

  function stop() {
    isHeld = false;
    isLatched = false;
    if (!talk || tail || state === 'transcribing') return;
    tail = setTimeout(() => {
      tail = undefined;
      setState('transcribing');
      talk.stop();
    }, CONFIG.talk.tailMs);
  }

  // Quát là to hơn mức nói thường của chính bạn ít nhất 8 dB trong 0,7 giây. Ba câu đầu dùng để lấy mức thường.
  async function measure(blob) {
    const loudness = await readLoudness(blob).catch(() => []);
    const voiced = loudness.filter((level) => level > -50).sort((a, b) => a - b);
    if (voiced.length === 0) return undefined;
    const usual = voiced[Math.floor(voiced.length / 2)];
    const normal = baseline.length > 0 ? baseline.reduce((sum, level) => sum + level, 0) / baseline.length : usual;
    const loudSeconds = voiced.filter((level) => level >= normal + CONFIG.tone.shoutingDb).length / 10;
    const isShouting = baseline.length > 0 && loudSeconds >= CONFIG.tone.shoutingSeconds;
    if (baseline.length < 3 && !isShouting) baseline.push(usual);
    return { seconds: loudness.length / 10, louderThanUsualDb: Math.round(usual - normal), isShouting };
  }

  const isTalkKey = ({ code, target }) => code === 'Space' && isRoomOpen() && !(target.matches?.('input, select, textarea') && target.value !== '' && target.id === 'speech-input') && target.tagName !== 'SELECT';
  byId('talk-button').addEventListener('pointerdown', press);
  addEventListener('pointerup', release);
  addEventListener('blur', stop);
  addEventListener('keydown', (event) => { if (isTalkKey(event)) { event.preventDefault(); if (!event.repeat) press(); } });
  addEventListener('keyup', (event) => { if (isTalkKey(event)) { event.preventDefault(); release(); } });

  watchPermission();

  return {
    isTalking: () => Boolean(talk),
    close: stop,
    setHoldOnly(value) { isHoldOnly = value; setState(state); },
    open(nextLesson) { lesson = nextLesson; baseline = []; if (state !== 'ready') connect(); },
  };
}
