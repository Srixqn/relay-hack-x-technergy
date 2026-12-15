// Generate shared copy once. Both hooks use the same validated body and caption.

import { chatJson } from '../llm.js';
import { normalize, contentPolicyGate } from '../gates/content-policy.js';

const CAPTION = {
  ne: 'निरन्तर प्रयास गर्नुहोस्।',
  en: 'Keep showing up.',
};

// First matching topic wins. Keywords cover English, Devanagari and common romanized Nepali.
const TOPICS = [
  {
    topic: 'doubt',
    match: /doubt|night|sleep|overthink|anxi|fear|worr|शंका|डर|रात|निद्रा|चिन्ता|\b(?:dar|raat|chinta)\b/iu,
    ne: {
      question: 'राति शंकाले निदाउन दिँदैन?',
      action: 'शंकालाई आज यसरी जित्नुहोस्।',
      script: 'राति मनमा अनेक शंका आउन सक्छन्। मनमा खेलिरहेको एउटा चिन्ता लेख्नुहोस्। भोलि गर्न सकिने एउटा काम रोज्नुहोस्। त्यो काम कहिले गर्ने भनेर तोक्नुहोस्। अब कापी बन्द गरेर आराम गर्नुहोस्।',
      compact: 'एउटा चिन्ता लेख्नुहोस्। सानो काम रोज्नुहोस्। भोलिको समय तोक्नुहोस्। अब आराम गर्नुहोस्।',
    },
    en: {
      question: 'Why do your doubts get louder at night?',
      action: "Turn late-night doubts into tomorrow's action.",
      script: 'At midnight, one mistake can sound like a verdict. Your doubt skips the mornings you tried again. Write down one small thing you finished today. Leave that note beside your alarm. Tomorrow, read it and keep showing up.',
      compact: 'Doubt gets loud. Recall one win. Write it down. Read it tomorrow. Keep going.',
    },
  },
  {
    topic: 'failure',
    match: /fail|setback|reject|lost|losing|असफल|हार|\b(?:asafal|haar)\b/iu,
    ne: {
      question: 'असफल भएर हिम्मत हार्नुभयो?',
      action: 'असफलतालाई पाठमा यसरी बदल्नुहोस्।',
      script: 'एउटा असफलताले तपाईंको क्षमता तोक्दैन। कहाँ कठिनाइ भयो भनेर सम्झनुहोस्। त्यसबाट सिकेको एउटा कुरा लेख्नुहोस्। अर्को पटक के बदल्ने भनेर सोच्नुहोस्। आजै त्यो नयाँ तरिका अपनाउनुहोस्।',
      compact: 'एकछिन रोकिनुहोस्। गल्ती सम्झनुहोस्। नयाँ उपाय रोज्नुहोस्। फेरि प्रयास गर्नुहोस्।',
    },
    en: {
      question: 'Has a setback shaken your confidence?',
      action: 'Turn a failure into a lesson.',
      script: "One setback doesn't erase what you've learned. Think about the moment you got stuck. Write down one thing you could change. Try it on a smaller task today. Notice what feels different this time.",
      compact: 'Pause. Notice what happened. Choose one change. Try again. Learn from it.',
    },
  },
  {
    topic: 'start',
    match: /start|habit|lazy|procrastinat|disciplin|consisten|routine|सुरु|बानी|अल्छी|\b(?:suru|bani|alchhi)\b/iu,
    ne: {
      question: 'सुरु गर्न सधैं भोलि पर्खनुहुन्छ?',
      action: 'आजै पाँच मिनेटबाट सुरु गर्नुहोस्।',
      script: 'बानी बसाल्न सानो कामबाट थाल्नुहोस्। हरेक दिन गर्ने एउटा काम सम्झनुहोस्। त्यसपछि नयाँ कामका लागि पाँच मिनेट छुट्याउनुहोस्। सकिएपछि पात्रोमा चिनो लगाउनुहोस्। भोलि पनि त्यही समयमा दोहोर्‍याउनुहोस्।',
      compact: 'सानो काम रोज्नुहोस्। आजै थाल्नुहोस्। पात्रोमा चिनो लगाउनुहोस्। भोलि दोहोर्‍याउनुहोस्।',
    },
    en: {
      question: 'Always waiting for tomorrow to start?',
      action: 'Start with five minutes today.',
      script: 'Pick a habit you want to build. Link it to something you already do. After breakfast, read one page of a book. Leave the book beside your cup. Tomorrow, open it to the next page.',
      compact: 'Pick one habit. Start small. Finish today. Mark your calendar. Repeat tomorrow.',
    },
  },
  {
    topic: 'study',
    match: /study|exam|student|focus|पढाइ|परीक्षा|ध्यान|\b(?:padhai|pariksha)\b/iu,
    ne: {
      question: 'पढाइमा मन लाग्दैन?',
      action: 'ध्यान फर्काउने सजिलो तरिका।',
      script: 'पढ्न बस्दा फोन टाढा राख्नुहोस्। आज पढ्ने एउटा पाना छान्नुहोस्। दस मिनेट त्यही पानामा ध्यान दिनुहोस्। किताब बन्द गरेर पढेको कुरा सम्झनुहोस्। बुझेको कुरा आफ्नै शब्दमा लेख्नुहोस्।',
      compact: 'फोन टाढा राख्नुहोस्। एउटा पाना पढ्नुहोस्। किताब बन्द गर्नुहोस्। पढेको कुरा सम्झनुहोस्।',
    },
    en: {
      question: 'Do you find it hard to focus while studying?',
      action: 'Put your phone away and focus on one subject.',
      script: 'Put your phone out of reach. Choose one page and set a ten-minute timer. Read with one question in mind. Close the book when the timer rings. Explain the main idea in your own words.',
      compact: 'Put distractions away. Read one page. Pause. Close the book. Recall one idea.',
    },
  },
];
const GENERAL = {
  topic: 'general',
  ne: {
    question: 'आज आफूलाई कमजोर ठान्नुभयो?',
    action: 'आजको सानो कदम यसरी चाल्नुहोस्।',
    script: 'पहिले पार गरेको एउटा कठिनाइ सम्झनुहोस्। त्यतिबेला के कुराले सघायो भनेर सोच्नुहोस्। आज पनि त्यही उपाय अपनाउन सक्नुहुन्छ। अहिले गर्न सकिने एउटा काम रोज्नुहोस्। त्यही कामबाट सुरुवात गर्नुहोस्।',
    compact: 'एकछिन रोकिनुहोस्। आफ्नो क्षमता सम्झनुहोस्। एउटा काम रोज्नुहोस्। आजै थाल्नुहोस्।',
  },
  en: {
    question: 'Are you doubting yourself today?',
    action: 'Choose one small step you can take today.',
    script: "Think of a challenge you've already faced. What helped you get through it? Choose one thing that worked back then. Find a way to use it today. Start with the part you can do now.",
    compact: 'Take a breath. Remember a challenge. Recall what helped. Choose one step. Start today.',
  },
};

