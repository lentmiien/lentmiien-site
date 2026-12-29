# Gardens and the expedition kitchen

## Growing a crop

Hand craft two garden beds from two dirt and two plant fiber. Pick a sunberry bush with E or mine leaves to gather a garden seed and a specialty seed. An ordinary garden seed grows golden roots or grain depending on the bed position. Select a specialty seed in the hotbar to choose exactly what to grow. Press **E** on an empty bed to plant.

| New crop | Growth time | Try it in |
| --- | ---: | --- |
| Tide mint | 75 s | Sunberry mint tea, minted pea salad |
| Spark pepper | 95 s | Fire-roasted maize, pepper-crusted bream |
| Dusk tomato | 115 s | Dusk salsa, harvest hotpot |
| Sun maize | 135 s | Sun maize griddlecakes, mint and smelt fritters |
| Honey squash | 150 s | Hearth squash wedges, bean-stuffed squash |

Water once with **E** while holding the watering can to save up to 40 seconds. The timer advances while anyone is aboard. A sprout grows taller, then develops colorful produce when ready. Harvest with **E** for three portions and two seeds. If your pack is full the crop stays ready. Plant inside your home pennant’s claim to reserve the harvest, or grow a shared patch outside it.

At camp level 2 a Garden bed also attracts [Tansy the gardener](homestead.md). Her basket fills on a separate real-time clock without touching your crops.

## Choosing a meal

Open **Craft → Kitchen** and search for an ingredient. Each dish lists its food value, health recovery and any protection against cold. A stone hearth handles simple roasts and tea. The island galley adds salads, salsa and griddlecakes. The enamel range cooker handles every kitchen recipe, including the stuffed squash and three-serving hotpot. Stand within seven blocks of the station.

The two Solstice fish dishes each give 320 seconds of warmth. Cast a fishing rod in the Apricot Caldera for coal bream, then gather spark peppers and dusk tomatoes. In the Winter Archive, pair glass smelt with sun maize and tide mint. Natural candle leaves sometimes drop spark pepper seeds when mined. Hoarfrost needles can yield tide mint seeds.

The [Afterglow](afterglow.md) charts bring two more fish to the range cooker. Try the rivers below the Brass Aerie for gilt sailfin. Add two grain and two sun maize to make two golden sailfin pies. Each restores 24 health and gives 320 seconds of warmth. In the Inksea Labyrinth, cast into a canal for an Inkwell puffer. Combine it with two dusk tomatoes and two tide mint for two servings of violet chowder. Each restores 30 health and gives 260 seconds of warmth. Windswept needles can yield maize seeds and watercolour leaves can yield tomato seeds.

[Orrery cooking](orrery.md#fishing-and-cooking) adds eight four-serving meals to the Enamel range cooker. Bring a specialty fish and two portions of its matching crop. Each serving restores 35 Life and 100 food and grants 320 seconds of warmth.

## Access and saves

Gardens, cooking and the Skylark anklet use the logged-in game and the existing `emberwake.world.play` grant for user, family and admin accounts. There are no machine principals or admin overrides. The crew shares beds and timers. A home claim limits tending to its owner. Each sailor owns their private inventory, accessory slots, food and warmth. Existing voyage commands require an authenticated session, matching origin and session CSRF check. The server decides the targeted bed, seed, harvest time, ingredients, rewards and movement. Existing rate and payload limits apply, with 512 planted beds per map, 20 batches per craft and an 8 MiB checkpoint.

The private, no-store client renders local icons, text nodes and WebGL crops. No public entry point, new uploads, outbound calls, analytics, secrets or edge changes. Existing room logging covers operational failures without recording personal content. The checkpoint retains the same crop and inventory fields for the lifetime of the world. Roll back with a backup taken before new crop or recipe IDs were saved. Tests cover unavailable equipment and stations, forged claims, full packs, shared beds and checkpoint validation.
