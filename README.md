<h1 align="center">Human Body Lab</h1>

<p align="center"><b>Look inside a human body in 3D, right in your browser.</b><br>
Peel back the layers, play detective with a dog named Pulse, then watch him breakdance.</p>

<p align="center">
  <a href="https://gulzattazibaeva-hash.github.io/human-body-3d/"><b>▶ Open the live site</b></a> ·
  <a href="https://github.com/gulzattazibaeva-hash/human-body-3d/releases">Windows and Android apps</a> ·
  <a href="README.ru.md">Описание на русском</a>
</p>

<p align="center">
  <a href="https://gulzattazibaeva-hash.github.io/human-body-3d/"><img src="docs/demo.gif" width="720" alt="The model shows muscles, bones, organs and vessels, ages from 1 to 100, and then a dog in sunglasses breakdances"></a>
</p>

> The interface is in Russian. The 3D part needs no translation.

## What you can do

| | |
|---|---|
| ![Organs with labels](docs/organs.jpg) | ![Heart card](docs/heart.jpg) |
| **Explore 8 body systems.** Skin, muscles, skeleton, organs, blood vessels, nerves, airways and digestion, each on its own switch. | **Tap any of 72 structures.** You get where it is, what it does and what happens when it fails. |
| ![Trail game](docs/game.jpg) | ![Dancing dog](docs/dance.jpg) |
| **Play "On the Trail".** Solve a riddle and tap where the organ should be. Pulse the dog clicks faster as you get closer. | **Hit the dance floor.** 8 dances, 6 shapes of sunglasses, and paws that leave glowing trails. |
| ![Lab](docs/lab.jpg) | ![Age slider](docs/age.jpg) |
| **Run the Lab.** See how the body reacts to 7 injuries, 15 illnesses, 8 workouts, 12 jobs and 12 dances. | **Drag the age slider from 1 to 100.** Height, bones, organs, skin and hair all change. |

There is also an X-ray lens, a quiz, a photo button and a hidden secret. The secret is up to you to find.

## How it is made

- **Everything is generated in code.** There are no 3D model files, image textures or audio files. The body, the fur, the music and the dance moves are all JavaScript.
- **One file.** The whole site builds into a single `index.html` of about 2.9 MB. Download it, double-click it, and it runs without a server.
- **No framework.** Plain JavaScript modules and [Three.js](https://threejs.org) 0.160.
- **Tuned for weak devices.** The site picks a graphics level by itself, and it stops redrawing when nothing moves.

## Run and build

Open `index.html` in a browser. That is all you need to run it.

To change something, edit the files in `js/`, `css/` or `src/page.html`, then build again:

```
python build.py
```

A map of all source files is in the [Russian README](README.ru.md#структура-файлов).

## Good to know

The model is built from simple shapes for learning. It is not a medical atlas, and the Lab is a teaching simulation, not a diagnosis. In a real emergency, call your local emergency number (112 in many countries).

**If you like the project, give it a ⭐. It helps other people find it.**
