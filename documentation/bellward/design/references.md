# What we learned from Final Fantasy XI

[Design book](README.md) · [Field design](fields.md) · [Battle](battle.md)

The useful reference is how a journey feels and how a small group learns to survive it. The sources below span different eras. Developer interviews describe intentions and historical constraints. Official guides describe systems. Community references are observations about play. Bellward's numbers, places, cast, imagery and progression are its own. Each decision has a playtest to check whether it works for this group.

## Travel and place

| Evidence | Bellward decision | Evaluate in play |
| --- | --- | --- |
| [Koichi Ishii on travel and the early world](https://we-are-vanadiel.finalfantasyxi.com/post/?id=538&lang=en) describes distance, local stops and different viewpoints as part of travelling. | Plan a distinct approach, a reason to linger and a changed return journey. Ferry decks show country the footpath could never reveal. | Ask a player to describe the route home without the map. |
| [The map team on a city seen from afar](https://we-are-vanadiel.finalfantasyxi.com/post/?id=724&lang=en) describes how a location too large to build in full became a view from another field. The interview also discusses unusual traversal. | Show distant works of engineering in the correct direction. Keep a record of which face players saw. Later build a local version with the same outline. Each region gets one signature way to travel. | Compare the ridge view and the eventual approach. A player should recognize the structure. |
| [Ryosuke Aiba on the feeling of presence](https://we-are-vanadiel.finalfantasyxi.com/post/?id=569&lang=en) describes colour, texture, wind, small discoveries and reuse under memory limits. | Use region-specific light, working tools, changed vegetation, wind and wildlife. Vary arrangements of a compact kit. Let a billowing sail tell the player which way the wind blows. | Cover the location name. Identify the place and what its inhabitants do. |
| [The Adoulin team on planning from a theme](https://we-are-vanadiel.finalfantasyxi.com/post/?id=759&lang=en) connected map design, local needs and player activities. | Choose one problem for a region before adding tasks. In Ossa, a tide covers the evidence, controls the crossings and changes the workday. | Remove the place names from a quest. Could it still only happen here? |
| [Official travel and commerce guide](https://www.playonline.com/ff11us/guide/system/other.html) connects transportation with settlement services. | A shortcut should have an operator, visible infrastructure and a reason to exist. Cap ferry waiting and support late arrivals. | Measure the first visit and the tenth. The first should be a discovery, the tenth a choice. |

## Tension in an ordinary field

- The [developer discussion of the stakes of defeat](https://we-are-vanadiel.finalfantasyxi.com/post/?id=543&lang=en) links danger with the value of allies. Bellward puts a route, a rescue opportunity and the current attempt at risk. Keep learned job levels and unique rewards. Test whether players still scout before committing.
- The community [monster classification](https://ffxi.gamerescape.com/wiki/Monster_Classification) and [aggression notes](https://ffxi.gamerescape.com/wiki/Sight) distinguish passive creatures, detection by different senses and responses to other creatures. Separate perception, assistance and threat. The player can learn to slip behind a watcher, quiet their steps near a listener or wait for a pack to separate.
- The community [description of Check](https://ffxi.gamerescape.com/wiki/Decent_Challenge) shows how judging an opponent can be an action in its own right. Expose a danger estimate, current attention and a short behavioural observation on a selected creature. Avoid reducing all route decisions to reading a level number.
- The [official clarification on claiming and enmity](https://www.playonline.com/pcd2/topics/ff11us/detail/432/detail.html) distinguishes who owns a fight from whom a monster attacks. Bellward has one company. Eliminate ownership races. Keep a separate threat decision so a guardian can protect the archer even though the archer opened the fight.

## Jobs, battle and company

| Evidence | Choice for this game |
| --- | --- |
| [Character and job system](https://www.playonline.com/ff11eu/guide/system/) and [official jobs list](https://www.playonline.com/ff11us/intro/about/job01.html) describe changing jobs, combining specialties and finding new jobs through quests. | Start with six callings and one character. Unlock mentors through the work of a place. A limited supporting technique brings an old job into a new one while keeping the defining moves exclusive. |
| [Battle system](https://www.playonline.com/ff11eu/guide/system/battle.html) and [an explanation of linked weapon and magic attacks](https://www.playonline.com/ff11us/guide/development/vt/extra/02-3.html) connect weapon choice, accrued effort and timing. | Give the player time between automatic swings to anticipate the next move. Prototype a generous two-person window. In later tiers give the finisher a choice between control and damage, with a short opportunity for a third player. |
| [Hiromichi Tanaka and Akihiko Matsui on battle movement](https://we-are-vanadiel.finalfantasyxi.com/post/?id=115&lang=en) discuss separating upper and lower body motion so attacking and moving can coexist. | Keep movement responsive during strikes and hit reactions. The server resolves reach. A pose must never move the simulation or hold a retreat hostage. |
| [Official party and alliance guide](https://www.playonline.com/ff11eu/guide/system/comm.html) describes groups of six and larger alliances. | Bellward has one automatic company of eight. Design large encounters for two to four decisions happening at once. Give extra friends backup duties, skip duties that require a second formation and never require an exact roster. |
| [The original Level Sync announcement](https://www.playonline.com/pcd2/topics/ff11eu/detail/3600/detail.html) addressed friends drifting apart in level and scaling their gear. | Prototype voluntary mentoring at a camp after independent jobs work. Apply it only to volunteers and only downward. The high pass must still be deadly for a new character. |

## Local lives and work

The [official quest, mission and conquest overview](https://www.playonline.com/ff11us/guide/system/quests.html) distinguishes private requests from responsibilities to a region. Use three scales of consequence. An NPC remembers your favour. A chapter changes what you understand about the bells. A repaired route benefits the whole company. With eight people, a territorial popularity contest would add bookkeeping.

The [official synthesis guide](https://www.playonline.com/ff11eu/guide/system/item.html) uses material properties to connect ingredients and transformations. Bellward uses recognizable methods such as tanning, winding and tempering. A workshop explains the method. An item tells you where its missing part lives. The [field gathering article](https://www.playonline.com/ff11us/guide/development/vt/25/02-3.html) also suggests a useful test for carrying equipment. A player should plan an outing without repeatedly returning home to empty a bag.

## What to observe in a comparison session

Take notes on pacing, information and player decisions. Do not import any maps, dialogue, models, icons, music or extracted data. Start from a settlement, choose a route, approach a neutral creature and a watcher, fight one creature with a partner and retreat. Record what the player could infer before using a menu, how long they could look around between actions, when and why they called for help, and which repeated tasks took time without changing the decision. Compare the same questions in Bellward. A difference is useful when it gives a small group more time for exploration.
