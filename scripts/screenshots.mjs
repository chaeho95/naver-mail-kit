// Captures from the synthetic mailbox only. Keep AI connection guides text-only.
const terminal = ['inbox', 'message', 'approval', 'sent', 'send-review'];
export const screenshots = terminal.flatMap((name) =>
  ['ko', 'en'].map((lang) => 'docs/assets/' + name + '-' + lang + '.png'),
);
