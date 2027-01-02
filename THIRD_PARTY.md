# Чужие материалы в проекте

## Форма сердца — BodyParts3D

- **Указание автора:** BodyParts3D, © The Database Center for Life Science licensed under CC Attribution-Share Alike 2.1 Japan
- **Источник:** <https://dbarchive.biosciencedbc.jp/en/bodyparts3d/>, версия 3.0 (20110915), файлы STL из копии <https://github.com/Kevin-Mattheus-Moerman/BodyParts3D>
- **Лицензия этой версии:** [CC BY-SA 2.1 JP](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en). Сейчас сама база указывает более свободную [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); мы соблюдаем более строгую из двух.
- **Что это значит:** пользоваться и публиковать можно, в том числе в коммерческих проектах. Нужно указывать автора, а изменённую форму сердца (`js/heartmesh.js`) распространять на тех же условиях. На остальной код сайта это условие, по нашему пониманию, не распространяется.
- **Статья:** Mitsuhashi N. et al. BodyParts3D: 3D structure database for anatomical concepts. Nucleic Acids Res. 2009;37:D782–5. <https://doi.org/10.1093/nar/gkn613>
- **Изменения:** оставлена только наружная поверхность; сетка упрощена до 27 619 треугольников; аорта, лёгочный ствол и полые вены обрезаны у сердца; размер уменьшен до 94 %. Границы отделов, цвета и жировая прослойка добавлены в этом проекте и не взяты из источника.

Пересобрать `js/heartmesh.js` можно скриптом `tools/heart_mesh.py`.

## Three.js

`vendor/three/` — [Three.js](https://threejs.org) 0.160, лицензия MIT.
