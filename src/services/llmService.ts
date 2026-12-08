import { askChat, type ChatMessage } from '@/ai/client';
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

const HIERARCHY_BELOW: Record<BossId, Array<{ id: BossId; label: string }>> = {
  stormguard: [],
  thunderlord: [{ id: 'stormguard', label: 'Stormguard (Outer Gate Guardian)' }],
  stormlord: [
    { id: 'stormguard', label: 'Stormguard (Outer Gate Guardian)' },
    { id: 'thunderlord', label: 'General Thunderlord (Bastion Commander)' },
  ],
  thundergod: [
    { id: 'stormguard', label: 'Stormguard (Outer Gate Guardian)' },
    { id: 'thunderlord', label: 'General Thunderlord (Bastion Commander)' },
    { id: 'stormlord', label: 'Warlord Stormlord (Your Right-Hand)' },
  ],
};

/**
 * Extract and validate structured persuasion JSON from an LLM response.
 * Handles markdown fences and surrounding prose gracefully.
 */
export function parsePersuasionJson(
  rawText: string,
  previousScore: number,
  threshold: number = CONVINCE_THRESHOLD,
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

    const convinced = persuasion_score >= threshold;
    return {
      boss_reply: reply,
      persuasion_score,
      convinced,
    };
  } catch {
    return null;
  }
}

function buildHierarchyContext(bossId: BossId, sealsYielded: BossId[]): string {
  const below = HIERARCHY_BELOW[bossId];
  if (below.length === 0) return '';

  const yieldedLabels = below
    .filter((entry) => sealsYielded.includes(entry.id))
    .map((entry) => entry.label);
  const unbrokenLabels = below
    .filter((entry) => !sealsYielded.includes(entry.id))
    .map((entry) => entry.label);

  const yieldedLine =
    yieldedLabels.length > 0
      ? `Already yielded to Thunder Monkey: ${yieldedLabels.join(', ')}.`
      : 'None of your lower commanders have yielded yet.';
  const unbrokenLine =
    unbrokenLabels.length > 0 ? ` Still holding their Seal: ${unbrokenLabels.join(', ')}.` : '';

  return `\nChain of Command Status: ${yieldedLine}${unbrokenLine} React dynamically to this hierarchy state when relevant.`;
}

function buildSystemPrompt(req: PersuasionRequest): string {
  const threshold = req.boss.persuasionThreshold ?? CONVINCE_THRESHOLD;
  const hierarchyNote = buildHierarchyContext(req.boss.id, req.sealsYielded);

  return `${req.boss.systemPrompt}${hierarchyNote}

Evaluation rules (be skeptical and critical):
- Start from current persuasion_score (${req.currentScore}/100). Raise it meaningfully (+15 to +35) ONLY when the player directly engages with your specific motivation and philosophy.
- Give +0 or reduce persuasion_score (-5 to -20) for lazy flattery, intimidation, off-topic remarks, or one-word replies.
- Threshold to set convinced=true is persuasion_score >= ${threshold}.
- Turn: ${req.turnNumber} of ${req.maxTurns}.

Respond with ONE valid JSON object ONLY (no markdown, no extra text):
{
  "boss_reply": "In-character 1-3 sentence critical response reacting directly to the player's argument",
  "persuasion_score": <integer 0-100 reflecting cumulative conviction>,
  "convinced": <boolean, true when persuasion_score >= ${threshold}>
}`;
}

/**
 * Deterministic boss-specific offline persuasion evaluator.
 * Guarantees the game is 100% playable and winnable even when offline.
 */
export function evaluateOfflinePersuasion(req: PersuasionRequest): PersuasionResult {
  const threshold = req.boss.persuasionThreshold ?? CONVINCE_THRESHOLD;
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
    delta = words.length >= 5 ? 6 : -8;
  }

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
  const convinced = nextScore >= threshold;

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
 * Send full multi-turn persuasion conversation to the configured LLM gateway via `src/ai/client.ts`.
 * Falls back to `evaluateOfflinePersuasion` only if the network request fails or returns invalid JSON.
 */
export async function sendPersuasionTurn(req: PersuasionRequest): Promise<PersuasionResult> {
  const threshold = req.boss.persuasionThreshold ?? CONVINCE_THRESHOLD;

  const messages: ChatMessage[] = [{ role: 'system', content: buildSystemPrompt(req) }];
  for (const turn of req.history) {
    messages.push({
      role: turn.role === 'player' ? 'user' : 'assistant',
      content: turn.text,
    });
  }
  messages.push({ role: 'user', content: req.playerMessage });

  const rawContent = await askChat(messages, {
    temperature: 0.65,
    timeoutMs: PERSUASION_TIMEOUT_MS,
    jsonMode: true,
  });

  if (!rawContent) {
    return evaluateOfflinePersuasion(req);
  }

  const parsed = parsePersuasionJson(rawContent, req.currentScore, threshold);
  if (!parsed) {
    return evaluateOfflinePersuasion(req);
  }

  return {
    ...parsed,
    source: 'llm',
  };
}
