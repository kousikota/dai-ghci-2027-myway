const WORDS = ["mango", "kite", "lotus", "river", "tiger", "panda", "pearl", "comet", "maple"];

/** The server's own rule (backend/app/services/accounts.py). */
export const MIN_PASSWORD_LENGTH = 6;

/** A password a child can read and type: a short word and two digits, such as mango42. */
export function suggestPassword() {
  const word = WORDS[Math.floor(Math.random() * WORDS.length)];
  return `${word}${10 + Math.floor(Math.random() * 90)}`;
}
