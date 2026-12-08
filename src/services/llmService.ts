import { aiConfig } from '@/ai/client';
import type { BossConfig, BossId, PersuasionResult, PersuasionTurn } from '@/types';

const PERSUASION_TIMEOUT_MS = 12_000;
export const CONVINCE_THRESHOLD = 80;

export interface PersuasionRequest {
  boss: BossConfig;
  history: PersuasionTurn[];
  playerMessage: string;
  currentScore: number;
  turnNumber: number;
  maxTurns: number;
  sealsYielded: BossId[];
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface RawCompletion {
  offline?: boolean;
  choices?: Array<{ message?: { content?: string } }>;
}

/**
 * Extract and validate structured persuasion JSON from an LLM response.
 * Handles markdown fences and surrounding prose gracefully.
 */
export function parsePersuasionJson(
  rawText: string,
  previousScore: number,
): Omit<PersuasionResult, 'source'> | null {
  if (!rawText || typeof rawText !== 'string') return null;

  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  const jsonSlice =
    firstBrace >= 0 && lastBrace > firstBrace ? cleaned.slice(firstBrace, lastBrace + 1) : cleaned;

  try {
    const parsed = JSON.parse(jsonSlice) as Record<string, unknown>;
    const reply =
      typeof parsed.boss_reply === 'string' && parsed.boss_reply.trim().length > 0
        ? parsed.boss_reply.trim()
        : null;
    if (!reply) return null;

    const rawScore = Number(parsed.persuasion_score);
    const persuasion_score = Number.isFinite(rawScore)
      ? Math.max(0, Math.min(100, Math.round(rawScore)))
      : previousScore;

    const convinced = Boolean(parsed.convinced) || persuasion_score >= CONVINCE_THRESHOLD;
    return {
      boss_reply: reply,
      persuasion_score,
      convinced,
    };
  } catch {
    return null;
  }
}

function buildSystemPrompt(req: PersuasionRequest): string {
  const subordinateCount = req.sealsYielded.filter((id) => id !== 'thundergod').length;
  const subordinatesNote =
    req.boss.id === 'thundergod'
      ? `\nContext on your 3 subordinates: ${subordinateCount}/3 (${
          req.sealsYielded.length > 0 ? req.sealsYielded.join(', ') : 'none'
        }) have already yielded their Sky-Seals to Thunder Monkey. React directly to this fact.`
      : '';

  return `${req.boss.systemPrompt}${subordinatesNote}

Current state:
- Current persuasion_score: ${req.currentScore}/100 (convinced becomes true at >= ${CONVINCE_THRESHOLD})
- Turn: ${req.turnNumber} of ${req.maxTurns}

Respond with ONE valid JSON object ONLY (no markdown, no extra text):
{
  "boss_reply": "In-character 1-3 sentence response reacting specifically to the player's argument",
  "persuasion_score": <integer 0-100 reflecting cumulative conviction>,
  "convinced": <boolean, true when persuasion_score >= ${CONVINCE_THRESHOLD}>
}`;
}

/**
 * Deterministic boss-specific offline persuasion evaluator.
 * Guarantees the game is 100% playable and winnable even with the AI gateway off.
 */
export function evaluateOfflinePersuasion(req: PersuasionRequest): PersuasionResult {
  const msg = req.playerMessage.toLowerCase().trim();
  const words = msg.split(/\s+/).filter(Boolean);

  let posHits = 0;
  for (const kw of req.boss.positiveKeywords) {
    if (msg.includes(kw)) posHits += 1;
  }

  let negHits = 0;
  for (const kw of req.boss.negativeKeywords) {
    if (msg.includes(kw)) negHits += 1;
  }

  const thoughtfulBonus = words.length >= 9 ? 10 : words.length >= 5 ? 5 : 0;
  const subordinateCount = req.sealsYielded.filter((id) => id !== 'thundergod').length;
  const subordinateBonus = req.boss.id === 'thundergod' && subordinateCount >= 2 ? 12 : 0;

  let delta = posHits * 20 + thoughtfulBonus - negHits * 18;
  if (posHits === 0 && negHits === 0) {
    delta = words.length >= 5 ? 8 : -5;
  }

  // Only add subordinate bonus once when player references commanders/subordinates or strong argument
  if (
    req.boss.id === 'thundergod' &&
    subordinateBonus > 0 &&
    (msg.includes('commander') ||
      msg.includes('stormguard') ||
      msg.includes('thunderlord') ||
      msg.includes('stormlord') ||
      msg.includes('yield') ||
      posHits >= 2)
  ) {
    delta += subordinateBonus;
  }

  const nextScore = Math.max(0, Math.min(100, req.currentScore + delta));
  const convinced = nextScore >= CONVINCE_THRESHOLD;

  const boss_reply = craftOfflineReply(req.boss.id, posHits, negHits, convinced, subordinateCount);
  return {
    boss_reply,
    persuasion_score: nextScore,
    convinced,
    source: 'offline',
  };
}

function craftOfflineReply(
  bossId: BossId,
  posHits: number,
  negHits: number,
  convinced: boolean,
  subordinateCount: number,
): string {
  if (bossId === 'stormguard') {
    if (convinced) {
      return 'You speak the bitter truth I buried beneath my armor. Thunderlord never cared for my life. Take my Sky-Seal—stand tall, monkey.';
    }
    if (negHits > 0) {
      return 'Insults only harden my resolve! I may be a gatekeeper, but I am not here to be mocked.';
    }
    if (posHits > 0) {
      return 'No reinforcements came when I fell... Perhaps General Thunderlord truly sees me as expendable. Keep speaking.';
    }
    return 'My oath binds me to this gate. Give me a real reason why my loyalty is misplaced.';
  }

  if (bossId === 'thunderlord') {
    if (convinced) {
      return 'Your logic is undeniable—Stormlord executes failed generals without blinking. Survival demands I break ranks. The Seal is yours!';
    }
    if (negHits > 0) {
      return 'Flattery is a fool’s weapon! Praise will never crack a general’s discipline. Look at the reality of the Dominion instead!';
    }
    if (posHits > 0) {
      return 'Stormlord’s wrath IS merciless... If I return empty-handed, my rank will not save me. Say more.';
    }
    return 'Prove to me, strategically, why yielding serves my survival better than fighting to the last spark.';
  }

  if (bossId === 'stormlord') {
    if (convinced) {
      return 'A warrior’s blade should guard the open sky, not cage it for a tyrant. You have earned my respect—and my Sky-Seal.';
    }
    if (negHits > 0) {
      return 'Empty threats! A true warrior never bows to intimidation. Speak of honor and purpose, or leave the Seal locked!';
    }
    if (posHits > 0) {
      return 'Serving freedom rather than hoarding fear... There is honor in those words. Show me your full conviction.';
    }
    return 'I answer only to honor and purpose. Threatening me fails; show me what true strength is meant to protect.';
  }

  // Thunder God
  if (convinced) {
    const subNote =
      subordinateCount > 0
        ? `Even ${subordinateCount} of my own commanders saw the flaw in my chains. `
        : '';
    return `${subNote}Perhaps fear-built order was only a gilded cage. Go—shatter the Master Sky-Seal and return the storms to the world!`;
  }
  if (negHits > 0) {
    return 'Silence! Mindless noise proves why untamed storms bring ruin. Bring philosophy, not apathy!';
  }
  if (posHits > 0) {
    const subReact =
      subordinateCount === 3
        ? 'All three of my commanders yielded to you—I cannot ignore what shook their faith. '
        : subordinateCount > 0
          ? `${subordinateCount} of my commanders already lowered their banners... `
          : '';
    return `${subReact}You challenge the very foundation of the Seals. Explain how freedom avoids chaos.`;
  }
  return 'Without the Sky-Seals, tempests tore the valleys apart. Convince me why untamed freedom is worth the risk.';
}

/**
 * Send player persuasion message to the configured OpenAI-compatible LLM gateway,
 * falling back cleanly to `evaluateOfflinePersuasion` when offline or invalid.
 */
export async function sendPersuasionTurn(req: PersuasionRequest): Promise<PersuasionResult> {
  const { baseUrl, apiKey, model } = aiConfig();

  // In a static production build with only the dev-proxy default `/llm/v1`,
  // skip network call cleanly unless a real endpoint/proxy was configured.
  const isProdDefaultProxy =
    typeof import.meta !== 'undefined' &&
    Boolean(import.meta.env?.PROD) &&
    baseUrl === '/llm/v1' &&
    !import.meta.env?.VITE_AI_BASE_URL;

  if (isProdDefaultProxy) {
    return evaluateOfflinePersuasion(req);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PERSUASION_TIMEOUT_MS);

  const messages: ChatMessage[] = [{ role: 'system', content: buildSystemPrompt(req) }];

  for (const turn of req.history.slice(-8)) {
    messages.push({
      role: turn.role === 'player' ? 'user' : 'assistant',
      content: turn.text,
    });
  }
  messages.push({ role: 'user', content: req.playerMessage });

  try {
    const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.65,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return evaluateOfflinePersuasion(req);
    }

    const data = (await response.json()) as RawCompletion;
    if (data.offline) return evaluateOfflinePersuasion(req);
    const rawContent = data.choices?.[0]?.message?.content;
    if (!rawContent) return evaluateOfflinePersuasion(req);

    const parsed = parsePersuasionJson(rawContent, req.currentScore);
    if (!parsed) return evaluateOfflinePersuasion(req);

    return {
      ...parsed,
      source: 'llm',
    };
  } catch {
    return evaluateOfflinePersuasion(req);
  } finally {
    clearTimeout(timeout);
  }
}
