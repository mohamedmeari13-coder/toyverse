# TOYVERSE 3D toy library

59 original toys, all modelled in code in `packages/toys3d` (no third-party models, no scanned or copied
products). They are illustrations of toy types, not replicas of any real product, and the store labels them that way.

* **Geometry**: lathed, extruded, tubed and rounded-box shapes with generated UVs and normals, welded and indexed.
  Static pieces are merged per material, so a toy is a handful of draw calls.
* **Materials**: physically based (glossy and soft-touch plastic with clear coat, car paint, wood with
  vertex-colour grain, plush with sheen, rubber, metal, clay, glass, glowing lights).
* **Scale**: every toy is scaled to its real height in metres; the origin is at the bottom centre.
* **Detail levels**: low (crowds and instancing), medium (scenes, first view), high (product pages).
* **Animation clips**: wheel spin, rotors, waving, breathing, doors and lids, made from sampled maths.
* **Exploded view**: movable parts carry a direction for the exploded view.
* **Files**: `npm run models` writes Meshopt-compressed, quantised GLB files (10.5 MB for all
  variants and medium-detail files) in 11 s.

| Id | Name | Shelf | Size (cm, W × H × D) | Triangles (low / medium / high) | Variants | Clips | Exploded parts | High GLB |
|---|---|---|---|---|---|---|---|---|
| `teddy-bear` | Teddy bear | plush | 26.8 × 32 × 17.1 | 1380 / 3430 / 9964 | 4 | breathe, wave, idle | 5 | 88 KB |
| `bunny-plush` | Bunny | plush | 14.7 × 30 × 15.9 | 994 / 2230 / 6512 | 3 | twitch, breathe | 3 | 66 KB |
| `rag-doll` | Rag doll | pretend | 23.3 × 34 × 23.3 | 1476 / 3048 / 8688 | 4 | wave | 3 | 83 KB |
| `rubber-duck` | Bath duck | animals | 9.5 × 10 × 10.3 | 516 / 1696 / 4924 | 3 | bob | 1 | 48 KB |
| `pull-elephant` | Pull-along elephant | baby | 16.1 × 18 × 25.1 | 1968 / 4752 / 12520 | 2 | walk | 5 | 93 KB |
| `dino-rex` | Rex the dinosaur | animals | 12.5 × 24 × 29.5 | 1174 / 2688 / 7584 | 3 | roar, breathe | 3 | 75 KB |
| `dino-longneck` | Longneck dinosaur | animals | 31.3 × 26 × 9.4 | 940 / 1962 / 5576 | 2 | graze | — | 49 KB |
| `dino-tri` | Three-horn dinosaur | animals | 31.7 × 16 × 12.3 | 564 / 1216 / 3240 | 2 | nod | 1 | 34 KB |
| `racing-car` | Racing car | vehicles | 12.2 × 8 × 21.4 | 2630 / 5480 / 13896 | 4 | drive | 4 | 101 KB |
| `city-car` | Little city car | vehicles | 7.9 × 7 × 11.2 | 1908 / 4620 / 13084 | 4 | drive | 4 | 71 KB |
| `rc-truck` | Remote-control monster truck | vehicles | 13.8 × 16 × 15.9 | 1936 / 4662 / 11204 | 2 | drive | 4 | 58 KB |
| `dump-truck` | Dump truck | building | 15.3 × 14 × 24.6 | 2088 / 5312 / 15384 | 2 | tip, drive | 5 | 89 KB |
| `excavator` | Excavator | building | 15.9 × 18 × 28.7 | 1908 / 3840 / 11348 | 2 | dig, turn | 2 | 73 KB |
| `cement-mixer` | Cement mixer | building | 10.6 × 13 × 19.6 | 2542 / 5348 / 13820 | 1 | mix, drive | 5 | 73 KB |
| `train-engine` | Wooden train engine | vehicles | 6.4 × 11 × 14.3 | 3012 / 6640 / 17124 | 2 | drive, puff | 6 | 104 KB |
| `train-wagon` | Train wagon with blocks | vehicles | 8.3 × 9 × 13.1 | 1784 / 4294 / 11872 | 1 | drive | 4 | 59 KB |
| `rail-track` | Curved wooden track | vehicles | 7.3 × 1.2 × 9.2 | 324 / 660 / 1788 | 1 | — | — | 36 KB |
| `toy-airplane` | Propeller plane | vehicles | 21.2 × 10 × 19.9 | 1648 / 3984 / 11276 | 2 | fly | 3 | 94 KB |
| `helicopter` | Rescue helicopter | vehicles | 19.4 × 12 × 26.2 | 1804 / 4336 / 13008 | 2 | fly | 1 | 104 KB |
| `sail-boat` | Sail boat | outdoor | 9.1 × 20 × 15.5 | 636 / 1468 / 4260 | 2 | rock | — | 74 KB |
| `submarine` | Yellow submarine | outdoor | 8 × 12 × 15.7 | 1484 / 3318 / 10080 | 2 | dive | 1 | 83 KB |
| `toy-robot` | Bolt the friendly robot | space | 16.5 × 26 × 7.2 | 2548 / 5324 / 16080 | 3 | wave, antenna | 3 | 105 KB |
| `rover-bot` | Rolly the rover bot | space | 14.3 × 14 × 12.4 | 1098 / 2494 / 6816 | 2 | roll | 2 | 52 KB |
| `rocket` | Moon rocket | space | 15 × 30 × 13.3 | 962 / 2038 / 5664 | 2 | launch | — | 60 KB |
| `flying-saucer` | Flying saucer | space | 24.2 × 10 × 24.2 | 956 / 2120 / 5904 | 2 | hover | — | 59 KB |
| `alphabet-block` | Alphabet block | learning | 5 × 5 × 5 | 3296 / 6256 / 16604 | 4 | — | — | 132 KB |
| `number-block` | Counting block | learning | 5 × 5 × 5 | 2472 / 4798 / 12956 | 3 | — | — | 113 KB |
| `wooden-puzzle` | Four-piece wooden puzzle | learning | 8.5 × 3 × 8.4 | 1068 / 2332 / 6588 | 1 | — | 4 | 119 KB |
| `stacking-rings` | Rainbow stacking rings | baby | 15 × 20 × 15 | 842 / 2834 / 7376 | 2 | stack | 6 | 55 KB |
| `activity-cube` | Bead maze activity cube | learning | 21.9 × 30 × 21.6 | 2276 / 3936 / 10316 | 1 | — | — | 104 KB |
| `board-game` | Snakes and ladders style board game | learning | 32.7 × 6 × 32.7 | 2104 / 3224 / 7548 | 1 | roll | 5 | 63 KB |
| `shape-sorter` | Shape sorter box | baby | 34.5 × 16 × 28.2 | 1160 / 3004 / 9276 | 1 | open | 5 | 108 KB |
| `baby-rattle` | Bead rattle | baby | 7.8 × 14 × 2.3 | 444 / 1108 / 3296 | 1 | shake | — | 34 KB |
| `rocking-horse` | Rocking horse | baby | 19.6 × 55 × 59.2 | 2170 / 4186 / 11528 | 2 | rock | — | 112 KB |
| `xylophone` | Rainbow xylophone | music | 24.5 × 7 × 22.3 | 1716 / 3680 / 11284 | 1 | play | 1 | 72 KB |
| `toy-drum` | Marching drum | music | 20.3 × 18 × 20.3 | 672 / 1520 / 3776 | 2 | beat | 2 | 35 KB |
| `toy-guitar` | Little guitar | music | 20.5 × 52 × 6.7 | 948 / 2056 / 5820 | 2 | — | — | 80 KB |
| `spinning-top` | Spinning top | outdoor | 9.5 × 9 × 9.5 | 564 / 1188 / 3096 | 1 | spin | — | 28 KB |
| `dollhouse` | Two-storey dollhouse | pretend | 50.4 × 62 × 32.2 | 2468 / 6494 / 20636 | 2 | open-door, lift-roof | 2 | 146 KB |
| `mini-kitchen` | Play kitchen | pretend | 72.3 × 80 × 35.2 | 1956 / 3914 / 11456 | 2 | open-oven, simmer | 2 | 82 KB |
| `toy-castle` | Knights' castle | pretend | 39 × 40 × 35.2 | 4004 / 10288 / 32100 | 2 | lower-bridge | 1 | 216 KB |
| `gift-box` | Gift box | decor | 13.1 × 16 × 13.1 | 812 / 2110 / 6688 | 4 | open | 1 | 50 KB |
| `ferris-wheel` | Mini Ferris wheel | world | 35.8 × 36 × 14.3 | 3324 / 7072 / 13100 | 1 | turn | 1 | 89 KB |
| `building-brick` | Clicky building brick | building | 3.7 × 2 × 1.9 | 1004 / 2028 / 5132 | 5 | — | — | 34 KB |
| `beach-ball` | Beach ball | outdoor | 39.6 × 40 × 39.6 | 512 / 1200 / 3136 | 1 | roll | — | 30 KB |
| `kick-ball` | Bouncy play ball | outdoor | 22 × 22 × 22 | 410 / 958 / 2624 | 2 | bounce | — | 22 KB |
| `balance-bike` | Balance bike | outdoor | 44.4 × 55 × 107.1 | 1108 / 2024 / 4920 | 2 | ride | 2 | 37 KB |
| `play-slide` | Toddler slide | outdoor | 47.6 × 90 × 153 | 1614 / 3230 / 7858 | 1 | — | — | 78 KB |
| `toy-house` | Little town house | world | 10.1 × 14 × 11.7 | 776 / 2132 / 6860 | 4 | — | — | 51 KB |
| `lollipop-tree` | Round toy tree | world | 8.4 × 12 × 8.3 | 88 / 520 / 1524 | 3 | — | — | 16 KB |
| `pine-tree` | Toy pine tree | world | 9.8 × 16 × 10 | 60 / 90 / 148 | 1 | — | — | 6 KB |
| `cloud` | Puffy cloud | world | 35.6 × 20 × 18.7 | 388 / 1140 / 3572 | 2 | — | — | 29 KB |
| `balloon` | Party balloon | decor | 24.7 × 60 × 24.7 | 268 / 570 / 1292 | 6 | float | — | 14 KB |
| `hot-air-balloon` | Hot-air balloon | world | 18.5 × 30 × 18.5 | 780 / 1196 / 2924 | 1 | — | — | 33 KB |
| `star` | Shiny star | decor | 12.6 × 12 × 3.4 | 236 / 536 / 1496 | 3 | twinkle | — | 27 KB |
| `heart-balloon` | Heart balloon | decor | 33.3 × 55 × 14.2 | 292 / 564 / 1380 | 2 | float | — | 25 KB |
| `bunting` | Party bunting | decor | 101.4 × 20 × 0.6 | 412 / 648 / 1056 | 1 | — | — | 23 KB |
| `lamp-post` | Toy street lamp | world | 3.7 × 18 × 3.7 | 184 / 348 / 848 | 2 | — | — | 10 KB |
| `shop-awning` | Toy shop front | decor | 27.4 × 26 × 23.7 | 1728 / 4364 / 14008 | 1 | — | — | 69 KB |
