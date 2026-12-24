# Cetus, Space whale

A 3D game in an outrun look. You are a humpback whale and swim freely through space, eat krill, dive through clouds of gas and sing dark worlds awake.

## Play
Open `index.html` in a current Firefox, Chrome, Edge or Safari. Nothing has to be installed. The page loads three.js and two fonts from the internet.

| Keys | |
| --- | --- |
| Mouse or W A S D | steer, W dives and S climbs |
| Space or left mouse button | sing |
| Shift or right mouse button | swim faster |
| Q and E | roll to the left and to the right, hold to keep turning |
| T | autopilot |
| M, F, P | sound, full screen, pause |

On a phone, drag to steer and use the buttons.

## Put it online with GitHub Pages
Run these once in this folder. They need git and the GitHub command line tool `gh`, logged in.

```bash
git init -b main
git add .
git commit -m "Cetus, first version"
gh repo create cetus_space_whale --public --source=. --push
gh api -X POST "repos/{owner}/cetus_space_whale/pages" -f "source[branch]=main" -f "source[path]=/"
```

After a minute the game runs at `https://YOUR-NAME.github.io/cetus_space_whale/`. To publish a change later:

```bash
git add .
git commit -m "Describe the change"
git push
```

## Made with
three.js (MIT licence), the fonts Exo 2 and Mr Dafoe (SIL Open Font License). Everything else, pictures and sound included, is computed by the page itself.
