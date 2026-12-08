export function buildTutorOpening(objective: string, examplePhrase: string, englishMeaning: string): string {
  const goal = objective.trim().replace(/[.!?]+$/, "");
  const action = goal.charAt(0).toLowerCase() + goal.slice(1);
  const phrase = `“${examplePhrase.trim()}”`;
  return [
    `Hi! In this lesson, you'll practice how to ${action}.`,
    phrase,
    `That means “${englishMeaning.trim()}”`,
    `Now you say, ${phrase}`,
  ].join("\n");
}
