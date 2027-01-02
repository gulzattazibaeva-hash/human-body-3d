<h1 align="center">Human Body Lab</h1>

<p align="center"><b>Look inside a human body in 3D, right in your browser.</b><br>
Peel back the layers, play detective with a dog named Pulse, then watch him breakdance.</p>

<p align="center">
  <a href="https://gulzattazibaeva-hash.github.io/human-body-3d/en/"><b>▶ Open the live site</b></a> ·
  <a href="https://github.com/gulzattazibaeva-hash/human-body-3d/releases">Windows and Android apps</a> ·
  <a href="#iphone-and-ipad">iPhone</a> ·
  <a href="README.ru.md">Описание на русском</a>
</p>

<p align="center">
  <a href="https://gulzattazibaeva-hash.github.io/human-body-3d/en/"><img src="docs/demo.gif" width="720" alt="The model shows muscles, bones, organs and vessels, ages from 1 to 100, and then a dog in sunglasses breakdances"></a>
</p>

> The site works in English and Russian. The **RU / EN** button at the top switches the language.

## iPhone and iPad

1. Open [the site](https://gulzattazibaeva-hash.github.io/human-body-3d/en/) in Safari.
2. Tap **Share**, then **Add to Home Screen**, then **Add**.
3. Open the new icon once while online and wait for the word "Saved". After that the app works offline and full screen.

There is no App Store download: the app is installed straight from the site.

## What you can do

<table>
<tr>
<td width="50%" valign="top"><img src="docs/organs.jpg" alt="Organs with labels"><br><b>Explore 8 body systems.</b> Skin, muscles, skeleton, organs, blood vessels, nerves, airways and digestion, each on its own switch.</td>
<td width="50%" valign="top"><img src="docs/heart.jpg" alt="Heart card"><br><b>Tap any of 72 structures.</b> You get where it is, what it does and what happens when it fails.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/game.jpg" alt="Trail game"><br><b>Play "On the Trail".</b> Solve a riddle and tap where the organ should be. Pulse the dog clicks faster as you get closer.</td>
<td width="50%" valign="top"><img src="docs/dance.jpg" alt="Dancing dog"><br><b>Hit the dance floor.</b> 8 dances, 6 shapes of sunglasses, and paws that leave glowing trails.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/lab.jpg" alt="Lab"><br><b>Run the Lab.</b> See how the body reacts to 7 injuries, 15 illnesses, 8 workouts, 12 jobs and 12 dances, or scan 12 famous footballers in action (`#footballers`).</td>
<td width="50%" valign="top"><img src="docs/age.jpg" alt="Age slider"><br><b>Drag the age slider from 1 to 100.</b> Height, bones, organs, skin and hair all change.</td>
</tr>
</table>

**Talk to Pulse.** He answers questions about the body, follows commands, remembers your chat and quizzes you. It is a small program inside the page, not a large language model, so nothing you type leaves your browser.

**Meet Tommy.** A real house cat, modelled after his photos: stripes, spots and a black tail tip. Look at his fur, muscles, skeleton and organs, talk to him or send him to the dance floor.

**Fly inside the body.** Four short films follow a drop of blood, a breath, a sandwich and a pain signal along their real route through the model.

**Take the body apart.** One slider spreads it by system or by part. You can tap any organ while it floats.

**See your body in numbers.** Enter your age and watch your heartbeats count up live, then save a picture or share a link. Every organ has its own link too, for example [`#heart`](https://gulzattazibaeva-hash.github.io/human-body-3d/en/#heart).

There is also an X-ray lens, a 42-question quiz with pictures, a photo button and a hidden secret. The secret is up to you to find.

## Two more games

Both are in Russian.

- 🚀 **[Ключ на старт (Ready for launch)](https://gulzattazibaeva-hash.github.io/human-body-3d/app/klyuch-na-start/)**: build a rocket and send it to the Moon, Mars and beyond.
- 🌍 **[Земля во времени (Earth through time)](https://gulzattazibaeva-hash.github.io/human-body-3d/app/zemlya-vo-vremeni/)**: spin the planet, move through time and land in any era.

## How it is made

- **Almost everything is generated in code.** There are no image textures or audio files. The one exception is the shape of the heart, brain, lungs and most other organs: it comes from the open anatomical model BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 JP, modified ([details](THIRD_PARTY.md)). The body, the fur, the music and the dance moves are all JavaScript.
- **One file.** The whole site builds into a single `index.html` of about 3.7 MB for each language. Download it, double-click it, and it runs without a server.
- **No framework.** Plain JavaScript modules and [Three.js](https://threejs.org) 0.160.
- **Tuned for weak devices.** The site picks a graphics level by itself, and it stops redrawing when nothing moves.

## Run and build

Open `en/index.html` (English) or `index.html` (Russian) in a browser. That is all you need to run it.

To change something, edit the files in `js/`, `css/` or `src/page.html`, then build again. The sources are in Russian; the English texts are in `lang/en.tsv`.

```
python build.py
```

A map of all source files is in the [Russian README](README.ru.md#структура-файлов).

## Good to know

Apart from the organs, the model is built from simple shapes for learning. It is not a medical atlas, and the Lab is a teaching simulation, not a diagnosis. In a real emergency, call your local emergency number (112 in many countries).

**If you like the project, give it a ⭐. It helps other people find it.**
