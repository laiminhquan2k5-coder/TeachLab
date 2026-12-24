// Một chỗ duy nhất gọi mô hình trả lời bằng JSON. Muốn đổi mô hình thì đổi ở đây.
const CHAT_MODEL = '@cf/google/gemma-4-26b-a4b-it';

export class InvalidAnswer extends Error {}

export async function askForJson(AI, { system, user, schema, maxTokens }) {
  const result = await AI.run(CHAT_MODEL, {
    chat_template_kwargs: { enable_thinking: false },
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    max_completion_tokens: maxTokens,
    response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema } },
  });
  const content = result.choices?.[0]?.message?.content ?? result.response;
  if (typeof content !== 'string') throw new InvalidAnswer('mô hình không trả về nội dung');
  try { return JSON.parse(content); } catch { throw new InvalidAnswer('mô hình trả về JSON hỏng'); }
}

export async function withRetry(ask) {
  try { return await ask(); } catch (error) {
    if (!(error instanceof InvalidAnswer)) throw error;
    return ask(error.message);
  }
}
