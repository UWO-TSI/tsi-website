# The word filter and contact-detail block: test table

Printed from `web/lib/moderation/filterCases.ts` through the real functions (`containsProfanity`, `maskProfanity`, `containsContact`); the same cases are asserted in `chatText.test.ts` and `profanity.test.ts`, and `realtime/test/chat.test.ts` runs them through the chat checks. Regenerate with the script in the lane file.

## World chat: a filtered word is masked, the line still goes

| Typed | Shown to everyone | Result |
|---|---|---|
| `what the fuck` | `what the ****` | masked, sent |
| `f*ck this` | `**** this` | masked, sent |
| `you b!tch.` | `you *****.` | masked, sent |
| `SHIT!` | `****!` | masked, sent |
| `fuuuuck off` | `******* off` | masked, sent |
| `fucking great` | `******* great` | masked, sent |
| `you absolute dickhead` | `you absolute ********` | masked, sent |
| `s h i t` | (refused: the word is spread over several) | refused with a notice |
| `you f u c k` | (refused: the word is spread over several) | refused with a notice |
| `Scunthorpe` | `Scunthorpe` | passed unchanged |
| `a class assassin` | `a class assassin` | passed unchanged |
| `Dickens` | `Dickens` | passed unchanged |
| `snigger` | `snigger` | passed unchanged |
| `cocktail` | `cocktail` | passed unchanged |
| `hello there` | `hello there` | passed unchanged |
| `see you at the island` | `see you at the island` | passed unchanged |

## World chat and table chat: contact details are refused for everyone

| Typed | Result |
|---|---|
| `mail me bob@gmail.com` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `bob@uwo.ca` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `bob (at) mail dot com` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `bob [at] mail [dot] com` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `bob at gmail` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `b o b @ gmail . com` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `416-555-0199` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `(416) 555 0199` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `416.555.0199` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `4165550199` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `+1 416 555 0199` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `+44 7700 900123` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `call me 555-0199` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `ｃａｌｌ ４１６５５５０１９９` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `@coolkid99` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `dm @cool.kid` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `add my ig: coolkid` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `snap is coolkid` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `my insta = coolkid_01` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `discord tag: coolkid#1234` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `kik: coolkid` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `whatsapp: coolkid` | refused: "Keep emails, phone numbers and @handles out of chat. Send a friend request instead." |
| `I have 1,000,000 coins` | passed |
| `meet at 5.30` | passed |
| `level 99 now` | passed |
| `the 2026-11-14 10:30 event` | passed |
| `see you at the cafe @ 5` | passed |
| `at home` | passed |
| `email is down again` | passed |
| `my phone is dead` | passed |
| `call it a day` | passed |
| `I got 150 xp` | passed |
| `room 204 floor 3` | passed |
| `2 for 1` | passed |
| `join the discord` | passed |
| `snap out of it` | passed |
| `@ me later` | passed |
| `5551234 coins` | passed |

## Known limits

- A handle or number spelled out in words ("four one six ...") passes. Reports and the rules cover it.
- A bare 7 to 9 digit number with no separators passes (it could be a coin count). Ten or more digits are refused.
- "snap is cool" style lines (a platform word, then "is" or a colon, then a word) are refused: that is the usual way to hand out a handle, and a few honest lines are caught too.
- Names (world names), letters, table chat and NPC chat refuse a filtered word with a notice instead of masking it.
