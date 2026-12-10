import LEARNING_PATHS_SERVER_URL from '../../../../../config/learningPathsServerUrl';

// Lesson "Listen" lines spoken in the lesson voice (ElevenLabs on aivorah-learning-paths-service).
// Each line is made once and saved on the server; afterwards every student gets the saved file.
export type WordTiming = { word: string; startTime: number; endTime: number };
export type LessonSpeech = { audioUrl: string; wordTimings: WordTiming[] | null };

const lines = new Map<string, Promise<LessonSpeech | null>>();
// After the server says narration is off (not configured, signed out, too many requests), stop asking for a while.
const PAUSE_MS = 5 * 60 * 1000;
let pausedUntil = 0;

async function idToken(): Promise<string | null> {
  // Loaded only when needed, so screens and tests that never narrate don't start Firebase.
  const { auth } = await import('../../../../../config/firebase');
  await auth.authStateReady?.();
  return (await auth.currentUser?.getIdToken()) || null;
}

async function request(text: string): Promise<LessonSpeech | null> {
  const token = await idToken();
  if (!token) return null;
  const res = await fetch(`${LEARNING_PATHS_SERVER_URL}/lesson-narration/speech`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) {
    if ([401, 403, 429, 503].includes(res.status)) pausedUntil = Date.now() + PAUSE_MS;
    return null;
  }
  const data = await res.json();
  return data?.audioUrl ? { audioUrl: data.audioUrl, wordTimings: Array.isArray(data.wordTimings) ? data.wordTimings : null } : null;
}

// Resolves to null when the line can't be had in the lesson voice; the caller then uses the browser voice.
export function lessonSpeech(text: string): Promise<LessonSpeech | null> {
  if (!text || Date.now() < pausedUntil) return Promise.resolve(null);
  const known = lines.get(text);
  if (known) return known;
  const job = request(text).catch(() => null).then((speech) => {
    if (!speech) lines.delete(text); // try again next time
    return speech;
  });
  lines.set(text, job);
  return job;
}

export function __resetLessonSpeech() {
  lines.clear();
  pausedUntil = 0;
}
