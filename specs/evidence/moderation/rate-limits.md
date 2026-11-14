# Chat rate limits against a typist and a spammer

Run through the real `checkChat` meter (`realtime/src/rooms/chat.ts`), a 30-day-old member, one line accepted counts. The same runs are asserted in `realtime/test/chat.test.ts` ("the meter against a typist and a spammer").

| Who | What they do | Old limits (6 a min, 60 an hr) | New limits (10 a min, 150 an hr) |
|---|---|---|---|
| Brisk typist | short lines 2 to 6 s apart (about 18 a minute at the fastest) for 5 minutes | 30 sent, 54 refused: stopped 9 lines in 10 | 50 sent, 34 refused: the first burst of 10 goes, then it paces them |
| Quick back and forth | a reply every 1.8 s for 90 s | 12 sent, 38 refused | 20 sent, 30 refused |
| Ordinary conversation | a line every 12 s for 10 minutes | all sent | all sent (50) |
| Spammer | a different line every 1.6 s for an hour | 60 sent (1 a minute average) | 150 sent (10 in the first minute, then 2.5 a minute average) |
| New public account, first day | a line every 2 s | 2 a minute (slow mode) | 2 a minute (slow mode, unchanged) |

What it means:

- 6 a minute felt like a muzzle for a normal talker: one line every 10 seconds, with nothing left over for a burst of quick replies. 10 a minute lets a real chat run and still caps a flood at a quarter of what the 1.5 second gap alone would allow (40 a minute).
- 150 an hour is an average of 2.5 lines a minute for a full hour, which a long session of fishing and chatting reaches and a spammer wastes in a quarter of an hour. The repeat rule (no same text in 30 s) and the word filter still apply to every line.
- A spammer is capped, not stopped: a moderator mute is what stops one. The Discord post makes a report reach a moderator.
- Other limits, unchanged and checked: raw `chat` messages 2 a second with a burst of 3 (a flood is dropped without an answer); letters 10 a day and 3 to one recipient a day; table chat 6 a minute and 60 an hour; reports 5 an hour and, new here, 15 a day; name reports 5 an hour (new).
