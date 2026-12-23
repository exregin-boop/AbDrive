# AbDrive

3D-гонка по трассе Акари в браузере. Автор: Anbss (Anas).

## Запуск

Нужен [Node.js](https://nodejs.org) 22 или новее. Устанавливать пакеты не надо.

```
npm start
```

Открой http://localhost:8080. Открыть `index.html` двойным щелчком нельзя: браузер не загрузит модули и модели.

Проверки: `npm test`

## Гараж, деньги, достижения

- Машины, цены и характеристики: `src/cars.js`. Mustang равен 1, остальные числа считаются от него.
- Сколько платят за очки: `CASH_RATE` в `src/profile.js`.
- Цели и награды: `src/achievements.js`, тексты на трёх языках: `src/strings.js`.
- Прогресс хранится в браузере игрока, в записи `abdrive.profile`.

## Папки

- `src/` код игры
- `assets/traffic/` модели машин, `assets/world/` дорога и деревья, `assets/mustang/` Mustang, `assets/fonts/` шрифт
- `vendor/` библиотека Three.js
- `tools/` локальный сервер и генератор заглушек

## Заглушки

В репозитории не было картинок для модели Mustang, текстур дороги и деревьев и раскраски «Жигулей».
Сама модель Mustang настоящая: она лежала в корне и теперь перенесена в `assets/mustang/`.
Вместо них лежат простые замены с теми же именами. Чтобы вернуть оригиналы, загрузи их поверх:

- `assets/mustang/`: `0.png`, `2.png`, `4.png`, `5.png`, `6.png`, `7.png`, `9.png`, `12.png`, `15.png`, `18.png`, `19.png`, `25.png`, `28.png`, `29.png`, `33.png`
- `assets/world/`: `asphalt.jpg`, `asphalt-n.png`, `concrete.jpg`, `wet-puddles-roughness.jpg`, `wet-puddles-normal.jpg`, `canopy.png`, `tree-impostors.webp`, `grass.webp`
- `assets/traffic/`: `zhiguli-gray.png`, `zhiguli-blue.png`, `zhiguli-green.png`, `zhiguli-red.jpg`

Авторы моделей и лицензии: [assets/traffic/CREDITS.txt](assets/traffic/CREDITS.txt).
Фото асфальта и бетона: [Poly Haven](https://polyhaven.com), CC0.
