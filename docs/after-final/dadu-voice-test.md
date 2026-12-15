# Testing Mina's voice with users, before switching it on

Mina's spoken help is built and off. Turn it on for everyone only after this test. **The test has not been run.**

## Who

Eight people: at least three over 50, three who read with difficulty, two from outside Dhaka who speak with a regional accent. Get their agreement in plain words. Record no audio; take notes.

## Setup

A mid-range Android phone on mobile data, a test deployment with `NEXT_PUBLIC_FLAG_DADU=1` and `NEXT_PUBLIC_FLAG_DADU_VOICE=1`.

## Tasks (say the task, then stay quiet)

1. "Your road is broken. Tell someone."
2. "Find out what happened to a problem you reported." (give them a sample number)
3. "Ask who your MP is."
4. In a noisy place, repeat task 1.

## Note for each

Did they finish without help? Did Mina understand them? Did they understand Mina? Where did they stop?

## Switch it on only if

- At least 6 of 8 finish tasks 1 and 2 without help.
- Nobody is sent to the wrong place on an emergency sentence.
- Everyone found how to stop the voice and type.

Also run the [speech accuracy protocol](../aibc/pilot/ai-real-use.md) and decide from the worst group, not the average.
