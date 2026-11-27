/** Le texte se termine-t-il par une fin de mot (espace ou ponctuation) ? */
export const endsWithBoundary = (text: string) => /[\s.,;:!?]$/.test(text);

/** Texte jusqu'au dernier mot terminé : le mot en cours de frappe est ignoré. */
export function committedText(text: string): string {
  const match = text.match(/^[\s\S]*[\s.,;:!?]/);
  return match ? match[0].trim() : '';
}

/** Découpe en phrases terminées (. ! ?) + phrase en cours. */
export function splitSentences(text: string): { done: string[]; current: string } {
  const done: string[] = [];
  const re = /[^.!?]*[.!?]+/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const sentence = m[0].trim();
    if (sentence.replace(/[.!?]/g, '').trim()) done.push(sentence);
    last = re.lastIndex;
  }
  return { done, current: text.slice(last).trim() };
}

export const countWords = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0);

export const newId = () =>
  Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
