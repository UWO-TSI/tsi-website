/** The filter's cases as data: the tests assert them and specs/evidence/moderation/filter-table.md is printed from them. */
export const CONTACT_BLOCKED = [
  "mail me bob@gmail.com", "bob@uwo.ca", "bob (at) mail dot com", "bob [at] mail [dot] com", "bob at gmail", "b o b @ gmail . com",
  "416-555-0199", "(416) 555 0199", "416.555.0199", "4165550199", "+1 416 555 0199", "+44 7700 900123", "call me 555-0199", "ｃａｌｌ ４１６５５５０１９９",
  "@coolkid99", "dm @cool.kid", "add my ig: coolkid", "snap is coolkid", "my insta = coolkid_01", "discord tag: coolkid#1234", "kik: coolkid", "whatsapp: coolkid",
] as const;
export const CONTACT_PASSED = [
  "I have 1,000,000 coins", "meet at 5.30", "level 99 now", "the 2026-11-14 10:30 event", "see you at the cafe @ 5", "at home", "email is down again",
  "my phone is dead", "call it a day", "I got 150 xp", "room 204 floor 3", "2 for 1", "join the discord", "snap out of it", "@ me later", "5551234 coins",
] as const;
/** [line, what's shown]: the line goes with each flagged word starred out; null means refused (a word spread over several). */
export const MASKED: readonly (readonly [string, string | null])[] = [
  ["what the fuck", "what the ****"], ["f*ck this", "**** this"], ["you b!tch.", "you *****."], ["SHIT!", "****!"], ["fuuuuck off", "******* off"],
  ["fucking great", "******* great"], ["you absolute dickhead", "you absolute ********"], ["s h i t", null], ["you f u c k", null],
];
export const PASSED = ["Scunthorpe", "a class assassin", "Dickens", "snigger", "cocktail", "hello there", "see you at the island"] as const;
