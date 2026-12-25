// Mọi con số của bộ máy, theo mục 19 của bản đặc tả. Chỉnh ở đây, không sửa trong mã.
export const CONFIG = {
  zones: { crisis: 81, defensive: 61, E: [35, 55, 75], hysteresis: 3 },
  drift: {
    stressDelay: 10, stressRate: 0.5, engageDelay: 12, engageDelayAfterDesk: 6, engageRate: 0.8,
    engageCapUnaddressed: 70, engageTargetAddressed: 70, engageRateAddressed: 0.2, onTaskBonus: 2, tensionFall: 0.5,
  },
  clamp: { dSmin: -15, dSmax: 40, dE: 15, dR: 15 },
  diminishing: { window: 60, factors: [1, 0.5, 0.2], hollowPraiseAt: 4, hollowPraiseR: -3 },
  wholeClass: { factor: 0.4 },
  desk: { rapportMult: 1.3, stressMult: 0.8, walkSeconds: 2 },
  tone: { warmStressMult: 0.8, warmRapport: 2, shoutingDb: 8, shoutingSeconds: 0.7 },
  lowTrust: 30,
  addresseeConfidence: 0.5,
  // Trong ngần ấy giây, "em" vẫn là bạn vừa được gọi tên.
  followUp: 20,
  // Hỏi vu vơ chỉ làm em tin hơn một chút, hỏi mãi thì càng ít tác dụng.
  smallTalk: 3,
  // Em chính nghe bạn khác bị quát hoặc bị xúc phạm trước lớp.
  witness: { S: 4, R: -3 },
  volunteerP: 0.5,
  idle: { min: 4, max: 7, tenseAfterScolding: 15, onlookers: { scary: 4, talk: 2, any: 3 } },
  redFlag: { tension: 15, rapport: -10, gateClose: 60, learning: -5 },
  withdrawInsultStress: 10,
  gate: { R: 50, Smax: 60, validationWindow: 30 },
  // Hỏi han riêng thì em thủ thế mềm dần, mỗi lời một nấc, tin tới đâu mềm tới đó. Mỗi nấc giúp em bớt căng thêm calm điểm.
  soften: { trust: [45, 55], calm: 2 },
  acknowledgeWindow: 30,
  learning: { full: 60, capWithoutDiagnosis: 45, practice: 10, successEngage: 5, randomP: 0.15 },
  intent: { drift: 0.2, ok: 20, hold: 30, agree: -30, harsh: 10 },
  beats: { min: 6, max: 10, signalEvery: 25, maxSignals: 3, partnerP: 0.3, spontaneousP: 0.1, silenceNudge: 15 },
  relapse: { min: 10, max: 20, belowE: 55, afterAddressedP: 0.1, sameActionGap: 20 },
  contagion: { up: 25, down: 15, max: 3, whileTeacherAway: 40 },
  repetition: { window: 60, lookBack: 3, sameText: 0.7, factor: 0.2, annoyedS: 3, annoyedR: -2 },
  turns: { budgetMultiplier: 2, overRapport: -2, overContagionP: 0.5 },
  goals: { onTask: 45, quiet: 20, crisisFail: 15, calmTension: 40 },
  // Mỗi lượt nói gọn trong 10 tới 20 giây, quá thì micro tự gửi câu đã nghe.
  // Người nói hay thả phím trước khi dứt chữ cuối, nên nghe thêm tailMs. Bấm ngắn hơn tapMs là bật tắt micro, giữ lâu hơn là nói tới khi thả.
  talk: { wrapUpSeconds: 10, maxSeconds: 20, tailMs: 400, tapMs: 350 },
  hints: { minGap: 30, noProgressTurns: 3 },
  reactionShiftP: 0.15,
  latency: { classifierTimeout: 4000, actorTimeout: 6000 },
};
