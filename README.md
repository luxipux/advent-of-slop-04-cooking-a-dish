# Grandma's Wigilia Kitchen

Day 4 of [Advent of AI Slop](https://advent-of-slop.quesma.com), "Cooking a dish".

**Play it:** https://luxipux.github.io/advent-of-slop-04-cooking-a-dish/

You cook three Polish Christmas Eve (Wigilia) dishes by touch while babcia gives short tips and tastes each dish at the end:

- **Pierogi**: knead the dough, roll it to 2 mm with a thickness gauge, cut circles with a glass, choose ruskie or kapusta z grzybami, spoon in the filling, then pinch the edges by swiping along them. Boil them until they float and scoop them out in time. Pierogi with badly sealed or overfilled edges burst in the pot.
- **Barszcz z uszkami**: peel the beet by swiping off its skin, then grate it. Simmer with bay leaf, allspice and garlic. Boil too hard and the colour turns brown. Add zakwas splash by splash until the colour meter reads ruby, then fold the little uszka.
- **Bigos**: chop the cabbage and add sauerkraut, kiełbasa, mushrooms and prunes. Then stir over four fast-forwarded days. A gold window shows the right moment to stir each day; if you miss it, the bottom burns.

Each dish gets 1 to 5 spoons. Once a dish is cooked it appears on the Wigilia table under the first star.

Works best on a phone in portrait. Sound is off by default; the button in the header turns it on.

Built with Vite and TypeScript, with no runtime libraries. All drawing uses Canvas 2D and inline SVG.

## Sources

- No external data, images or sounds. All art (dough, pots, beets, babcia, the paper-cut wycinanki border) is drawn in code in `src/art.ts` and the dish files. All sounds are synthesised in the browser with the Web Audio API in `src/audio.ts`.
- Fonts are the system's own (Georgia / system-ui); nothing is downloaded.
- Starter template: [QuesmaOrg Advent of AI Slop template](https://advent-of-slop.quesma.com/start/).

## How it was made

- **Model:** Claude Opus 5.5 (Anthropic).
- **Agent / app:** the Claude app (claude.ai) in agent mode with a cloud workspace. It wrote the code, playtested every step in headless Chromium at phone size, took the screenshots and pushed to GitHub. The person playtested pierogi on a phone.
- **Tokens:** the exact count isn't available in the app. Our estimate is roughly 4 million tokens in total, mostly the conversation context being re-read on each step, of which about 150 thousand were output.
