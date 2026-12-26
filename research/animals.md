# How the nine animals really live

Research for the game, as of 24 December 2026, the sources about voices as of 25 December. Groups, closeness, young, neighbours, the day, voices, eyes and skin, then jellyfish, schools of small fish and a check of the facts on screen.

How to read it:

- Every fact comes from a page that was opened. The link stands behind it.
- **computed** marks my own arithmetic with numbers from such a page.
- **not found** means that no opened page said it. It does not mean that nobody knows.
- The pages were read with a tool that answers questions about a page, not line by line, and of very long documents only a part. Check a number in its source before you print it for players.
- Two rounds used 45 and 25 calls to the web. The links that could close the gaps stand under [Open questions](#open-questions).

`social.json` holds the same findings as data. `derived` lists fields that I computed or narrowed down, `notFound` lists fields without a source. Those hold a placeholder and are not facts. The game does not read this file: its numbers stand in `src/life/social.js` and `src/life/social/pairs.js`, began with these findings and were tuned by watching the animals swim.

## Mothers and calves at a glance

|             | Length at birth, share of the mother     | Where it swims                                                       | Gap in lengths of the mother    | Drinks                                                                                | Stays                   | Colour                           |
| ----------- | ---------------------------------------- | -------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------- | ----------------------- | -------------------------------- |
| Humpback    | 0.35 (computed)                          | under her to drink, otherwise near her                               | touches her often               | every 7 to 9 min as a newborn (computed), about every 2 h after six months (computed) | about a year            | not found                        |
| Blue whale  | 0.28 (computed), later a little over 0.5 | beside her on the right, once under her belly                        | 0.25                            | not found                                                                             | 6 to 7 months           | not found                        |
| Sperm whale | about 0.35 (computed)                    | under her belly and tail                                             | touches her                     | 20 to 47 percent of the time in the first year                                        | sons 6 to 16 years      | not found                        |
| Orca        | 0.39 (computed)                          | near or against her at rest, exact place not found                   | touches her at rest             | about 5 s each time, rhythm not found                                                 | for life                | yellowish where adults are white |
| Dolphin     | 0.40 (computed), 0.8 at two years        | beside her 70 percent, under her tail 30 percent in week one         | 0.05, which is 10 cm (computed) | in very short bouts, rhythm not found                                                 | 3 to 6 years            | not found                        |
| Narwhal     | 0.40 to 0.45 in the first months         | at her tail 56 percent, beside her 27, above 10, behind 6 (computed) | 0.25 or less in 86.5 percent    | not found                                                                             | drinks for 2 to 6 years | evenly or unevenly grey          |

Whale sharks and mantas get no care after birth. For hammerheads no opened page mentions any.

What this means for a calf in the game:

- One pattern for all is wrong. A dolphin calf swims at the flank, a narwhal calf mostly at the tail, a sperm whale calf comes up from below.
- A dolphin calf keeps its place because the water around the mother carries it along. That works while it is within a few centimetres of her widest part ([Edwards 2002][edwards]).
- It keeps an eye on her. When it comes up for air, the eye on her side is open 91 to 100 percent of the time, and the eyes change roles when it changes sides ([Lyamin et al.][lyamin]).
- Trips away are short and get longer with age. The dolphin numbers below can drive them directly.
- When orcas attack, a humpback mother and her escort take the calf between them. More than two adults close a ring around it ([Pitman et al.][pitman]).

## How long they are

One unit of the game is 1.1 metres. `length` and `males` stand in `src/data/species.js`. You and every other mother are as long as a grown female.

| Animal      | In the game                                                                     | In the sea                                                                                                                                                                                                                               |
| ----------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Humpback    | 13.9 m                                                                          | adults 11 to 16 m ([FAO guide][fao])                                                                                                                                                                                                     |
| Blue whale  | 24.8 m                                                                          | mostly 23 to 27 m ([FAO guide][fao])                                                                                                                                                                                                     |
| Sperm whale | cows 11 m, bulls 16 m. Families have no bulls, those who travel alone are bulls | cows 11 to 13 m, bulls 16 m on average ([Alaska Department of Fish and Game][adfgsperm]). For the first ten years both grow alike                                                                                                        |
| Orca        | cows 6.3 m, bulls 7.1 m                                                         | fish eaters off northern Vancouver Island 6.28 and 7.14 m ([NOAA repository][orcanorth]), off the south 6.0 and 6.9 m ([Endangered Species Research 13][orcasouth]). The longest on record are 7.7 and 9 m ([COSEWIC 2008][cosewicorca]) |
| Dolphin     | 3.1 m                                                                           | adults 1.9 to 3.8 m ([FAO guide][fao])                                                                                                                                                                                                   |
| Narwhal     | 4.6 m without the tusk                                                          | females up to 4.94 m, males up to 5.40 m ([COSEWIC 2024][cosewicnarwhal]), in an older guide 4.2 and 4.7 m ([FAO guide][fao])                                                                                                            |
| Whale shark | 10.5 m                                                                          | up to 18.8 m on record ([Animal Diversity Web][adw])                                                                                                                                                                                     |
| Hammerhead  | 3.2 m                                                                           | up to 3.7 to 4.3 m ([Save Our Seas][saveourseas])                                                                                                                                                                                        |
| Reef manta  | 4 m from wing to wing                                                           | 1.4 to 3.6 m in the Maldives ([Stevens 2016][stevens]). Larger ones elsewhere: only a figure above 5 m without a clear species                                                                                                           |

## Growing up

|             | Length when it is weaned                                                                                                           | What comes then                                                                                                                                                                | In the game: `grown`, `leaves` |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| Humpback    | 71 to 75 percent of full length at about one year ([van Aswegen 2025][vanaswegen]), 8 to 8.8 m in older data ([Huang 2009][huang]) | the pair parts in the first year, seldom in the second ([Tackaberry 2020][tackaberry])                                                                                         | 0.7, all                       |
| Blue whale  | 12.8 to 16 m ([Huang 2009][huang]), 0.52 to 0.65 of a mother of 24.75 m (computed)                                                 | it stops drinking at 6 to 7 months ([Lomac-MacNair and Smultea 2016][blue])                                                                                                    | 0.64, all                      |
| Sperm whale | 6.7 m ([Huang 2009][huang]), 0.61 of a mother of 11 m (computed)                                                                   | daughters stay with the unit, sons leave at 6 to 16 years ([Sperm whale chapter 2023][spermchapter])                                                                           | 0.61, sons                     |
| Orca        | 4.3 m ([Huang 2009][huang]), 0.64 of a mother of 6.7 m (computed)                                                                  | it stays: among the fish eaters nobody has been seen to leave the line of its mother for good ([Washington report][wdfw])                                                      | 0.7, none                      |
| Dolphin     | 1.8 m ([Huang 2009][huang]), but 80 percent of adult length after two years ([Edwards 2002][edwards])                              | it goes after 3 to 6 years ([Edwards 2002][edwards])                                                                                                                           | 0.8, all                       |
| Narwhal     | nobody has measured it. An estimate says 2.48 m for females of 3.8 to 4.2 m ([Huang 2009][huang])                                  | weaned after 1 to 2 years ([COSEWIC 2004][cosewicnarwhalold]), a later report says it drinks for 2 to 6 ([COSEWIC 2024][cosewicnarwhal]). Whether it stays near her: not found | 0.62, all                      |

- **First meals.** Young orcas take solid food after a few weeks, by the eleventh at the latest, and probably stop drinking at one to two years ([Washington report][wdfw]).
- **The next one.** After 5.3 years on average for orcas ([Washington report][wdfw]), after about three for narwhals ([COSEWIC 2004][cosewicnarwhalold]). In the game it takes a few minutes.
- **What changes with age.** Drinking gets rare: a humpback calf goes from a fifth of its time to once in two hours. Trips get longer, and a dolphin calf stops breathing in time with its mother. The numbers stand below at each animal.
- **In the game** a childhood takes 75 minutes of swimming, `CHILDHOOD` in `src/config.js`. How a calf changes on the way stands in `src/life/calf/growing.js`: its shape comes from the facts above, its exact numbers are my choice.

## Humpback whale, `humpback`

- **Group.** Alone or in twos and threes. Where they feed or breed more come together, and groups of 20 and more hunt as a team ([FAO guide][fao]). How long groups last: not found.
- **Closeness.** Space between adults: not found. Mother and calf rub against each other. The tags hear it 1.3 times as often on drinking dives as on swimming dives, probably when the calf pushes its head against her belly ([Videsen 2017][videsen]).
- **Calf, size.** 4.5 to 5 m at birth, adults 11 to 16 m ([FAO guide][fao]). It grows by 0.5 to 1 m a month ([Videsen 2017][videsen]).
- **Calf, place.** To drink it hangs level and almost still below its mother, 1.6 to 1.7 m lower than she is. It is seldom more than a few tens of metres away ([Videsen 2017][videsen]). Which side: one older calf came from the left, another from the right ([Tackaberry 2020][tackaberry]). Swimming at her flank in echelon: not found for humpbacks.
- **Calf, drinking.** Newborns are in drinking position 20.7 percent of the time (12 to 33 percent, eight calves). Such a dive takes 2.1 min on average and reaches 19 m at most ([Videsen 2017][videsen]). After six months it is only 0.52 times an hour for 23 s. The mother then keeps swimming at about 1.4 m/s and beats her tail less, the calf beats more, often within 12 min of her last meal ([Tackaberry 2020][tackaberry]).
- **Calf, goodbye.** Most pairs part in the first year, after the feeding season. A few stay for a second one ([Tackaberry 2020][tackaberry]).
- **Calf, whispering.** Two kinds of sound: grunts around 500 Hz and tonal calls around 910 Hz. They are about 40 dB weaker than a singing male and carry about 30 m, surely less than 100 m. A swimming dive holds four times as many calls as a drinking dive. The likely reason is that neither orcas nor males should hear them ([Videsen 2017][videsen]).
- **Calls.** Wops last 1.1 s and are strongest near 110 Hz. Grunts last 0.27 s, are strongest near 376 Hz and come in rows of about four, 1.8 of them a second ([Stimpert 2011][stimpertcalls]).
- **Escort.** Males sometimes join a mother and calf. Those pairs were more active ([Videsen 2017][videsen]). Care by other females, colour of the calf, how it plays: not found.
- **Orcas.** Humpbacks fight, they do not flee. They started 57 percent of 72 meetings, sometimes from 3 km away. 93 percent of the orcas they swam to were mammal hunters, and at least 87 percent of those were attacking or eating at that moment, often sea lions. Humpbacks slash with the tail (36 percent of meetings), bellow (26), chase (21) and slap with the flippers (14). There are two of them as a rule, at most 16, and it can go on for almost 7 h. Orcas usually leave when adults without a calf come close. When orcas came to humpbacks, they attacked in 85 percent of cases and mostly went for calves. One pair of adults lifted a calf partly out of the water with their flippers ([Pitman et al.][pitman]).
- **Orcas in peace.** In Norway humpbacks lunge into the herring that orcas have herded together ([Syme 2021][syme]).
- **Dolphins.** In 80 percent of positions the dolphins were at the tip of the snout, and in 107 of 199 events less than one dolphin length away. Humpbacks reached a flipper toward them 172 times. A third of all their recorded reactions were rolls, belly up or upside down (computed). Tail slaps or charges against the dolphins came up in about 5 percent of events. Dolphins followed tagged whales down to the sea floor, once to about 50 m, and one stayed beside the eye of the whale. In 21 events a whale calf and a dolphin calf were there together. One dolphin was slowly lifted out of the water ([Discover Animals 2025][dolphinplay]).
- **Feeding.** They lunge at krill and small fish and crowd them together with nets and clouds of bubbles and with flicks of the tail. 14 to 35 folds run from the throat to the navel or beyond, and the baleen has 270 to 400 dark plates ([FAO guide][fao]).
- **Blow.** Low and bushy, about 3 m high, sometimes like a V ([FAO guide][fao]).
- **Speed.** 2.09 m/s with 0.24 tail beats a second on the way, 2.81 m/s with 0.34 in a lunge, up to about 9 m/s on record ([Gough 2021][gough]).
- **Rest and dives.** In calm water they lie at the surface like logs and take few breaths ([Lyamin et al.][lyamin]). Minutes: not found. Mothers with calves rested about 26 percent of the time on the breeding grounds, an older result cited by [Videsen 2017][videsen]. Two tagged whales dived for 2 to 6 min ([Discover Animals 2025][dolphinplay]).
- **Song.** Mainly by males on the breeding grounds. Sounds form phrases, phrases form themes, themes form a song of a few to more than twenty minutes, repeated in sessions of more than 20 h. It changes over time within a population ([Stimpert 2012][stimpert]). An encyclopedia adds that whales of one area sing almost the same song at any time, but names no study for it ([Wikipedia][whalesong]).
- **Skin.** Black or dark grey above, white below with a border that varies, white under the flippers. The underside of the tail goes from all black to all white and serves to tell them apart. Each knob on the head carries a hair. Flippers reach a third of the body length ([FAO guide][fao]). 9 to 11 knobs stand on the front edge of a flipper over the joints of the hand. The first and the fourth are the largest, toward the tip they shrink and move closer together ([Fish et al. 2011][knobs]).
- **Not found.** Eyes, share of the day for travel, feeding and play.

## Blue whale, `bluewhale`

- **Group.** Alone or in twos, loose groups of a dozen or more where they feed ([FAO guide][fao]). From the air off Southern California it was 1.67 animals on average, one to six ([Lomac-MacNair and Smultea 2016][blue]).
- **Closeness.** Two whales keep 1.3 body lengths between them on average, more than nine of ten pairs one to two. In groups of three or more the average is 13.9 lengths, with 2.8 to the nearest and 25 to the farthest. The only possible touch was between mother and calf ([Lomac-MacNair and Smultea 2016][blue]).
- **Calf.** About 7 m at birth, adults mostly 23 to 27 m, the longest over 33 m ([FAO guide][fao]). Three pairs were seen from the air and one was followed for longer. That calf was a little over half as long as its mother, stayed within a quarter of her length on her right side and went under her belly once. Other whales kept 8 to 14 lengths away. Calves stop drinking at 6 to 7 months ([Lomac-MacNair and Smultea 2016][blue]). Rhythm of drinking, colour, play, help by other females: not found.
- **The day.** 51 percent travelling, 25 milling about, 21 swimming slowly or resting. Feeding was seen only five times ([Lomac-MacNair and Smultea 2016][blue]).
- **Feeding.** Mainly krill, taken in lunges, often on the side or upside down, with 55 to 88 folds in the throat ([FAO guide][fao]).
- **Blow and breath.** Tall and slender, 9 m or more. In a series it breathes every 15 to 20 s. Most dives are short, the longest about 30 min ([FAO guide][fao]).
- **Speed.** 2.20 m/s with 0.18 tail beats a second on the way, 3.06 m/s with 0.24 in a lunge. Lunges of its family start at 3.5 to 5 m/s ([Gough 2021][gough]). Top speed in flight: not found.
- **Orcas.** Blue and fin whales flee and outswim them instead of fighting ([Pitman et al.][pitman]).
- **Dolphins.** They come close, but blue, fin and right whales mostly rested or swam on without a clear answer ([Discover Animals 2025][dolphinplay]).
- **Voice.** 155 to 188 dB, at 25 to 100 Hz, with one kind of call used while feeding ([Wikipedia][whalesong], which cites Richardson 1995 and Melcón 2012). An A call is a row of 19 to 23 pulses near 90 Hz, a B call a long tone at 16 Hz with harmonics, the third of them near 50 Hz. Each of them takes 15 to 20 s ([McDonald 2001][mcdonald], [Oleson 2007][oleson]). D calls sweep from 90 down to 25 Hz in 1 to 4 s and come from animals that feed ([Oleson 2007][oleson]).
- **Skin.** Bluish grey and lighter below. The head is evenly blue, back and sides are mottled. A film of algae can give it a yellow tint ([FAO guide][fao]).
- **Not found.** Sleep, eyes, company of fin whales.

## Sperm whale, `spermwhale`

- **Group.** Females live in lasting units, often relatives through the mother. Units join into groups for a few hours to a few days. All who share the same codas form a clan of hundreds to thousands ([Sperm whale chapter 2023][spermchapter]). Groups reach about 50 ([FAO guide][fao]). Off Mauritius two units had 30 whales, 18 of them adult females in the main unit ([Nursing study 2023][nursing]).
- **Males.** Sons leave at 6 to 16 years and then live mostly alone. On the breeding grounds off the Galápagos they are rarely within 100 m of each other ([Sperm whale chapter 2023][spermchapter]).
- **Closeness.** Distance in body lengths and share of the day for touching: not found. What was seen: a calf bumps her belly with its head and sometimes lies on a female that floats belly up ([Nursing study 2023][nursing]). Members of a group crowded around a visiting male and rolled along his body ([Sperm whale chapter 2023][spermchapter]).
- **Calf, size.** 3.5 to 4.5 m at birth, mothers up to 12 m ([FAO guide][fao]).
- **Calf, drinking.** It comes from below and takes its place under her belly. She holds still in 46 percent of cases, and in two thirds of these she hangs upright (computed), head up or head down. In 31 percent she swims, mostly slowly. A quarter of it happens at the surface, 41 percent at 5 to 10 m, the rest deeper. Her own calf stays 94 s on average, 7 min at most, and drinks with the mouth ([Nursing study 2023][nursing]).
- **Calf, swimming.** Short dives at her tail stalk without drinking count as its swimming place, the infant position ([Nursing study 2023][nursing]).
- **Calf, helpers.** 49 of 127 drinking events were with a female that was not the mother. One female, Germine, gave more than half of these and also minded the calves ([Nursing study 2023][nursing]). Calves stay with other females while the mother hunts ([Sperm whale chapter 2023][spermchapter]).
- **Calf, years.** In the first year it is busy drinking 20 to 47 percent of the time, and it goes on for at least 3 and up to 8 years. A 13 year old still had milk in its stomach. In the first year it already dives down to 662 m and for up to 44 min ([Sperm whale chapter 2023][spermchapter]). Colour and folds of newborns: not found.
- **Sleep.** They hang upright and motionless with the head at or just below the surface, in short naps. This takes 7.1 percent of the time, mostly between 6 pm and midnight, measured on 59 whales over 562 h. In one film about six napped together. Three of them did not notice a boat until it touched one, so perhaps both halves of the brain sleep at once ([St Andrews on Miller 2008][miller]). Minutes per nap: not found.
- **Dives.** 3,200 m and deeper, some bulls for at least two hours. The tail comes up before a long dive ([FAO guide][fao]).
- **Blow.** Bushy, up to 5 m high, leaning forward and to the left, because the blowhole sits at the front of the head and off centre ([FAO guide][fao]). So it is higher than the blow of a humpback.
- **Orcas.** The group forms a wheel, heads in and tails out ([Jefferson 1991][jefferson]), with the calves in the middle ([Sperm whale chapter 2023][spermchapter]). Off California up to 35 orcas attacked nine sperm whales and killed at least one ([Washington report][wdfw]).
- **Dolphins.** Bottlenose dolphins keep them company, and the review files this under social reasons ([Syme 2021][syme]).
- **Codas.** Three to twelve clicks in a rhythm ([Wikipedia][whalesong]). A coda follows another one within 2 s more often than chance would have it, codas overlap, and whales repeat the pattern of the other, mostly one favourite per unit. Such exchanges between two whales run on like a duet. They do not seem to depend on kinship, work near and far, and probably strengthen bonds ([Schulz 2008][schulz]). In the eastern Caribbean 33 percent of all codas have the rhythm 1+1+3 and 22 percent are five regular clicks, and the units of a clan share what they use ([Gero 2016][gero]).
- **Clicks.** They have several pulses. The slow clicks of males carry about 60 km, the usual ones that search for prey about 16 km, creaks 6 and codas 2 ([Wikipedia][spermwiki]). Males on the breeding grounds give a slow click every 6 to 8 s for about 75 percent of the time ([Sperm whale chapter 2023][spermchapter]). Four kinds: searching clicks, creaks, codas and slow clicks ([Wikipedia][whalesong], which cites Whitehead 2003).
- **Skin.** Black to brownish grey, white around the mouth and often on the belly, wrinkled behind the head, with ridges on the tail stalk ([FAO guide][fao]). Males carry parallel tooth scars, more of them the larger they are, and grow up to 40 percent longer than females ([Sperm whale chapter 2023][spermchapter]).
- **Not found.** Speed, tail beat, eyes, share of the day for hunting and company.

## Orca, `orca`

- **Group.** A mother line (matriline) has 1 to 17 members, 5.5 on average, and they seldom part for more than a few hours. Pods have 2 to 50, 18 on average. Orcas that hunt mammals travel in smaller groups, 2 to 6 in 70 percent of cases. Several hundred meet now and then, but not for long ([Washington report][wdfw]). Among fish eaters hardly anyone ever leaves the mother's group, and orphans join relatives ([COSEWIC 2008][cosewicorca]).
- **Touch.** A drone filmed the 22 whales of J pod for 651 min and caught 831 touches between two whales. That is one touch per whale every 1.7 min (computed). They touch relatives through the mother, animals of their own age and animals of their own sex more often than others. The young are at the centre of this network, males less than females. Drinking, bites and tail blows were not counted, and which body parts touch is not reported ([Weiss 2021][weiss]).
- **Breathing together.** Two whales came up at the same moment within one body length, about 6 m, 1,617 times in the same film ([Weiss 2021][weiss]).
- **Calf.** 2.2 to 2.5 m at birth ([COSEWIC 2008][cosewicorca]). The young have yellowish instead of white marks, drink for about 5 s at a time below or at the surface, and at rest swim near the mother or against her. Females without young and even grown males babysit, often for the older child after a new calf is born ([Washington report][wdfw]). One calf in the drone film, J56, had 141 touches in 203 min, one every 1.4 min (computed, [Weiss 2021][weiss]). Side, exact place while swimming, rhythm of drinking and breathing: not found.
- **The day of fish eaters.** Hunting 50 to 67 percent, resting 10 to 21, socialising 12 to 15 in summer, travelling 4 to 8 in the north. Mammal hunters search 60 to 90 percent of the daylight, travel 15 to 30 and rest 2 to 7 ([Washington report][wdfw]).
- **Rest.** Side by side in a tight line, diving and rising as one, at about 3 km/h or not at all. It takes two hours on average, half an hour to seven hours ([Washington report][wdfw]). In captivity adults lay on the bottom for 3 to 7 min at a time or floated without a move for an hour and more ([Lyamin et al.][lyamin]).
- **Hunt.** Fish eaters spread over several square kilometres and still keep the same heading. In Norway they slap their tails to herd herring, in New Zealand they blow bubbles to get rays off the sea floor ([Washington report][wdfw]).
- **Dives and blow.** Fish eaters: two or three short dives, then one of 1 to 3 min. Mammal hunters: three to five dives of 10 to 35 s, then one of 4 to 7 min. The blow is low and bushy, 1.5 to 2 m high ([Washington report][wdfw]).
- **Speed.** 5 to 10 km/h, at most 40 km/h ([Washington report][wdfw]). Tail beats: not found.
- **Play.** Breaching, spyhopping, tail and fin slaps belong to socialising, mostly by the young ([Washington report][wdfw]). Northern fish eaters rub their bodies on smooth pebble beaches ([COSEWIC 2008][cosewicorca]).
- **Voice.** Clicks mostly at 4 to 18 kHz, 2 to 50 a second and up to 300, in trains of 2 to 8 s. Whistles around 8.3 kHz for 1.8 s. Pulsed calls at 1 to 6 kHz, usually under 2 s. A pod of fish eaters has 7 to 17 kinds of call ([Washington report][wdfw]). They learn them from the mother and close relatives. Mammal hunters keep quiet until after the kill ([COSEWIC 2008][cosewicorca]). Within a mother line one call follows that of another whale within 5 s about four times as often as chance would have it, and more often than by chance both are of the same kind ([Miller 2004][millercalls]). Calls for long range carry 10 to 16 km, those for short range 5 to 9 km ([Wikipedia][whalesong], which cites Miller 2006).
- **Marks.** Every eye patch has its own shape. The grey saddle often differs between left and right ([Washington report][wdfw]). People tell orcas apart by fin, saddle and scars ([COSEWIC 2008][cosewicorca]).
- **Not found.** Where they look, which side a calf prefers, who leads the family.

## Bottlenose dolphin, `dolphin`

- **Group.** Usually fewer than 20, herds of several hundred far from the coast. Partners change from day to day, mother and calf stay close ([FAO guide][fao]). Off Scotland groups had 12 to 13 on average and 2 to 25 at the extremes ([King and Janik 2013][king]). How many minutes a group lasts: not found.
- **Touch and synchrony among adults.** Not found, including flipper rubbing.
- **Whistle as a name.** Each dolphin forms its own whistle early in life, partly from sounds it hears. In wild groups 38 to 70 percent of all whistles are such names. When a copy of its own whistle came from a loudspeaker, a dolphin answered with that whistle in 8 of 12 trials, probably the owner, 3.8 s later on average. The whistle of a dolphin it knew drew a matching answer in 2 of 12 trials, that of a stranger in none of 10 ([King and Janik 2013][king]).
- **Clicks.** Strongest at 110 to 130 kHz in open water, far above what we can hear. The whistles of dolphins in general lie between 5 and 25 kHz ([Au and Lammers][aulammers]).
- **Sleep.** One half of the brain at a time, for 42 min on average (3.5 to 131), two to twelve times a day. Six captive adults slept 34 percent of the day, mostly at night and in the afternoon, swimming slowly or floating at the surface, rarely on the bottom and never longer than 4 min there. The eye opposite to the sleeping half is shut, the other one stays open. Breathing needs one half awake. Mothers and newborns swim on for months without floating or lying down ([Lyamin et al.][lyamin]).
- **Calf, size.** 1 to 1.3 m at birth, adults 1.9 to 3.8 m ([FAO guide][fao]), 80 percent of adult length after two years ([Edwards 2002][edwards]).
- **Skin.** Light grey to almost black, a white or pinkish belly, sometimes with spots, and a dark stripe from the eye to the flipper ([FAO guide][fao]). Pale birth folds of calves and rake marks: not found.
- **Food.** They herd fish together as a team, chase them onto mudbanks and follow trawlers. Tail slaps and leaps are common while feeding and socialising ([FAO guide][fao]).
- **Company.** Often seen with other whales and dolphins ([FAO guide][fao]). About eight dolphins per meeting with a whale, all species together (computed, [Discover Animals 2025][dolphinplay]).

More on calves, all from [Edwards 2002][edwards], a NOAA report that collects studies of wild and captive dolphins, most of them bottlenose:

- **Echelon.** The calf swims at her flank about 10 cm away, with its back fin level with hers or a little ahead or behind.
- **Infant position.** Below her tail part, its forehead lightly on her belly, mostly to drink.
- **How much of each.** Week one: 70 percent echelon, 30 infant. Months two and three: about half echelon, 20 to 50 infant. One year: 30 and 35 percent.
- **Side.** Both. The mother can move the calf to the side away from an adult she does not like.
- **Trips.** In week one no farther than 1 to 2 m. In month one twice an hour for about 40 s. In month two eight times an hour for about 2 min. By three months up to about 100 m.
- **Fright.** The calf rushes back to her side and she speeds up with it pressed against her flank. This lasts beyond the first year. A calf that has lost her whistles without pause and circles where it was left.
- **Drinking.** The first time 3 to 4 h after birth, in bouts of seconds. At five months about five bouts in 2 min, then a breath. Some still drink now and then at 3 to 6 years. The report also seems to give about 30 min of drinking an hour for weeks 2 to 12. That does not fit the short bouts, so check it before use.
- **Breathing.** About twice a minute. In the first weeks nearly always at the same moment as the mother, at the end of month two hardly ever.
- **Tail beats.** Only from about three weeks on does a calf beat its tail all the time.
- **Babysitters.** Related, experienced females. Inexperienced ones sometimes make off with a newborn. In one study 38 percent of the chases by mothers in week one followed such a theft.
- **Speed.** 1.5 to 3 m/s, mothers with a new calf 2.4 m/s.
- **Not found.** Blow, share of the day apart from sleep, top speed, tail beats a second, sharks.

## Narwhal, `narwhal`

- **Group.** Pods of 2 to 10, often as part of herds of hundreds or thousands. Groups of males only are common ([FAO guide][fao]). In summer groups stay below 25 ([COSEWIC 2024][cosewicnarwhal]). Groups with newborns had 2 to 17 animals, 4.0 on average. All 130 had females, only 10 had an adult male. Whales counted as one group up to three body lengths apart ([Charry 2017][charry]).
- **Calf, place.** Of 142 newborns in aerial photos 79 were at the tail of a female, 39 beside her, 14 above, 9 behind and 1 on top of her. 70 were on the left, 58 on the right. 86.5 percent were within a quarter of her length, 94 percent within one length ([Charry 2017][charry]).
- **Calf, size and colour.** Mostly 40 to 45 percent of her length in the photos ([Charry 2017][charry]), about 1.6 m and 80 kg at birth, uneven grey or bluish grey ([COSEWIC 2024][cosewicnarwhal]). The FAO guide calls the young evenly grey to brownish grey ([FAO guide][fao]).
- **Calf, time.** Most are born from mid July to mid August ([Charry 2017][charry]). They drink for 2 to 6 years. Calls of their own may hold mother and calf together ([COSEWIC 2024][cosewicnarwhal]). Rhythm of drinking, helpers, play: not found.
- **Skin and age.** Grey as a calf, evenly black or bluish black after weaning, then white streaks and patches that spread, and almost white in old age, above all in males. Males reach 5.40 m, females 4.94 m ([COSEWIC 2024][cosewicnarwhal]). An older guide gives 4.7 and 4.2 m ([FAO guide][fao]).
- **Tusk.** The left upper tooth of the male, up to 3 m long. A few females have one as well, and one of them had scars of 18 ovulations or pregnancies on her ovaries, so she may well have been a mother. Hers is estimated at 1.5 m ([Garde and Heide-Jorgensen 2022][tusks]). The narwhal that you are in the game is such a female. Males have been seen sparring with their tusks above the water ([FAO guide][fao]).
- **Belly up.** With the sea floor in view they swam upside down 80 percent of the time. Over whole records it was 13 percent of the time under water, most of it on the way down, never in the top 3 m. They roll left and right equally often. Possible reasons are aiming the sonar down and sparing tusk and jaw ([Dietz 2007][dietz]).
- **Depths.** 30 percent of the time at the surface, 58 in mid water, 12 at the bottom, in four animals with cameras ([Dietz 2007][dietz]).
- **Speed.** 5.0 km/h on migration ([COSEWIC 2024][cosewicnarwhal]).
- **Food.** Halibut, Arctic cod, squid and shrimp. They may suck in squid, and sometimes drive cod into shallow water ([COSEWIC 2024][cosewicnarwhal]).
- **Voice.** Whistles, pulsed calls and clicks. The click is a narrow beam of up to 222 dB, and a buzz marks the last moment of a catch ([COSEWIC 2024][cosewicnarwhal]). On the way there are 80 to 250 ms between two clicks, in a buzz 2 to 8 ms ([Blackwell 2018][blackwell]). Knocks and frequencies: not found.
- **Orcas.** Narwhals flee into pack ice or shallow water, breathe softly and fall silent almost at once. In Admiralty Inlet they moved toward the shore while orcas were up to about 100 km away, for all ten days of the visit ([COSEWIC 2024][cosewicnarwhal]).
- **Company.** Belugas, harp seals and sea birds feed on the same shoals of Arctic cod ([COSEWIC 2024][cosewicnarwhal]).
- **Not found.** Touch, sleep, breathing, blow, tail beats, eyes.

## Whale shark, `whaleshark`

- **Group.** Alone as a rule. The largest gathering known to the page had 420 sharks in 18 square kilometres off Isla Contoy, and photos from the air showed 68 in a single one ([Animal Diversity Web][adw]). Even there the nearest neighbour is about 60 m or nine body lengths away (computed for sharks scattered at random). Touch: not found.
- **Young.** One mother of 10.6 m carried about 304 pups of 42 to 63 cm. Newborns measure 55 cm on average, 5 percent of her length (computed). No care after birth. Blue marlins and blue sharks eat them. Where they grow up is not said. Young sharks along the coasts of Taiwan, the Philippines and India may point to places of birth ([Animal Diversity Web][adw]).
- **Company.** Most carry sharksuckers and common remoras. Small white suckerfish live inside the mouth, the gill chamber and the spiracle ([Animal Diversity Web][adw]). Place of the large remoras, pilot fish, golden trevallies, cobia: not found.
- **Feeding.** In thin plankton it swims with the mouth open. In denser food it stops and gulps, level or upright. In the densest it swims hard in circles with the upper jaw out of the water. It clears its filter by flushing water backward ([Animal Diversity Web][adw]).
- **Speed and depth.** 0.05 to 1 m/s for hours, up to 3.9 km/h by satellite. Mostly near the surface by day, diving in the dark, deeper than 1,700 m ([Animal Diversity Web][adw]).
- **Senses.** Small eyes at the sides with a wide view. They follow a swimmer at 3 to 5 m. Its inner ear is the largest known of any animal and probably best for low sounds ([Animal Diversity Web][adw]).
- **Skin.** Light spots and stripes like a checkerboard on grey, blue or brown. The pattern stays for life and serves to tell sharks apart ([Animal Diversity Web][adw]).
- **Not found.** Resting, top speed, tail beats, mantas as neighbours.

## Scalloped hammerhead, `hammerhead`

- **Group.** By day up to 700 around seamounts and islands. At night they split into smaller groups or hunt alone ([Save Our Seas][saveourseas]). In the Gulf of California all head the same way, scatter at dusk, and the same sharks came back for up to seven weeks. There are 1.6 to 34 females for each male. In some schools the large sharks keep to one part, probably because females fight over places ([Klimley 1983][klimley]).
- **Closeness.** 2.32 m to the nearest neighbour at one seamount, the same at the edge and in the middle. At another site the gaps grew toward the bottom of the school. The sharks measured 0.88 to 3.71 m ([Klimley 1983][klimley]), so this is about 1.2 body lengths (computed with 1.9 m).
- **Young.** 12 to 41 pups after 8 to 12 months, born alive in shallow water near the coast. They stay in the region of their birth for the first few years ([Save Our Seas][saveourseas]). Length at birth: not found.
- **Eyes.** Each eye sees 182 degrees to its side. Ahead both overlap by 32 degrees, three times as much as in a lemon shark or a blacknose shark (computed), which should make them good at judging distance. It is blind close before the snout and for 28 degrees behind the head. Swinging the head by 17 degrees while swimming makes up for a part of the blind spot in front. From top to bottom the two eyes together cover the full circle, but close above the head lies a large blind spot, and small fish have been seen swimming there ([McComb 2009][mccomb]). Measured on young sharks of 56 cm. The pupil is nearly round, only a little wider than high ([McComb 2010][mccombpupil]).
- **On its side.** At night they tilt about 60 degrees and spend 82 percent of the time more than 30 degrees over. By day it is 48 percent. One round from left to right and back takes about 12 min at night. The likely gain is saved strength. By day the tilting may help the school to stay together ([Animal Biotelemetry 2020][royer]).
- **The night.** Up to seven steep dives to 600 to 900 m with hard strokes. The tail beats faster and more evenly at night than by day ([Animal Biotelemetry 2020][royer]).
- **Food.** Sardines, herring, mackerel, rays, other sharks, squid, crabs and their kin. The wide head has room for more sensors that feel electric fields ([Save Our Seas][saveourseas]).
- **Sound.** They kept away from scuba divers, whose bubbles can be heard and seen, so the researcher dived without a tank. Toward him they were neither afraid nor aggressive ([Klimley 1983][klimley]).
- **Skin.** Greyish brown to bronze above, white below, black tips on the side fins, up to 3.7 to 4.3 m long ([Save Our Seas][saveourseas]).
- **Not found.** Parental care, remoras, touch, speed, tail beats a second, hearing, mantas and whale sharks as neighbours.

## Reef manta, `manta`

The game shows the reef manta. What only the giant manta does is marked.

- **Size.** In the Maldives 1.4 to 3.6 m from tip to tip, females larger than males. Newborns measure 1.3 to 1.5 m, 0.43 of a grown female (computed) ([Stevens 2016][stevens]).
- **Group.** 15 mantas on average per visit at the richest feeding place, 3 to 5 at others. Feeding groups there had 21 on average in thin plankton, 42 in medium and 32 in dense ([Stevens 2016][stevens]).
- **Feeding, eight ways** ([Manta Trust][mantatrust]).
  - Straight: alone, mouth open, with a U turn at the end of each run.
  - Surface: just below the surface with the head tilted back.
  - Chain: up to several dozen in a line, head to tail. The Maldives had more than 40 in one ([Stevens 2016][stevens]).
  - Piggyback: a small male rides on a larger female and beats his wings in time with hers. Stacks of three or four are known only from reef mantas.
  - Somersault: backward loops, narrower than the ray is wide, several dozen in a row.
  - Cyclone: only reef mantas. A chain closes into a ring about 15 m across, up to 150 mantas, always anticlockwise seen from above, for up to an hour.
  - Sideways: rolled by 90 degrees.
  - Bottom: mouth within about 1 cm of the sea floor.
- **Courtship.** Up to thirty males follow one female. She leads, leaps and twists to test them. The winner bites her wing tip, holds up to a metre of it in his mouth, and mating takes about 30 s. More than 95 percent of the scars are on her left wing ([Manta Trust][mantatrust]).
- **Cleaning.** Every day at fixed spots on the reef, mostly by small wrasses and angelfish ([Manta Trust][mantatrust]).
- **Young.** One pup, rarely two, after a good year in the womb. It is on its own from birth ([Manta Trust][mantatrust]). In the Maldives a female has one only every seven years, and shallow lagoons may be the nurseries ([Stevens 2016][stevens]). Elsewhere it is every two to three years ([Manta Trust][mantatrust]).
- **Company.** Sharksuckers in 11 percent of sightings, two on average, at most 24, most often on females late in pregnancy. Golden trevallies in 0.7 percent, two on average, at most 29, hovering around the head. Young ones prefer young mantas. Rarer guests are red snapper, bluefin trevally, rainbow runner, cobia and pilot fish. Fish without a sucker stay within about 1 m. Little remoras sit inside the mouth of a feeding manta ([Hitchhiker guide 2021][hitchhiker]).
- **Giant manta only.** A large remora on the back in 55 percent of sightings, one or two, at most three. Black trevallies in 3 percent ([Hitchhiker guide 2021][hitchhiker]).
- **Depth.** Below 200 m, at most 672 m on record, perhaps followed by warming up at the cleaning stations ([Hitchhiker guide 2021][hitchhiker]).
- **Marks.** The spots on the belly are different on every manta and stay for life. Reef mantas have them also between the gill slits and along the hind edge of the wings, giant mantas few or none there ([Stevens 2016][stevens]). The white patches on the back of a reef manta begin behind the eyes, run backward and inward and fade out, so the black between them looks like a Y. Its mouth is white to light grey, and the dark mark beside the last gill slit is small. On a giant manta the front edge of the patches runs straight inward, which makes a T, the mouth is black, the mark is large and the wings have a dark hind edge ([key to the two species][mantakey], the letters after [Wikipedia][reefmanta]).
- **Divers.** At the feeding and cleaning places they let divers come close without a sign of alarm ([Stevens 2016][stevens]).
- **Not found.** Distance between neighbours, speed, wing beats, rest, eyes, sound, brain size, enemies.

## Singing, clicking and feeding at the same time

- **May a humpback in the game sing and gulp in turns?** Yes. Ten whales were tagged in the Antarctic in autumn and two records held strong song, in bouts of up to an hour, some below 100 m. In one of them singing and feeding lay in separate periods. The authors describe whales that switch between feeding and courtship within a day ([Stimpert 2012][stimpert]).
- **May the game say that both at once is impossible?** No. In the second record two bouts of song lay in dives with feeding lunges. It is open whether the tagged whale or a companion sang, and the paper does not say what happens during the lunge itself ([Stimpert 2012][stimpert]).
- **Closed mouth and blowholes.** Not found on any of the four pages opened for it. What they do say: the sound comes from the larynx ([Nature 2024][nature]), the whales hold their breath and use the air again ([Smithsonian Magazine][smithsonianmag]), and they need not breathe out to make sound but trap the air in a sac at the larynx ([Wikipedia][whalesong], which cites Reidenberg and Laitman 2007).
- **Toothed whales.** Their sound organ sits in the nose ([Nature 2024][nature]). Narwhals buzz in the last phase of a catch ([COSEWIC 2024][cosewicnarwhal]), so clicking goes on right up to the bite. For sperm whales, orcas and dolphins: not found.

## What each of them eats in the game

`eats` in `src/data/species.js` holds the food of each species and how often it meets it. The kinds stand in `src/world/swarms/habits.js`.

| Animal      | In the game                | From                                                                                                                                                                                                 |
| ----------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Humpback    | krill, herring             | Krill and small fish in schools ([FAO guide][fao], [Natural History Museum][nhm])                                                                                                                    |
| Blue whale  | krill, nothing else        | Mainly krill ([FAO guide][fao], [Natural History Museum][nhm])                                                                                                                                       |
| Sperm whale | squid                      | Squid, and deep-sea fish besides ([NOAA Fisheries][noaasperm])                                                                                                                                       |
| Orca        | salmon, herring            | Fish eaters of the northern Pacific and of Norway ([SeaWorld][seaworld], [Washington report][wdfw]). Orcas that hunt mammals and sharks are left out: here nobody eats anybody who could be a friend |
| Dolphin     | sardines, squid            | Fish, squid and crustaceans ([NOAA Fisheries][noaadolphin])                                                                                                                                          |
| Narwhal     | Arctic cod, halibut, squid | Arctic cod made up half of the food by weight and halibut more than a third ([Finley and Gibb 1982][finley]). In winter halibut and squid ([Laidre and Heide-Jorgensen 2005][laidre])                |
| Whale shark | plankton, krill            | It filters small crustaceans, fish eggs and small fish ([review][whalesharkfood], [Animal Diversity Web][adw])                                                                                       |
| Hammerhead  | sardines, squid            | Fish and squid ([Save Our Seas][saveourseas], stomachs of 232 young ones: [Torres-Rojas 2010][torres])                                                                                               |
| Reef manta  | plankton                   | Copepods and other small animals of the plankton ([study of 2021][mantafood])                                                                                                                        |

### What they eat beside you

Whoever swims with you eats along when you have found something that it takes in the sea as well, although it does not look for it in the game itself (`also` in `src/data/species.js`). Looked up on 26 December 2026.

- **Humpback, sardines.** Off California skin samples from 1993 to 2012 show years with mostly krill and years with mostly sardines and anchovies ([Fleming and others 2016](https://repository.library.noaa.gov/view/noaa/53139/noaa_53139_DS1.pdf)).
- **Dolphin, herring.** On the list of the [Scottish Wildlife Trust](https://snorkel.scottishwildlifetrust.org.uk/species/bottle-nosed-dolphin), beside salmon, mackerel and cod.
- **Whale shark, sardines and squid.** Both are named by the [Animal Diversity Web][adw].
- **Hammerhead, herring.** Named beside sardines and mackerel on [Wikipedia](https://en.wikipedia.org/wiki/Sphyrna_lewini). The page that it cites does not name single fish, so this is the weakest of them.
- **Manta, krill.** In the Bohol Sea 14 of 19 stomachs of giant mantas held krill ([Rohner and others 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5451799)). Reef mantas, as the one in the game, were not among them.

### How the food looks and swims

The bodies stand in `src/world/prey.js`, their skins in `src/world/swarms/singles/picture.js`. Looked up in December 2026, all pages opened.

- **Arctic cod.** Brown back with black spots, silvery sides and belly, a pale line from head to tail and a tail like a V ([Fisheries and Oceans Canada](https://www.dfo-mpo.gc.ca/species-especes/profiles-profils/arctic-cod-morue-polaire-eng.html)). Usually 25 cm long, at most 40 cm ([FishBase](https://www.fishbase.se/summary/Boreogadus-saida)).
- **Salmon.** In the sea a Chinook salmon is blue-green on its back and silvery on its sides, with black spots on the upper half and on the tail. It turns red, brown or purplish only in fresh water ([NOAA Fisheries](https://www.fisheries.noaa.gov/species/chinook-salmon)).
- **Greenland halibut.** Brown on both sides, a little paler on the left one. The left eye sits on the edge of the head and has not come all the way round. Whether it swims upright in open water is disputed ([Wikipedia](https://en.wikipedia.org/wiki/Greenland_halibut)), in the game it lies flat.
- **Copepods.** One eye in the middle of the head, usually bright red, and a body of 1 to 2 mm ([Wikipedia](https://en.wikipedia.org/wiki/Copepod)). In the game they are about a hundred times as large, or nobody would see them.
- **Krill.** Heavier than water: they have to beat their swimming legs to stay up, and pause at times when they are full ([Tarling and Thorpe](https://nora.nerc.ac.uk/518977/1/TarlingThorpe_Main%20text_final_response_resubmission.pdf)). A school in a laboratory made about 2 body lengths a second ([study of its structure](https://pmc.ncbi.nlm.nih.gov/articles/PMC6344640)). In the game it is 1.7 on average (measured).

## What is in their mouths

Looked up on 26 December 2026. `mouth` in the drawings in `src/life/species/` holds the numbers, `src/life/anatomy/mouth.js` builds what grows there, and the sieves of whale shark and manta are painted in `src/life/animal/look.js`. `node test/lab.mjs lab/food-mouths.js` shows all nine.

| Species     | In the sea                                                                                                                                                                                                                                                                                                     | In the game                                                                                                             |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Humpback    | A flaccid tongue whose tip can hardly be seen. In a lunge it turns inside out into the throat ([Werth and Crompton 2023][tongues]), which fills in 2.07 s on average ([study of 2020][engulfment]). 270 to 400 plates of baleen on each side ([FAO guide][fao])                                                | A soft flat tongue that sinks away while the throat fills. 118 plates on each side, each of them stands for about three |
| Blue whale  | The same kind of tongue ([Werth and Crompton 2023][tongues])                                                                                                                                                                                                                                                   | The same, with 130 plates                                                                                               |
| Sperm whale | 18 to 25 pairs of teeth in the lower jaw, which fit into sockets above ([FAO guide][faosperm]), 7.6 to 20 cm long ([Aquarium of the Pacific][aquarium]). The smallest tongue of all large whales, about 1 m long, wholly behind the teeth, which draws back like a piston ([Werth and Crompton 2023][tongues]) | 21 teeth on each side, sockets above, and a small tongue behind the last teeth that draws back as the mouth opens       |
| Orca        | 10 to 14 teeth on each side of each jaw, which lock into each other ([SeaWorld][orcateeth])                                                                                                                                                                                                                    | 12, those above stand between those below                                                                               |
| Dolphin     | 18 to 26 teeth on each side of each jaw ([SeaWorld][dolphinteeth]). Tongues of its family are large and flat, some with a shallow furrow ([Werth and Crompton 2023][tongues])                                                                                                                                  | 21, and such a tongue. That of the orca is made the same way                                                            |
| Narwhal     | No teeth in the mouth, it swallows large fish whole ([Smithsonian][narwhalmouth]). A thicker tongue that works like a piston ([Werth and Crompton 2023][tongues])                                                                                                                                              | The same                                                                                                                |
| Whale shark | 20 filter pads with a fine mesh close the way to the gills ([Motta 2010][pads]). Up to 300 rows of tiny teeth ([Marine Megafauna Foundation][sharkmouth])                                                                                                                                                      | 20 dark pads, five on each side above and below, and a band of tiny teeth behind the lips                               |
| Hammerhead  | 30 to 32 teeth in the front row above and 28 to 30 below ([shark guide][lewini])                                                                                                                                                                                                                               | 30 above and 28 below, and a second row behind them                                                                     |
| Reef manta  | Tiny teeth only in the lower jaw, in a band of 6 to 8 rows over 54 to 77 percent of its width ([description of the species][mantateeth])                                                                                                                                                                       | Such a band, and five gill arches on each side with their plates                                                        |

How large the teeth are drawn is my choice, except for the sperm whale: a little larger than life, or nobody would see them from where the camera is. How far each tongue moves is my choice as well. Whale shark and hammerhead have no tongue, because nobody would see that of a shark.

## What they do with the ground, the ice and the surface

As of 25 December 2026. Pages and summaries were read with a tool that answers questions about them, not line by line. The last column is what the autopilot plays at a world that has the right ground, `games` in `src/play/autopilot/temper.js`.

| Species     | In the sea                                                                                                                                                                                                                                                        | In the game                        |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Humpback    | Slides head first into fine sand or rubble in up to 49 m of water and rolls onto its side or right over, to get rid of old skin and barnacles, while fish pick at the skin ([Meynecke 2023][sandrolling], [EurekAlert][sandnews]). Breaches take off some as well | rolls on the ground, leaps         |
| Blue whale  | not found                                                                                                                                                                                                                                                         | long dives, hardly ever a leap     |
| Sperm whale | not found                                                                                                                                                                                                                                                         | the longest dives                  |
| Orca        | Northern fish eaters rub their bodies on smooth pebble beaches ([COSEWIC 2008][cosewicorca])                                                                                                                                                                      | rolls on the ground, leaps, rams   |
| Dolphin     | Indo-Pacific bottlenose dolphins in the Red Sea line up to rub themselves on certain corals and sponges, which give off substances against microbes ([EurekAlert on Morlock 2022][coralrubbing])                                                                  | leaps three times, dives, rubs     |
| Narwhal     | Winters under ice with only a few cracks to breathe in. Where the ice is thin it pushes it up from below, which leaves small mounds ([NOAA, picture by Kristin Laidre][hummocks]). Swims on its back when the sea floor is in view ([Dietz 2007][dietz])          | breaks through ice, long dives     |
| Whale shark | not found                                                                                                                                                                                                                                                         | calm dives                         |
| Hammerhead  | Scalloped hammerheads swim close over a patch of sand at the Galápagos, and one brushed over it ([Charles Darwin Foundation][chafing])                                                                                                                            | long dives low over the sand, rubs |
| Reef manta  | Visits fixed cleaning places on the reef every day ([Manta Trust][mantatrust])                                                                                                                                                                                    | dives to the reef, leaps           |

How often each of them does it in the game is my choice.

## The 36 pairs

Twelve pairs have a source. For the other 24 the opened pages say nothing. They hold a placeholder in `social.json`: "never" with the Arctic narwhal, "together" for whale shark and manta, where I rely on general knowledge alone, "ignores" for the rest.

| Pair                                                                       | Mood             | What is known                                                                                                                                                           |
| -------------------------------------------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Humpback, orca                                                             | humpback attacks | Humpbacks start most meetings and mob orcas on the hunt, orcas go for the calves ([Pitman et al.][pitman]). In Norway both feed on the same herring ([Syme 2021][syme]) |
| Humpback, dolphin                                                          | together         | Play and riding, see above ([Discover Animals 2025][dolphinplay])                                                                                                       |
| Blue whale, orca                                                           | blue whale flees | It outswims them ([Pitman et al.][pitman]). About four attacks in an older review ([Jefferson 1991][jefferson])                                                         |
| Blue whale, dolphin                                                        | ignores          | The whale gives no clear answer ([Discover Animals 2025][dolphinplay])                                                                                                  |
| Sperm whale, orca                                                          | orca attacks     | Wheel around the calves, see above ([Jefferson 1991][jefferson])                                                                                                        |
| Sperm whale, dolphin                                                       | together         | Company for social reasons ([Syme 2021][syme])                                                                                                                          |
| Orca, dolphin                                                              | dolphin flees    | Mammal hunters take white-sided dolphins ([Washington report][wdfw]). No attack on a bottlenose dolphin is listed ([Jefferson 1991][jefferson])                         |
| Orca, narwhal                                                              | narwhal flees    | Into ice or shallow water, silent ([COSEWIC 2024][cosewicnarwhal])                                                                                                      |
| Orca, whale shark                                                          | orca attacks     | Whale sharks of up to 8 m eaten ([Animal Diversity Web][adw])                                                                                                           |
| Orca, hammerhead                                                           | orca attacks     | Sharks are orca food in general ([Washington report][wdfw]). A paper on hammerheads was found but not opened                                                            |
| Orca, manta                                                                | orca attacks     | Rays are orca food in general ([Washington report][wdfw]). An attack on a manta: not found                                                                              |
| Narwhal, whale shark                                                       | never            | Whale sharks like water of 21 to 30 degrees ([Animal Diversity Web][adw])                                                                                               |
| Whale shark, manta                                                         | not found        | Placeholder "together"                                                                                                                                                  |
| Humpback with blue whale, sperm whale, whale shark, hammerhead, manta      | not found        | Placeholder "ignores"                                                                                                                                                   |
| Blue whale with sperm whale, whale shark, hammerhead, manta                | not found        | Placeholder "ignores"                                                                                                                                                   |
| Sperm whale with whale shark, hammerhead, manta                            | not found        | Placeholder "ignores"                                                                                                                                                   |
| Dolphin with whale shark, hammerhead, manta                                | not found        | Placeholder "ignores"                                                                                                                                                   |
| Hammerhead with whale shark, manta                                         | not found        | Placeholder "ignores"                                                                                                                                                   |
| Narwhal with humpback, blue whale, sperm whale, dolphin, hammerhead, manta | not found        | Placeholder "never"                                                                                                                                                     |

The first half of a review on mixed groups of whales and dolphins names no blue whales, narwhals, whale sharks or mantas. It adds that sharks, sea birds and large fish gather where dolphins and whales feed ([Syme 2021][syme]).

How orcas hunt whales, from an older review: one to five orcas against a large whale, six to ten against a herd of dolphins. They bite flukes and flippers, leap onto the back and ram with the snout. The hunted flee, fall silent or hide in shallow water and kelp ([Jefferson 1991][jefferson]). The tables of that review were hard to read, so take its counts as approximate.

## Swimming with you: what each of them is good at

What a species does for you while it swims with you stands in `src/data/helps.js`. Each help comes from something that it really does. The last column says where the game goes further.

| Animal      | In the sea                                                                                                                                                                                                                                                                                                                                                                      | In the game                                                                                                                                                                                                                                          |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dolphin     | Off Florida one of a group swims fast round the fish and drives them toward a wall of the others. In 93.5 percent of the bouts it was the same one, and a bout took about 20 s ([driver and barrier dolphins 2005][drivers]). About 20 spinner dolphins closed a circle round lanternfish, which got denser, and then went in by twos for some 15 s ([phys.org 2008][spinners]) | They circle a swarm, it shrinks to 0.6 of its width, and each portion counts half as much again                                                                                                                                                      |
| Orca        | Adults stunned at least one herring with 76.5 percent of 51 slaps of the tail, calves with 36.6 percent. The fish were eaten one by one, only those that were stunned, and could swim again after 3 to 52 s ([tail slaps 2000][tailslaps])                                                                                                                                      | A blow every 2.6 s stuns the whole swarm for a while                                                                                                                                                                                                 |
| Humpback    | Songs passed from one population to the next, eastward through the South Pacific within 11 years ([song across the ocean 2011][songspread]). Off Hawaii the chorus of all singers makes most of the sound in the sea in winter ([chorus off Hawaii 2021][chorus])                                                                                                               | They sing the same song together with you, and a world wakes 1.5 times as fast. Whether they really sing together, or each for himself, is not known                                                                                                 |
| Blue whale  | Calls of 189 dB, which could be located up to 200 km away ([Southern Ocean 2007][bluerange])                                                                                                                                                                                                                                                                                    | Something that you have not found yet answers. Finding a goal by echo from so far away is made up                                                                                                                                                    |
| Sperm whale | Clicks of up to 235 dB, with which it finds squid up to about 500 m away ([Baleines en direct][clicksfar])                                                                                                                                                                                                                                                                      | What it finds shines: the fullest swarm, the geyser that erupts next, the floor of the sea. "The deepest diver" would be wrong: the record of 2,992 m belongs to a beaked whale ([Natural History Museum][deepest])                                  |
| Narwhal     | Winters where less than 3 percent of the water is open from mid January to mid April ([Laidre and Heide-Jørgensen 2005][openwater]). It cannot break holes or keep them open itself and needs the few cracks there are ([NOAA Ocean Exploration][leads]). Its sonar beam is only 5 degrees wide and up to 222 dB loud ([narwhal beam 2016][beam])                               | It leads you to holes and to thin ice, which breaks at half the force. That it lifts thin ice from below is true, see [above](#what-they-do-with-the-ground-the-ice-and-the-surface). The first idea was that it keeps holes open, and that is wrong |
| Whale shark | Thousands of small fish swim round its head and body, and trevallies hunt them there. Whether the small ones look for shelter is one of three explanations, and the data rather speak against it ([fish around whale sharks 2023][around])                                                                                                                                      | A small swarm of your food gathers round it. So the texts do not speak of shelter                                                                                                                                                                    |
| Hammerhead  | On their way at night their tracks followed slopes, ridges and valleys of the magnetic field at a seamount ([Klimley 1993][magnetic])                                                                                                                                                                                                                                           | It leads you along currents through open space, 1.6 times as fast. There are no such currents between the stars                                                                                                                                      |
| Manta       | They swim in a chain that closes into a ring, and the water in it turns like a small eddy and draws plankton in ([Divernet][cyclone]). One such ring was 20 m wide with about 30 mantas, and there may be up to 150 ([University of the Sunshine Coast 2023][cyclones])                                                                                                         | What was left or lost of a swarm comes back into the ring                                                                                                                                                                                            |

**Who comes along with whom.** Narwhals and the animals of warm seas never meet, so they keep their distance and take four answers instead of two or three before one comes along, and then stay shorter. That it is possible at all has an example: a young narwhal has lived among 60 to 80 belugas in the St. Lawrence since July 2016 ([CBC 2018][belugas]). Orcas only swim with orcas.

## Jellyfish

How they swim ([review in the Journal of Experimental Biology 2021][jets]):

- Tall bells jet, flat bells row. Box jellies and hydrozoans mainly jet, scyphozoans mainly row. Moon jelly, lion's mane, crown jelly and upside down jelly count as scyphozoans, which is general knowledge and not from these pages.
- Above 5 cm a bell is too weak for jets and has to paddle. By that rule a lion's mane can only row.
- One jet lasts 0.2 to 0.7 s in most kinds. While the bell opens again, the water gives it a second push for free. Flat jellies have the lowest energy use per metre on record.
- Pulse rates of single kinds: not found. For comparison, salps, which are no jellyfish either, pump 0.8 to 2 times a second and make 1.2 to 1.7 cm/s.

What the kinds are like (all from [Smithsonian Ocean][smithsonian] unless marked):

| Kind               | True jellyfish?                                              | Size                                                        | How it moves                                                                                                                                                              | Light and look                                                                                                                                           |
| ------------------ | ------------------------------------------------------------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Moon jelly         | not said                                                     | not found                                                   | rows, see above                                                                                                                                                           | Stinging cells along the tentacles. The pink meanie, another jelly, eats it                                                                              |
| Lion's mane        | not said                                                     | bell up to 1.8 m, tentacles over 15 m, larger ones are rare | rows, see above                                                                                                                                                           | not found                                                                                                                                                |
| Box jelly          | yes, a group of at least 36 species                          | not found                                                   | jets ([review][jets])                                                                                                                                                     | Bell like a box. Eyes with lens, cornea and retina. Some kinds court each other. Some are deadly                                                         |
| Crystal jelly      | not found                                                    | not found                                                   | not found                                                                                                                                                                 | not found                                                                                                                                                |
| Comb jelly         | no, a different branch of animals                            | Venus's girdle 1 m                                          | eight rows of fused hairs that beat like oars, the largest animals that swim this way                                                                                     | The rainbow is light scattered by the moving hairs, not a glow of its own. Many are clear as glass, those in mid water often red. Glue instead of stings |
| Siphonophore       | no, a look-alike, a colony of many small bodies from one egg | some in the deep up to 50 m                                 | many small bells of about 3 mm, more than four jets a second, as fast backward as forward, turns almost on the spot by 104 degrees a second ([review][jets], for Nanomia) | The Portuguese man of war belongs here. Many climb and sink hundreds of metres a day ([review][jets])                                                    |
| Crown jelly        | not found                                                    | not found                                                   | not found                                                                                                                                                                 | not found                                                                                                                                                |
| Immortal jellyfish | a hydrozoan                                                  | small                                                       | not found                                                                                                                                                                 | Can turn from the adult back into a polyp, the only animal known to do so                                                                                |
| Upside down jelly  | not said                                                     | not found                                                   | sits on the bottom, pulses less at night                                                                                                                                  | Sleeps without a brain. Kept awake, it pulses more slowly the next day                                                                                   |

Most jellies are 1 to 40 cm wide, the smallest about 1 mm. Some jellies and comb jellies glow blue or green when touched, mainly as a defence. Sunfish and leatherback turtles are among more than 150 species that eat jellies ([Smithsonian Ocean][smithsonian]).

## Schools of small fish

- **Fountain effect.** Drones filmed striped marlins that attacked about 100 Pacific sardines. In 67 of 104 attacks the school parted into two groups that swept around the hunter and met again behind its tail. In the other 37 it turned sharply without parting. Fountains came above all when the attack was from the side ([Communications Biology 2024][fountain]).
- **How fast.** The marlin at 3.3 m/s, the sardines at 1.8 m/s on average. In the model of the study fleeing at 30 degrees from the path of the hunter keeps the largest distance, while 45 to 60 degrees bring the school back in order sooner ([Communications Biology 2024][fountain]).
- **How marlins attack.** One after the other, mostly from the side, then from behind, seldom from the front. After an attack from the side the school is in order again soonest ([Communications Biology 2024][fountain]).
- **Other patterns.** The same paper names vacuoles, splits and waves without describing them ([Communications Biology 2024][fountain]).
- **Bait ball, flash expansion.** Not found.
- **Who hunts them.** Orcas in Norway slap their tails to herd herring ([Washington report][wdfw]), and humpbacks lunge into the herd ([Syme 2021][syme]). Dolphins herd fish as a team or chase them onto mud, humpbacks crowd them with bubbles ([FAO guide][fao]). Narwhals sometimes drive cod into the shallows ([COSEWIC 2024][cosewicnarwhal]).
- **Hunters behind a manta.** Trevallies, rainbow runners, cobia and red snapper probably use the manta as cover to get close to prey. Golden trevallies and pilot fish mainly seek shelter ([Hitchhiker guide 2021][hitchhiker]).

## The facts on screen, checked

The texts under `species` in `src/data/texts/animals.js`. On 24 December 2026 each of the 39 that stood there was held against the sources: 22 were confirmed, 11 in part, 2 were doubtful, 4 were not found. The 22 stayed. The others now say no more than the sources do.

**Confirmed**

- Humpback: quiet talk of mother and calf ([Videsen 2017][videsen]), pattern under the tail ([FAO guide][fao]).
- Blue whale: largest animal known, once more than 33 m ([FAO guide][fao]), gulps krill with a folding throat ([FAO guide][fao]).
- Sperm whale: codas and clans ([Sperm whale chapter 2023][spermchapter]), upright naps in a group ([St Andrews on Miller 2008][miller]). The page gives no minutes.
- Orca: calls handed down ([COSEWIC 2008][cosewicorca]), grey patch ([COSEWIC 2008][cosewicorca]).
- Dolphin: whistle as a name ([King and Janik 2013][king]), sleep with half the brain ([Lyamin et al.][lyamin]), riding in front of whales ([Discover Animals 2025][dolphinplay]).
- Narwhal: tusk is a tooth of up to 3 m ([FAO guide][fao], which does not mention the lip), no back fin ([Dietz 2007][dietz]), on its back near the sea floor ([Dietz 2007][dietz]).
- Whale shark: size and food, filter pads, young on their own (all [Animal Diversity Web][adw], with records of 18.8 and 20 m).
- Hammerhead: tilted at night ([Animal Biotelemetry 2020][royer]), electric sense ([Save Our Seas][saveourseas]).
- Manta: ring of up to 150, backward loops ([Manta Trust][mantatrust]), marks on the belly ([Stevens 2016][stevens]).

**Not or only partly confirmed, and what stands there instead**

| What it said                                                                         | Verdict                                                                                                              | Now                                                                                                                                                                         |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Humpbacks sing with the larynx, mouth and blowholes closed, air moves back and forth | larynx and used air yes, closed mouth and blowholes not found                                                        | Humpbacks sing with the larynx while they hold their breath. They probably use the same air again and again.                                                                |
| All males of a region sing the same song, it changes from year to year               | the change yes, the same song only in Wikipedia without a study                                                      | Males sing on the breeding grounds. One song can last more than twenty minutes, and it changes over the years.                                                              |
| Humpbacks gulp a swarm and press the water out through the baleen                    | gulping and baleen yes, the pressing out not found at first                                                          | The same. The missing half was found later: the folds of the throat contract and press the water out through the baleen ([Alaska Department of Fish and Game][adfgfeeding]) |
| Blue whale calls are among the loudest and mostly too low for human ears             | doubtful: 188 dB and 25 to 100 Hz were found, we hear from 20 Hz up                                                  | Its calls reach up to 188 decibels and lie at the lower edge of what we can hear.                                                                                           |
| Blue whales travel alone or in twos and hear others from very far away               | first half yes, second not found                                                                                     | It usually travels alone or in twos. Where there is plenty of krill, a dozen or more can gather.                                                                            |
| Sperm whales make the loudest clicks of any animal and find squid by echo            | squid and searching clicks yes, the record not found                                                                 | The slow clicks of males carry about 60 kilometres. With the echo of faster ones sperm whales find squid in the dark.                                                       |
| Sperm whale head a third of the body, largest brain                                  | not found                                                                                                            | Its blowhole sits at the front of the head and off centre, so the blow leans forward and to the left.                                                                       |
| Orcas are the largest of the dolphins                                                | not found                                                                                                            | Male orcas grow up to 9 metres long, and their back fin up to 1.8 metres high.                                                                                              |
| Many orcas stay with the mother for life, grandmothers lead                          | first half yes for fish eaters, second not found                                                                     | Many stay with their mother all their lives, and even grown males help to mind the calves.                                                                                  |
| Dolphins click through the nose and hear with the lower jaw                          | nose yes, jaw not found                                                                                              | They make their clicks in the nose, not in the throat.                                                                                                                      |
| Narwhal clicks are one of the narrowest beams known                                  | narrow yes, the record not found                                                                                     | Their clicks leave the head in a narrow beam of sound.                                                                                                                      |
| Whale shark spots are compared with a program for star photos                        | spots yes, the program not found                                                                                     | Every whale shark has its own pattern of spots and keeps it for life.                                                                                                       |
| Hammerheads school by day, at night each one hunts alone                             | day yes, night only in part                                                                                          | By day they gather in schools of up to 700. At night they split into small groups or hunt alone.                                                                            |
| Hammerheads see above and below at the same time                                     | roughly, but there is a blind spot close above the head                                                              | With an eye at each end of the head it sees almost all around and judges distances ahead very well.                                                                         |
| Sharks have no voice and feel sounds along the whole body                            | not found                                                                                                            | They avoid the bubbles of divers. A researcher had to hold his breath to swim among them.                                                                                   |
| Manta wings can span 5 metres, the giant manta grows larger                          | doubtful: the widest reef manta of the Maldives had 3.6 m, a figure above 5 m is cited there without a clear species | Its wings span up to 3.6 metres in the Maldives. A newborn already measures about 1.4 metres.                                                                               |
| Mantas have the largest brain of any fish                                            | not found                                                                                                            | To feed, mantas line up head to tail, sometimes more than 40 in a row.                                                                                                      |

The loading screen said "A humpback sings with its mouth closed", which has the same gap. Now it says "A humpback holds its breath while it sings".

Two more facts from the loading screen: sound runs through sea water at about 1500 m/s and through air at 343, which is 4.4 times as fast. Humpbacks came from more than 2 km away to drive orcas off their prey, in one account from 2 miles ([Pitman et al.][pitman]). A humpback and her calf swim close together and often touch each other with their flippers ([National Geographic][natgeohumpback]). Before, the text said that they almost touch.

## Open questions

Links that the searches turned up but that were not opened, or only in part:

- Orcas and whale sharks: [Frontiers in Marine Science, November 2024](https://doaj.org/article/5cc8c224b3a042d3aad3a9972189b0dd), [NPR](https://www.npr.org/2024/12/02/nx-s1-5205480/orcas-attacking-whale-sharks)
- Orcas and hammerheads: [Visser 2005](https://www.orcaresearch.org/wp-content/uploads/2024/12/Visser-2005-thresher-hammerhead-orca.pdf)
- The dolphin that sperm whales took in: [National Geographic](https://www.nationalgeographic.com/animals/article/130123-sperm-whale-dolphin-adopted-animal-science)
- How whales sing without drowning, perhaps with the closed mouth: [National Geographic](https://www.nationalgeographic.com/animals/article/humpack-whales-singing-underwater-larynx), [Discovery of Sound in the Sea](https://dosits.org/animals/sound-production/how-do-marine-mammals-produce-sounds)
- Hammerheads that hold their breath in the deep: [National Geographic](https://www.nationalgeographic.com/animals/article/hammerhead-shark-breath-holding-deep-water)
- Life in a sperm whale family: [Gero et al. 2013](http://whitelab.biology.dal.ca/hw/Gero%20et%20al_2013_MMS.pdf), [Whitehead 1996](http://whitelab.biology.dal.ca/hw/Whitehead_BES_1986.pdf)
- Orca calves and who leads: the last three quarters of the [Washington report][wdfw], and the orca pages of the [FAO guide][fao]
- Herring under attack by orcas: [abstract, blocked for the reader](https://openpolar.no/Record/crcansciencepubl:10.1139%2Fz99-124), and as an overview [Bait ball](https://en.wikipedia.com/wiki/Bait_ball)
- How jellyfish swim, for readers: [Scientific American](https://www.scientificamerican.com/article/how-jellyfish-became-the-ocean-rsquo-s-most-efficient-swimmers/)

Papers I know by name, not searched for in the second round or not found, and not checked: Sakai et al. 2006 on flipper rubbing, Karenina et al. 2013 on the side that orca calves prefer, Rohr and Fish 2004 on tail beats of toothed whales, Cade et al. 2020 on swimming whale sharks.

## Sources

Opened and used:

1. [Videsen et al. 2017, whispering humpback calves, Functional Ecology][videsen]
2. [Tackaberry et al. 2020, humpback calves drinking on the feeding grounds, PeerJ][tackaberry]
3. [Stimpert et al. 2012, humpback song and feeding in the Antarctic, PLoS ONE][stimpert]
4. [Pitman et al., humpbacks against orcas, Marine Mammal Science][pitman], first third
5. [Whales and dolphins together, 199 events, Discover Animals 2025][dolphinplay]
6. [Gough et al. 2021, tail beats and speed of baleen whales, Journal of Experimental Biology][gough]
7. [Lomac-MacNair and Smultea 2016, blue whales seen from the air, Animal Behavior and Cognition][blue]
8. [FAO species identification guide, Marine mammals of the world][fao], copy of the Flanders Marine Institute, characters 120,000 to 340,000 of 624,000
9. [Nursing in sperm whales off Mauritius, Animal Behavior and Cognition 2023][nursing]
10. [Sperm Whale Reproductive Strategies, book chapter, Springer 2023][spermchapter]
11. [Sleeping sperm whales, Miller et al. 2008, news of the University of St Andrews][miller]
12. [Schulz et al. 2008, codas that overlap and match][schulz], abstract
13. [Lyamin et al., review of sleep in whales and dolphins][lyamin], first third
14. [Weiss et al. 2021, drone study of J pod, Proceedings of the Royal Society B][weiss], with its [record at the University of Exeter](https://ore.exeter.ac.uk/repository/handle/10871/125706)
15. [Draft status report on the killer whale, Washington Department of Fish and Wildlife][wdfw], first 100,000 of 454,000 characters
16. [COSEWIC report on the killer whale 2008, Government of Canada][cosewicorca], first half
17. [Jefferson, Stacey and Baird 1991, orcas and other marine mammals][jefferson], without the end of the appendix
18. [Syme, Kiszka and Parra 2021, mixed groups of whales and dolphins, Frontiers in Marine Science][syme], first half
19. [Edwards 2002, dolphin mothers and calves, NOAA Southwest Fisheries Science Center][edwards]
20. [King and Janik 2013, whistles as names, PNAS][king]
21. [Charry 2017, narwhal newborns in aerial photos, thesis, McGill University][charry], first two thirds
22. [COSEWIC report on the narwhal 2024, Government of Canada][cosewicnarwhal], first third
23. [Dietz et al. 2007, narwhals upside down, BMC Ecology][dietz]
24. [Whale shark, Animal Diversity Web, University of Michigan][adw]
25. [Klimley 1983, schools of scalloped hammerheads, thesis, University of California][klimley], first third
26. [Scalloped hammerhead, Save Our Seas Foundation][saveourseas]
27. [McComb, Tricas and Kajiura 2009, what hammerheads see][mccomb]
28. [Scalloped hammerheads on their side, Animal Biotelemetry 2020][royer]
29. [Stevens 2016, mantas of the Maldives, thesis, University of York][stevens], first quarter, and [Marshall, Compagno and Bennett 2009, Zootaxa 2301][mantakey], their key to reef manta and giant manta as a copy at Zenodo
30. [A hitchhiker guide to manta rays, PLoS ONE 2021][hitchhiker], first 60 percent
31. [Behaviour of manta and devil rays, Manta Trust][mantatrust]
32. [The larynx of baleen whales, Nature 2024][nature], abstract and captions only
33. [How whales sing while they hold their breath, Smithsonian Magazine 2024][smithsonianmag]
34. [Whale vocalization, Wikipedia][whalesong], an encyclopedia, used where no study could be opened
35. [Jet propulsion in marine invertebrates, Journal of Experimental Biology 2021][jets]
36. [Jellyfish and Comb Jellies, Smithsonian Ocean][smithsonian]
37. [Bartashevich et al. 2024, how sardines escape marlins, Communications Biology][fountain]
38. [McComb, Frank, Hueter and Kajiura 2010, eyes of three coastal sharks, Physiological and Biochemical Zoology][mccombpupil]
39. [Stimpert et al. 2011, calls of humpbacks where they feed, Journal of the Acoustical Society of America][stimpertcalls]
40. [McDonald et al. 2001, calls of blue whales off California, Journal of the Acoustical Society of America][mcdonald]
41. [Oleson et al. 2007, when blue whales make which calls, Animal Behaviour][oleson]
42. [Gero et al. 2016, codas of individuals, units and clans, Royal Society Open Science][gero]
43. [Miller et al. 2004, orcas that answer with the same call, Animal Behaviour][millercalls], abstract
44. [Au and Lammers, chapter on the acoustics of whales and dolphins in a handbook][aulammers], first three quarters
45. [Blackwell et al. 2018, clicks, buzzes and calls of narwhals, PLoS ONE][blackwell]
46. [Fish, Weber, Murray and Howle 2011, the knobs on the flippers of humpbacks, Integrative and Comparative Biology][knobs]
47. [Driver and barrier dolphins 2005, a division of labour, Proceedings of the Royal Society B][drivers]
48. [phys.org 2008, spinner dolphins that herd lanternfish][spinners]
49. [Tail slaps 2000, how killer whales stun herring, Journal of Experimental Biology][tailslaps]
50. [Song across the ocean 2011, how humpback songs spread, St Andrews][songspread]
51. [Chorus off Hawaii 2021, Frontiers in Marine Science][chorus]
52. [Southern Ocean 2007, how loud blue and fin whales are and how far they carry][bluerange]
53. [Baleines en direct, how far sperm whales detect their prey][clicksfar]
54. [Natural History Museum, secrets of deep-diving whales][deepest]
55. [Laidre and Heide-Jørgensen 2005, Arctic sea ice trends and narwhal vulnerability][openwater]
56. [NOAA Ocean Exploration, climate and narwhals in Baffin Bay][leads]
57. [Narwhal beam 2016, PLoS ONE][beam]
58. [CBC 2018, a narwhal among belugas][belugas]
59. [Fish around whale sharks 2023, Marine Biology][around]
60. [Klimley 1993, highly directional swimming by hammerheads][magnetic]
61. [Divernet, cycloning manta rays][cyclone]
62. [University of the Sunshine Coast 2023, inside a manta ray cyclone][cyclones]

Found by search and read in excerpts only, for the table of food, the tusks and single facts:

- [What whales eat, Natural History Museum, London][nhm]
- [How humpbacks feed][adfgfeeding] and [Sperm whale][adfgsperm], Alaska Department of Fish and Game
- How long orcas grow, measured from the air: [northern][orcanorth] and [southern][orcasouth] fish eaters off Vancouver Island
- [Killer whales: diet and eating habits, SeaWorld][seaworld]
- [Finley and Gibb 1982, summer diet of the narwhal in Pond Inlet, Canadian Journal of Zoology][finley]
- [Laidre and Heide-Jorgensen 2005, winter feeding of narwhals][laidre]
- [Food of the whale shark][whalesharkfood]
- [Garde and Heide-Jorgensen 2022, tusk anomalies in narwhals from Greenland, Polar Research][tusks]
- [Sperm whale, NOAA Fisheries][noaasperm]
- [Common bottlenose dolphin, NOAA Fisheries][noaadolphin]
- [Torres-Rojas et al. 2010, stomachs of young scalloped hammerheads, Aquatic Ecology][torres]
- [What reef mantas eat, 2021][mantafood]
- [Werth and Crompton 2023, the tongues of whales and dolphins][tongues]
- [How humpbacks fill their throats, 2020][engulfment]
- [Motta et al. 2010, the filter pads of the whale shark][pads], abstract
- [Guide to whale sharks, Marine Megafauna Foundation][sharkmouth]
- [Scalloped hammerhead, shark guide of the CSULB][lewini]
- [Reef manta, description of the species at Plazi][mantateeth]
- [Sperm whale in the FAO guide of 1993][faosperm] and [at the Aquarium of the Pacific][aquarium]
- [Orca][orcateeth] and [bottlenose dolphin][dolphinteeth], SeaWorld, and [the mouth of the narwhal, Smithsonian][narwhalmouth], excerpts only

[adfgsperm]: https://www.adfg.alaska.gov/index.cfm?adfg=spermwhale.printerfriendly
[orcanorth]: https://repository.library.noaa.gov/view/noaa/65253
[orcasouth]: https://int-res.com/abstracts/esr/v13/n3/p173-180
[adfgfeeding]: https://www.adfg.alaska.gov/static/viewing/pdfs/whale_behaviors.pdf
[videsen]: https://research-repository.st-andrews.ac.uk/bitstream/10023/13227/1/Final_submision_funct_ecol.pdf
[tackaberry]: https://pmc.ncbi.nlm.nih.gov/articles/PMC7060748/
[vanaswegen]: https://go.mail-archive.com/marmam@lists.uvic.ca/msg15797.html
[huang]: https://scholars.lib.ntu.edu.tw/bitstreams/bc422890-158a-4751-b72a-2e6931af1fb2/download
[stimpert]: https://pmc.ncbi.nlm.nih.gov/articles/PMC3526533
[pitman]: https://insight.cumbria.ac.uk/id/eprint/2239/1/Pitman%20et%20al.%202016.pdf
[dolphinplay]: https://link.springer.com/article/10.1007/s44338-025-00099-2
[gough]: https://pmc.ncbi.nlm.nih.gov/articles/PMC8317509
[blue]: https://navymarinespeciesmonitoring.us/index.php/download_file/view/1168
[fao]: https://www.vliz.be/imisdocs/publications/ocrd/255680.pdf
[nursing]: https://www.longitude181.org/wp-content/uploads/2024/03/nursing-behavior-2023-allaitement-cachalots-article-scientifique.pdf
[natgeohumpback]: https://www.nationalgeographic.com/animals/mammals/facts/humpback-whale
[spermwiki]: https://en.wikipedia.org/wiki/Sperm_whale
[spermchapter]: https://link.springer.com/chapter/10.1007/978-3-031-35651-3_19
[miller]: https://news.st-andrews.ac.uk/archive/drifting-off-to-sleep/
[schulz]: https://research-portal.st-andrews.ac.uk/en/publications/overlapping-and-matching-of-codas-in-vocal-interactions-between-s/
[lyamin]: https://pmc.ncbi.nlm.nih.gov/articles/PMC8742503
[weiss]: https://ore.exeter.ac.uk/rest/bitstreams/177136/retrieve
[wdfw]: https://wdfw.wa.gov/sites/default/files/publications/00381/draft_orca.pdf
[cosewicorca]: https://www.canada.ca/en/environment-climate-change/services/species-risk-public-registry/cosewic-assessments-status-reports/killer-whale-2008.html
[jefferson]: https://mhk.pnl.gov/sites/default/files/publications/Jefferson_et_al_1991.pdf
[syme]: https://www.frontiersin.org/journals/marine-science/articles/10.3389/fmars.2021.678173/full
[edwards]: https://corpora.tika.apache.org/base/docs/govdocs1/242/242109.pdf
[king]: https://pmc.ncbi.nlm.nih.gov/articles/PMC3740840
[charry]: https://escholarship.mcgill.ca/downloads/4x51hm65s
[cosewicnarwhalold]: https://www.canada.ca/en/environment-climate-change/services/species-risk-public-registry/cosewic-assessments-status-reports/narwhal/chapter-6.html
[cosewicnarwhal]: https://www.canada.ca/en/environment-climate-change/services/species-risk-public-registry/cosewic-assessments-status-reports/narwhal-northern-hudson-bay-baffin-bay-subpop-2024.html
[dietz]: https://pmc.ncbi.nlm.nih.gov/articles/PMC2238733
[adw]: https://animaldiversity.org/accounts/Rhincodon_typus/
[klimley]: https://escholarship.org/content/qt2qg6s9t5/qt2qg6s9t5_noSplash_940fa5640b7c1d2669358db7a1f6c62d.pdf
[saveourseas]: https://saveourseas.com/worldofsharks/species/scalloped-hammerhead-shark
[mccomb]: https://www.fau.edu/science/documents/mtk09.pdf
[mccombpupil]: https://www.fau.edu/science/documents/mfhk10.pdf
[royer]: https://link.springer.com/10.1186/s40317-020-00196-x
[stevens]: https://etheses.whiterose.ac.uk/16981/1/Guy%20Stevens_Doctoral%20Thesis_Conservation%20and%20Population%20Ecology%20of%20Manta%20Rays%20in%20the%20Maldives_2016.pdf
[hitchhiker]: https://pmc.ncbi.nlm.nih.gov/articles/PMC8279400
[mantatrust]: https://mantatrust.org/mobulid-behavioural-ecology
[mantakey]: https://zenodo.org/records/5626487
[knobs]: https://apps.dtic.mil/sti/pdfs/ADA555120.pdf
[reefmanta]: https://en.wikipedia.org/wiki/Reef_manta_ray
[nature]: https://www.nature.com/articles/s41586-024-07080-1.pdf
[smithsonianmag]: https://www.smithsonianmag.com/smart-news/scientists-discover-how-some-whales-can-sing-while-holding-their-breath-underwater-180983836/
[whalesong]: https://en.wikipedia.org/wiki/Whale_song
[jets]: https://cob.silverchair.com/jeb/article-split/224/12/jeb222083/269180/Cool-your-jets-biological-jet-propulsion-in-marine
[smithsonian]: https://ocean.si.edu/node/109805
[fountain]: https://pmc.ncbi.nlm.nih.gov/articles/PMC11603345/
[stimpertcalls]: https://core.ac.uk/download/4168891.pdf
[mcdonald]: https://www.cetus.ucsd.edu/docs/publications/McDonaldJASA2001.pdf
[oleson]: https://www.cetus.ucsd.edu/docs/publications/OlesonAB2007.pdf
[gero]: https://pmc.ncbi.nlm.nih.gov/articles/PMC4929901
[millercalls]: https://research-portal.st-andrews.ac.uk/en/publications/call-type-matching-in-vocal-exchanges-of-free-ranging-resident-ki/
[aulammers]: https://math.ucdavis.edu/~saito/data/auditory/au-lammers_cetacean-acoustics.pdf
[blackwell]: https://pmc.ncbi.nlm.nih.gov/articles/PMC5999075
[nhm]: https://www.nhm.ac.uk/discover/what-do-whales-eat-for-dinner.html
[seaworld]: https://seaworld.org/animals/all-about/killer-whale/diet/
[finley]: https://doi.org/10.1139/z82-424
[laidre]: https://faculty.washington.edu/klaidre/docs/LaidreandHJ_2005b.pdf
[whalesharkfood]: https://core.ac.uk/download/83123742.pdf
[torres]: https://www.vliz.be/imisdocs/publications/ocrd/211160.pdf
[mantafood]: https://pmc.ncbi.nlm.nih.gov/articles/PMC8388554
[noaasperm]: https://www.fisheries.noaa.gov/species/sperm-whale/science
[noaadolphin]: https://www.fisheries.noaa.gov/species/common-bottlenose-dolphin/conservation-management
[tusks]: https://polarresearch.net/index.php/polar/article/download/8343/14642
[sandrolling]: https://doi.org/10.3390/jmse11030600
[sandnews]: https://www.eurekalert.org/news-releases/986899
[coralrubbing]: https://www.eurekalert.org/news-releases/952463
[hummocks]: https://www.noaa.gov/media/digital-library-photo/pl23anim1117jpg
[chafing]: https://www.darwinfoundation.org/en/news/stories/when-a-sandy-patch-becomes-a-shark-scratching-post-learning-about-chafing-behavior/
[drivers]: https://pmc.ncbi.nlm.nih.gov/articles/PMC1634948
[spinners]: https://phys.org/news/2008-10-dolphin-predation.pdf
[tailslaps]: https://journals.biologists.com/jeb/article-pdf/1545243/2459.pdf
[songspread]: https://research-portal.st-andrews.ac.uk/en/publications/dynamic-horizontal-cultural-transmission-of-humpback-whale-song-a/
[chorus]: https://www.frontiersin.org/journals/marine-science/articles/10.3389/fmars.2021.735664/full
[bluerange]: https://pubmed.ncbi.nlm.nih.gov/17672667/
[clicksfar]: https://baleinesendirect.org/en/how-far-away-can-sperm-whales-detect-their-prey/
[deepest]: https://www.nhm.ac.uk/discover/secrets-of-deep-diving-whales.html
[openwater]: https://faculty.washington.edu/klaidre/docs/LaidreandHJ_2005a.pdf
[leads]: https://oceanexplorer.noaa.gov/explorations/06arctic/background/climate/climate.html
[beam]: https://doaj.org/article/8e8dbcc074fb4356a5d29bc0d5c2d9f2
[belugas]: https://amp.cbc.ca/lite/story/1.4820602
[around]: https://link.springer.com/article/10.1007/s00227-023-04291-4
[magnetic]: https://tethys.pnnl.gov/publications/highly-directional-swimming-scalloped-hammerhead-sharks-sphyrna-lewini-subsurface
[cyclone]: https://divernet.com/world-dives/perfect-storm-cycloning-manta-rays
[cyclones]: https://www.unisc.edu.au/about/unisc-news/news-archive/2023/november/inside-a-manta-ray-cyclone-mass-feeding-frenzies-hold-clues-to-ocean-giant-s-future
[tongues]: https://pmc.ncbi.nlm.nih.gov/articles/PMC10439401
[engulfment]: https://pmc.ncbi.nlm.nih.gov/articles/PMC7449129
[pads]: https://pubmed.ncbi.nlm.nih.gov/20817493/
[sharkmouth]: https://marinemegafauna.org/guide-to-whale-sharks/anatomy
[lewini]: https://www.csulb.edu/sites/default/files/document/s.lewini.pdf
[mantateeth]: https://publication.plazi.org/GgServer/html/038D2C59FFD0095AFF79FF10EBD7FDDD
[faosperm]: https://www.fao.org/docrep/pdf/009/t0725e/t0725e11.pdf
[aquarium]: https://aquariumofpacific.org/onlinelearningcenter/species/sperm_whale
[orcateeth]: https://seaworld.org/animals/all-about/killer-whale/characteristics/
[dolphinteeth]: https://seaworld.org/animals/all-about/bottlenose-dolphin/characteristics/
[narwhalmouth]: https://www.si.edu/stories/understanding-narwhals-smile
