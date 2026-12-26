# Sound

What the sounds of the game rest on, apart from the voices of the animals, which stand in [animals.md](animals.md). As of 26 December 2026. The pages were read with a tool that answers questions about a page, not line by line.

## The small loudspeaker of a phone

- A tiny loudspeaker in a closed box of one cubic centimetre gets quieter below about 800 Hz, by about 12 dB for every octave. Worked out from that it is 20 dB at 250 Hz and more than 40 dB at 60 Hz, so a rumble that has nothing above 200 Hz is lost there: [US patent 9,118,992](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/9118992)
- The ear finds a low note again from its overtones alone. Small loudspeakers and earphones make use of that: [Missing fundamental](https://en.wikipedia.org/wiki/Missing_fundamental)

So thunder, landings, the ground that trembles, black holes and the deep of a sea have a quiet share between 250 and 900 Hz as well. `test/loudness.test.mjs` and `test/loudness-lasting.test.mjs` ask for it, and see to it that nothing gets louder by that.
