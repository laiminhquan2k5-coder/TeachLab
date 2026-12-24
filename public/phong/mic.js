// Nút nói: giữ Space hoặc giữ nút, thả ra để gửi. Có AI thì ghi âm để chép được hai thứ tiếng.
import { callApi } from '../api.js';
import { CONFIG } from '../engine/config.js';
import { canListen, connectMicrophone, listen, readLoudness, record } from '../voice.js';

const byId = (id) => document.getElementById(id);
const hasMouse = matchMedia('(pointer: fine)').matches;
const labels = {
  connecting: ['Đang nối micro', 'Bấm Cho phép nếu trình duyệt hỏi'],
  ready: [hasMouse ? 'Giữ Space để nói' : 'Giữ nút này để nói', 'Thả ra khi nói xong'],
  opening: ['Chờ một chút', 'Micro đang mở'],
  listening: ['Đang nghe bạn', 'Thả ra khi nói xong'],
  transcribing: ['Đang chép lời', 'Chờ một chút nhé'],
  blocked: ['Micro đang bị chặn', 'Bấm để thử lại, hoặc gõ lời bạn nói'],
  unsupported: ['Chưa nghe được', 'Mở bằng Chrome hoặc Edge, hoặc gõ chữ'],
};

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

  const shouldRecord = () => hasAi() && !(hasRecordingFailed && canListen);

  function setState(next) {
    state = next;
    byId('talk-button').dataset.state = next;
    [byId('talk-label').textContent, byId('talk-help').textContent] = labels[next];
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

  async function start() {
    if (talk || state !== 'ready' || !isRoomOpen()) return;
    onTalkStart();
    setState('opening');
    const onReady = () => { if (state === 'opening') setState('listening'); };
    const isRecording = shouldRecord();
    talk = isRecording ? record({ onReady }) : listen({ language: lesson.language, onReady, onWords });
    try {
      const heard = await talk.heard;
      const audio = isRecording && heard ? await measure(heard) : undefined;
      const guesses = isRecording ? [heard ? (await callApi(`/api/transcribe?situationId=${lesson.situationId}`, heard)).text : ''] : heard;
      talk = undefined;
      setState('ready');
      onHeard(guesses.map((guess) => guess.normalize('NFC')).filter(Boolean), audio);
    } catch (error) {
      talk = undefined;
      onHeard([], undefined);
      explain(error, isRecording);
    }
  }

  function explain(error, isRecording) {
    console.warn('Không chép được lời nói', error);
    if (error.message === 'not-allowed' || error.name === 'NotAllowedError') { setState('blocked'); return; }
    if (isRecording) hasRecordingFailed = true;
    setState(canListen || shouldRecord() ? 'ready' : 'unsupported');
    onProblem('Chưa nghe được câu vừa rồi. Bạn nói lại nhé.');
  }

  function stop() {
    if (!talk) return;
    talk.stop();
    setState('transcribing');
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
  byId('talk-button').addEventListener('pointerdown', () => (state === 'blocked' ? connect() : start()));
  addEventListener('pointerup', stop);
  addEventListener('blur', stop);
  addEventListener('keydown', (event) => { if (isTalkKey(event)) { event.preventDefault(); if (!event.repeat) start(); } });
  addEventListener('keyup', (event) => { if (isTalkKey(event)) { event.preventDefault(); stop(); } });

  watchPermission();

  return {
    open(nextLesson) { lesson = nextLesson; baseline = []; if (state !== 'ready') connect(); },
  };
}
