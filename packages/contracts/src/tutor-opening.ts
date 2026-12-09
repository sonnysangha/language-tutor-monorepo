export function buildTutorOpening(
  objective: string,
  examplePhrase: string,
  englishMeaning: string,
  setting?: string
): string {
  const goal = objective.trim().replace(/[.!?]+$/, "");
  const action = goal.charAt(0).toLowerCase() + goal.slice(1);
  const phrase = `“${examplePhrase.trim()}”`;
  const trimmedSetting = setting?.trim();
  const sceneLine = trimmedSetting
    ? `Picture us at ${trimmedSetting.charAt(0).toLowerCase() + trimmedSetting.slice(1)} — we'll practice how to ${action} and carry a real conversation.`
    : `We'll practice how to ${action} and carry a real conversation.`;
  return [
    `Hi! ${sceneLine}`,
    `Start with ${phrase} (“${englishMeaning.trim()}”), and we'll build from there.`,
    `Whenever you're ready, try ${phrase}`,
  ].join("\n");
}
