/**
 * Curated, non-judgmental Love Note & support suggestions library (zero AI APIs).
 * Precedence (PRD FR-13):
 *   explicit care request -> explicitly shared mood -> permitted phase -> neutral message
 * Never infers emotions or conflict from menstrual phases.
 */

import type { CareRequestOption, CyclePhase } from "@/types/domain";

export interface MessageSuggestion {
  id: string;
  context: string;
  category: "care" | "mood" | "phase" | "general";
  body: string;
}

export const CARE_REQUEST_LABELS: Record<CareRequestOption, string> = {
  extra_love: "A little extra love",
  someone_to_talk_to: "Someone to talk to",
  personal_space: "Personal space",
  comfort_and_care: "Comfort and care",
  practical_help: "A helping hand",
  favourite_food: "Favourite food",
  quality_time: "Quality time",
  doing_great: "I'm doing great",
};

const CARE_SUGGESTIONS: Partial<Record<CareRequestOption, MessageSuggestion>> = {
  personal_space: {
    id: "care-space",
    context: "Requests personal space",
    category: "care",
    body: "Take all the time you need. I'm here whenever you want me.",
  },
  extra_love: {
    id: "care-love",
    context: "Wants extra love",
    category: "care",
    body: "Sending you extra warmth and love today. You mean so much to me.",
  },
  someone_to_talk_to: {
    id: "care-talk",
    context: "Wants to talk",
    category: "care",
    body: "I'm here and ready to listen whenever you feel like talking.",
  },
  comfort_and_care: {
    id: "care-comfort",
    context: "Wants comfort & care",
    category: "care",
    body: "Hope you can take it easy today. Let me know what would feel most comforting.",
  },
  practical_help: {
    id: "care-help",
    context: "Needs a helping hand",
    category: "care",
    body: "Let me take something off your plate today. Tell me what would help most.",
  },
  favourite_food: {
    id: "care-food",
    context: "Craving favourite food",
    category: "care",
    body: "Want me to pick up or make your favourite food today?",
  },
  quality_time: {
    id: "care-time",
    context: "Wants quality time",
    category: "care",
    body: "I'd love to spend a little quiet time together today, if you'd like.",
  },
  doing_great: {
    id: "care-great",
    context: "Doing great",
    category: "care",
    body: "So happy to hear you're feeling good today!",
  },
};

const MOOD_SUGGESTIONS: Record<string, MessageSuggestion> = {
  tired: {
    id: "mood-tired",
    context: "Shared tired mood",
    category: "mood",
    body: "You don't have to do everything today. I'm here for you.",
  },
  low: {
    id: "mood-low",
    context: "Shared low mood",
    category: "mood",
    body: "Would you like to talk, or would some quiet company feel better?",
  },
  sad: {
    id: "mood-sad",
    context: "Shared sad mood",
    category: "mood",
    body: "Thinking of you gently today. No rush to reply—I'm here for you.",
  },
  anxious: {
    id: "mood-anxious",
    context: "Shared anxious mood",
    category: "mood",
    body: "Take things one small step at a time. I'm right here with you.",
  },
  happy: {
    id: "mood-happy",
    context: "Shared happy mood",
    category: "mood",
    body: "Seeing you happy makes my day better.",
  },
  calm: {
    id: "mood-calm",
    context: "Shared calm mood",
    category: "mood",
    body: "Glad today feels peaceful for you. Wishing you a gentle rest of the day.",
  },
  energetic: {
    id: "mood-energetic",
    context: "Shared energetic mood",
    category: "mood",
    body: "Love your energy today! Hope something wonderful happens.",
  },
};

const PHASE_SUGGESTIONS: Partial<Record<CyclePhase, MessageSuggestion>> = {
  menstrual: {
    id: "phase-menstrual",
    context: "Menstrual phase",
    category: "phase",
    body: "Take some rest today, love. Let me know if there's anything I can do for you.",
  },
};

export const GENERAL_LOVE_SUGGESTIONS: readonly MessageSuggestion[] = [
  {
    id: "gen-1",
    context: "Thinking of you",
    category: "general",
    body: "Hope your day is going well. Thinking of you.",
  },
  {
    id: "gen-2",
    context: "Appreciation",
    category: "general",
    body: "Just wanted to remind you how grateful I am for you.",
  },
  {
    id: "gen-3",
    context: "Gentle check-in",
    category: "general",
    body: "No rush to reply — just sending a warm hello.",
  },
  {
    id: "gen-4",
    context: "Soft encouragement",
    category: "general",
    body: "You're doing enough just as you are today.",
  },
];

export function getSuggestedMessages(context: {
  careSelections?: CareRequestOption[] | null;
  sharedMood?: string | null;
  permittedPhase?: CyclePhase | null;
}): MessageSuggestion[] {
  const results: MessageSuggestion[] = [];
  const seen = new Set<string>();

  const push = (item: MessageSuggestion | undefined) => {
    if (!item || seen.has(item.id)) return;
    seen.add(item.id);
    results.push(item);
  };

  // Strict PRD precedence: personal_space takes top priority!
  if (context.careSelections?.includes("personal_space")) {
    push(CARE_SUGGESTIONS.personal_space);
  }
  for (const sel of context.careSelections ?? []) {
    push(CARE_SUGGESTIONS[sel]);
  }
  if (context.sharedMood) {
    push(MOOD_SUGGESTIONS[context.sharedMood.toLowerCase()]);
  }
  if (context.permittedPhase) {
    push(PHASE_SUGGESTIONS[context.permittedPhase]);
  }
  for (const gen of GENERAL_LOVE_SUGGESTIONS) {
    push(gen);
  }

  return results;
}