const langOf = (pack) => (String(pack.language).startsWith('ne') ? 'ne' : 'en');

const DEFAULT_SECONDS = 15;

// Prefer a duration attached to the video over a time mentioned in its subject.
export function durationFromBrief(brief) {
  const text = normalize(brief);
  const times = /\b(\d+(?:\.\d+)?)\s*[-‐‑–]?\s*(s|secs?|seconds?|mins?|minutes?)\b/g;
  let seconds;
  for (const match of text.matchAll(times)) {
    const minutes = match[2].startsWith('min');
    const value = Number(match[1]) * (minutes ? 60 : 1);
    const before = text.slice(0, match.index);
    const after = text.slice(match.index + match[0].length);
    if (/^\s*(?:youtube\s+)?(?:shorts?|video|reel|clip)\b/.test(after) ||
        /\b(?:duration|length|make it|lasts?|runs?)\s*[:=]?\s*$/.test(before)) {
      seconds = value;
      break;
    }
    if (!minutes && !/^\s+(?:rule|habit|exercise|timer|break|pause)\b/.test(after)) seconds ??= value;
  }
  return Math.min(30, Math.max(10, Math.round(seconds ?? DEFAULT_SECONDS)));
}

export function templateScript(brief, pack, duration = durationFromBrief(brief)) {
  const lang = langOf(pack);
  const pick = TOPICS.find((t) => t.match.test(brief)) ?? GENERAL;
  const { question, action, script, compact } = pick[lang];
  const body = duration < 20 ? compact : script;
  const fallback = pick === GENERAL ? TOPICS[0][lang] : GENERAL[lang];
  const alternate = duration < 20 ? fallback.compact : fallback.script;
  return { question, action, script: normalize(brief).includes(normalize(body)) ? alternate : body,
    caption: CAPTION[lang], source: 'template', topic: pick.topic };
}

