// POST /api/questions: drafts quiz questions from a topic and 1-2 standards.
// Cloudflare Pages Function. The API key comes from the ANTHROPIC_API_KEY
// secret (Cloudflare dashboard, or .dev.vars locally) and never reaches the page.
import Anthropic from '@anthropic-ai/sdk';
import {
  LIMITS, MODEL, FriendlyError, readInput, SYSTEM_PROMPT, userPrompt,
  OUTPUT_SCHEMA, cleanQuestions, originAllowed,
} from '../../lib/draft.mjs';

const TRY_LATER = "Couldn't draft questions right now. You can type them yourself, or try again in a minute.";

const json = (status, body) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

export async function onRequestPost({ request, env }) {
  try {
    if (!originAllowed(request.headers.get('origin'), request.url)) {
      throw new FriendlyError(403, 'Open Mystery Pixel Builder in your browser to draft questions.');
    }
    const text = await request.text();
    if (text.length > LIMITS.bodyBytes) {
      throw new FriendlyError(413, 'That is a lot of text. Shorten the standards or notes and try again.');
    }
    let raw;
    try { raw = JSON.parse(text); } catch { raw = null; }
    const input = readInput(raw);

    if (!env.ANTHROPIC_API_KEY) {
      console.error('ANTHROPIC_API_KEY is not set');
      throw new FriendlyError(503, TRY_LATER);
    }
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 45_000 });

    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 6000, // room for brief thinking plus 20 questions
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userPrompt(input) }],
      output_config: {
        effort: 'low',
        format: { type: 'json_schema', schema: OUTPUT_SCHEMA },
      },
    });

    if (response.stop_reason === 'refusal') {
      throw new FriendlyError(422, "Couldn't draft questions for that topic. Try wording it differently, or type them yourself.");
    }
    const out = response.content.find((b) => b.type === 'text');
    let parsed = null;
    try { parsed = JSON.parse(out ? out.text : ''); } catch { parsed = null; }
    if (!parsed) {
      console.error('Unparseable reply', response.stop_reason, response.usage);
      throw new FriendlyError(502, TRY_LATER);
    }

    const questions = cleanQuestions(parsed.questions, input.count);
    if (!questions.length) {
      throw new FriendlyError(502, 'No usable questions came back. Try a more specific topic.');
    }
    return json(200, { questions });
  } catch (err) {
    if (err instanceof FriendlyError) return json(err.status, { error: err.message });
    if (err instanceof Anthropic.RateLimitError) {
      return json(429, { error: 'Lots of teachers are drafting right now. Try again in a minute.' });
    }
    if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
      console.error('Anthropic key problem:', err.status, err.message);
      return json(503, { error: TRY_LATER });
    }
    if (err instanceof Anthropic.APIError) {
      console.error('Anthropic API error:', err.status, err.message);
      return json(502, { error: TRY_LATER });
    }
    console.error('Unexpected error:', err);
    return json(500, { error: TRY_LATER });
  }
}

// Any other method (GET etc.) gets a plain 405.
export function onRequest() {
  return json(405, { error: 'Use POST.' });
}
