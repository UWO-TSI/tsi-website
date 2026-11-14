// Prints specs/evidence/moderation/filter-table.md: cd web && npx tsx scripts/filterTable.ts > ../specs/evidence/moderation/filter-table.md
import { CONTACT_BLOCKED, CONTACT_PASSED, MASKED, PASSED } from "../lib/moderation/filterCases";
import { containsContact } from "../lib/moderation/chatText";
import { containsProfanity, maskProfanity } from "../lib/moderation/profanity";
const esc = (s: string) => "`" + s.replace(/\|/g, "\\|") + "`";
const o: string[] = [];
o.push("# The word filter and contact-detail block: test table", "", "Printed from `web/lib/moderation/filterCases.ts` through the real functions (`containsProfanity`, `maskProfanity`, `containsContact`); the same cases are asserted in `chatText.test.ts` and `profanity.test.ts`, and `realtime/test/chat.test.ts` runs them through the chat checks. Regenerate with the script in the lane file.", "");
o.push("## World chat: a filtered word is masked, the line still goes", "", "| Typed | Shown to everyone | Result |", "|---|---|---|");
for (const [line] of MASKED) { const m = maskProfanity(line); const refused = containsProfanity(m); o.push(`| ${esc(line)} | ${refused ? "(refused: the word is spread over several)" : esc(m)} | ${refused ? "refused with a notice" : "masked, sent"} |`); }
for (const line of PASSED) o.push(`| ${esc(line)} | ${esc(maskProfanity(line))} | passed unchanged |`);
o.push("", "## World chat and table chat: contact details are refused for everyone", "", "| Typed | Result |", "|---|---|");
for (const line of CONTACT_BLOCKED) o.push(`| ${esc(line)} | ${containsContact(line) ? "refused: \"Keep emails, phone numbers and @handles out of chat. Send a friend request instead.\"" : "PASSED (bug)"} |`);
for (const line of CONTACT_PASSED) o.push(`| ${esc(line)} | ${containsContact(line) ? "REFUSED (bug)" : "passed"} |`);
o.push("", "## Known limits", "", "- A handle or number spelled out in words (\"four one six ...\") passes. Reports and the rules cover it.", "- A bare 7 to 9 digit number with no separators passes (it could be a coin count). Ten or more digits are refused.", "- \"snap is cool\" style lines (a platform word, then \"is\" or a colon, then a word) are refused: that is the usual way to hand out a handle, and a few honest lines are caught too.", "- Names (world names), letters, table chat and NPC chat refuse a filtered word with a notice instead of masking it.");
console.log(o.join("\n"));