const SCHEMA = {
  type: 'object',
  required: ['question_hook', 'action_hook', 'script'],
  properties: {
    question_hook: { type: 'string', maxLength: 120 },
    action_hook: { type: 'string', maxLength: 120 },
    script: { type: 'string', maxLength: 320 },
  },
};
const sentences = (t) => t.split(/(?<=[।॥!?.])\s+/u).map((s) => s.trim()).filter(Boolean);
const DEVANAGARI = /\p{Script=Devanagari}/u;
const LATIN = /\p{Script=Latin}/u;

/** Code checks on model output. Returns the reason it was refused, or null. */
export function checkModelScript(out, { brief, pack, duration = durationFromBrief(brief) }) {
  const lang = langOf(pack);
  const fields = ['question_hook', 'action_hook', 'script'];
  if (out?.caption !== undefined) fields.push('caption');
  if (!out || fields.some((k) => typeof out[k] !== 'string' || out[k].trim().length < 3)) return 'missing_field';
  if (fields.some((k) => /[{}\\\r\n]/.test(out[k]))) return 'bad_characters';
  if (fields.some(k => /[\p{Cc}\p{Cf}]/u.test(out[k]))) return 'bad_characters';
  if (lang === 'ne' && fields.some((k) => !DEVANAGARI.test(out[k]) || LATIN.test(out[k]))) return 'not_devanagari';
  if (lang === 'en' && fields.some((k) => !LATIN.test(out[k]) || /[^\p{Script=Latin}\p{P}\p{N}\s]/u.test(out[k]))) return 'not_english';
  if (!out.question_hook.trim().endsWith('?')) return 'question_hook_not_question';
  if (normalize(out.question_hook) === normalize(out.action_hook)) return 'same_hooks';
  if (out.action_hook.trim().endsWith('?')) return 'action_hook_is_question';
  if (out.caption && (out.caption.length > 55 || [out.question_hook, out.action_hook].some(t => normalize(t) === normalize(out.caption)))) return 'invalid_caption';
  const lines = sentences(out.script);
  if (lines.length < 3 || lines.length > 6) return 'script_sentence_count';
  if ([out.question_hook, out.action_hook, ...lines].some(line => line.length > 65 || line.split(/\s+/).length > 10)) return 'line_too_long';
  if (out.script.trim().split(/\s+/).length > (duration - 3) * 2.6) return 'line_too_long';
  const b = normalize(brief);
  if (b.length >= 12 && (fields.some(k => normalize(out[k]).includes(b)) || b.includes(normalize(out.script)))) return 'echoes_brief';
  if (/^(?:please )?(?:create|write|generate|produce|make)\b.*\b(?:short|video|reel|script)\b/im.test(out.script)) return 'echoes_brief';
  const text = fields.map(k => out[k]).join('\n');
  if (/\b(?:guarantee[ds]?|cures?|miracle|medical treatment|heals? (?:your )?(?:anxiety|depression|insomnia))\b/i.test(text)) return 'banned_claim';
  return contentPolicyGate(text, pack.banned_claims);
}

async function modelScript(brief, pack, chat, duration) {
  const lang = langOf(pack);
  const system = [
    'You write the copy for one short vertical motivational video.',
    lang === 'ne' ? 'Write everything in Nepali, in Devanagari script only.' : 'Write everything in English.',
    'question_hook: one short question that opens the video.',
    'action_hook: one short line that tells the viewer what to do.',
    'script: write ' + (duration < 20 ? 'four very short sentences' : 'four to six short sentences') + ' for a ' + duration + '-second video. Do not repeat the brief or production instructions.',
    'Use at most ten words per sentence or hook. Avoid guarantees and medical claims.',
  ].join('\n');
  const out = await chat(system, 'Topic of the video: ' + brief, SCHEMA);
  const refused = checkModelScript(out, { brief, pack, duration });
  if (refused) throw new Error('The generated script failed validation (' + refused + ').');
  return { question: out.question_hook.trim(), action: out.action_hook.trim(), script: out.script.trim(), caption: CAPTION[lang], source: 'local_model', topic: null };
}


export async function writeScript({brief,pack,duration,chat=chatJson}) {
  if (process.env.SPANDA_MODEL) {
    try {return await modelScript(brief,pack,chat,duration)}
    catch { console.warn('Local model unavailable or output rejected. Using a checked template.') }
  }
  return templateScript(brief,pack,duration)
}
