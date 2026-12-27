# The online world and its saves

[Design book](README.md) · [Security contract](../security.md) · [Current implementation](../expansion-development.md)

The signed-in playtest is open from Games. It runs in one process, uses bounded HTTP commands and saves to the site’s MongoDB. An explicit roster and the alternative transport below remain proposals. New network features must follow the [security framework](../../security-framework.md) and update the contract before implementation.

## The unit of play

One friends' world, one automatically assembled company and at most eight concurrent characters. The server owns a character by immutable account ID. A short party number identifies the actor to others. A character may leave and return without depending on a leader, a host player's browser or any other particular member. Characters may also choose the same name. A [room name](../README.md#pack-and-personal-room) is optional, bounded display text. Keep the number even when a name is present. Never use a name to identify a target, loot claim, permission or owner.

The signed-in playtest admits all accounts with the play capability to one company. For the durable release choose a membership roster. The play capability lets a site account reach the feature. Roster membership grants entry to this world. Neither implies the other. If reducing the party limit or changing membership, preserve the excluded save privately until a documented retention decision. Keep packs, diaries and play history private. Administration requires separate capabilities.

The [playtest desk](../security.md) requires `bellward.playtest.manage` in addition to play. It lists all saved couriers with a self indicator, alias, number, area, level, combat stats, balance and online status. Its edit reference is private to the desk. Rejoin, recovery or an edit invalidates a stale form. The server checks the current job and level too. Level changes use normal progression and grants respect equipment uniqueness. Restarting a character and pausing the world have additional capabilities. The desk uses no seat.

A personal room is a private field. Only the owner receives its contents, position, home settlement and effects. Keep the owner on the company roster by number, optional name, job, level, HP and area. Personal loadouts and action sets are visible only to their owner. Visible gear travels separately with appearances in shared fields. Entering the inn binds defeat recovery to that settlement. Keep one room and one chest per courier.

The absolute deadlines for [extra-space items](loot.md#when-both-inventories-are-full), pending lots and individual spawns continue during maintenance. After an absence, resolve overdue lots and expire units against their original times before accepting new actions. A defeated enemy stays absent until the original deadline. Recovery gives live encounters fresh targets by advancing their life IDs and clearing combat.

### What can cross the wire

| Owner | Allowed input or projection | Keep private |
| --- | --- | --- |
| Own character | Movement intent, legal verb, bounded current target or site choice. Receive validated pose, stats, inventory, cooldowns, story and result. | Account ID, session credentials and storage internals never belong in a game packet |
| Nearby player | Number, optional name, outward job and equipment appearance, HP and MP with maxima, pose, emote or action timing | Bag, evidence, currency, route book, rewards and preferences |
| Other area | Number, optional name, job, level, HP and area for the company list | MP, stat limits, detailed combat, enemies, messages and precise whereabouts unless intentionally shared |
| Residents and foes | Current local field, stable spawn key, motion, health, attention and observable cue | Future patrol plans, drop rolls and other players' quest outcomes |
| One battle drop | Item, source, timer, recorded choices and result, only for the set present at that defeat | Other fights, account IDs and inventories |
| Region | Public scenery and mechanics, accessible shared changes and visible local state | Unclaimed rewards, unpublished story state and private markers |

Animation cannot assert position, hits or damage. The server rechecks field, instance, reach, cooldown, cost and eligibility on every action. A stale selection cannot follow a player across a transition. Never accept an arbitrary room, owner or member list.

## Clock and replication

Begin by measuring the existing single-process protocol with eight real sessions. It revalidates the principal and capability for each HTTP command. Polling is useful for a small prototype. Estimate the cost of session lookup, role evaluation, JSON, network transit and capture of idle inputs before changing transports.

The [first timing measurements](../verification.md#eight-sessions-on-the-same-road) show why the time in flight counts. Keep the single writer through the next friends’ test. Before switching transports, measure actual round trips, the 95th percentile interval between changes of heading, movement lost above the 250 ms cap, delayed decisions and how often players receive pace refusals. Reproduce a missed input against a recorded timing pattern on the isolated fixture without retaining session IDs, account names or request bodies. The [split-party check](../../../tests/browser/bellward/expedition.cjs) gives a baseline for membership across overlapping kills.

### If network latency disrupts play

1. A short-lived admission grant is bound to the current authenticated session, account and membership. Verify origin, CSRF and a fresh principal during an upgrade. Recheck events, session expiry, two-factor state and revocation. Disconnect a revoked connection and stop all room output promptly. Keep only one controlling connection for an account. A replacement must not duplicate loot.
2. One authoritative simulation writer steps occupied fields at a fixed cadence. Begin testing at 10 Hz motion and 4 Hz decisions. Use monotonic elapsed time in process, bounded catch-up and explicit UTC deadlines for persistent timers. Idle fields sleep. An empty area never simulates a day of missed attacks on re-entry.
3. Send bounded, numbered movement intents with a last acknowledged sequence. Coalesce redundant held input. Distinguish one-shot commands with unique operation IDs. Accept at most a small bounded window and reject a replay outside it. Send a baseline on arrival and after a gap. Send field-local changes between baselines.
4. Interpolate other people a short time behind the latest snapshot. Predict only the local walk using shared collision data. Reconcile by replaying unacknowledged movement. Smooth short error, snap on a real arrival or defeat. Never predict a reward, completed cast or unlock as permanent.
5. Use an ordered transition. Stop accepting old field actions, remove local threats and target, choose a safe destination pose, publish to the new audience and acknowledge a full arrival. Movement held across an edge must not bounce the connection back.
6. When the controlling connection disappears, zero input and stop initiating attacks. Give a bounded reconnect window. Keep no invulnerable body that can pull enemies for a friend. Once a character leaves eligibility, they receive no new credit. Their existing [loot claims](loot.md) keep their own absolute deadlines.

Do not mix the later protocol and the existing POST endpoint as two simultaneous command writers. Choose a cutover with a rollback switch while the site is closed. Treat a Socket.IO room as an output optimization. Membership and individual object scope must still be checked on each event.

## Persistence design

### Signed-in playtest · version 1

[Company](../../../services/bellward/company.js) owns the authoritative [World](../../../services/bellward/world.js). Every read and mutation joins a bounded serial queue. The [repository](../../../services/bellward/repository.js) uses one MongoDB document with a fixed server-selected ID. A revision comparison and 30-second writer lease fence competing processes. Writes require majority acknowledgement. Cold reads neither create the document nor claim the lease. A pause commits the closed flag, changes the catalog generation and releases the writer in the same update as the game data.

| Record | Saved facts | On recovery |
| --- | --- | --- |
| Company | Schema version, revision, writer lease, save time, maintenance flag and admission generation | No active seats. Old pages from before maintenance must reload. |
| Character | Immutable owner key, number, alias, appearance, position, home, vitals, jobs, outfits, shortcuts, marks, pack, chest, extra-space deadlines, quest facts, node and ability timers | Restore the same courier. A blocked position falls back to the private room. Clear targets, animation cues, offers and edit references. |
| Loot | Lot counter, UUIDs, sources, owners, choices, deadlines and the last eight receipts per participant | Rebind owners to the new objects. Record settlement, removal and the winning item in one write. |
| Wildlife | Field, spawn index, species, life, absolute respawn time, pending rare replacement, next eligible rare appearance and optional wounds with a recovery deadline | Keep existing deadlines, including elapsed recovery. Start new spawns from the catalog. Active fights end and living actors return to their home circuits. |

The [codec](../../../services/bellward/checkpoint.js) explicitly selects durable fields. It validates the serialized state before saving and on recovery. Incompatible jobs, equipment, skills, counts, quest steps, mismatched spawns, broken loot references and unknown versions stop the world. The payload limit is 12 MiB. Keep 64 characters and eight active players until the storage layout and work bounds are reviewed.

Timed effects belong to the owner. Keep their strengths and absolute deadlines across a save, including the next poison tick. Expired effects do nothing and offline time costs no accumulated poison damage.

First joins, actions, crossings, defeats, loot settlements and administrator edits wait for a save. Ordinary movement and vitals share a five-second checkpoint, including a trailing write after the last poll. Graceful shutdown drains the queue and saves before releasing ownership. A storage error discards the uncertain in-memory simulation, stops requests with HTTP 503 and logs a diagnostic. After a short delay the next request reads the durable revision. Never automatically repeat an uncertain command. The client reads a neutral snapshot. Check the desk again after a failed pause before deploying.

A [paused ZIP](../README.md#back-up-or-restore-a-company) holds the exact committed payload, schema version and fixed world identity. The desk refreshes the saved revision before export and restore. Restore validates the entire archive, including blocked positions, the complete spawn list and lot ownership, before issuing one majority write against the observed revision. Keep the destination paused, release the lease, advance its revision and issue fresh admission and edit references. A stale upload cannot replace a more recent edit. The first subsequent simulation uses the original absolute deadlines. See the [access and retention contract](../security.md#maintenance-backups).

Follow the [deployment and recovery steps](../expansion-development.md#deploy-pause-and-recover). Before adding new content, keep stable catalog IDs or include an explicit mapping, review counts under a dry run on synthetic saves and keep a rollback point. A future network retry protocol needs operation IDs, a bounded replay window and durable receipts beyond the existing one-time flags, market tickets and lot results. A larger roster or shared player trades need an atomic design if the world is split across documents.

## Expansion and failure rehearsals

| Scenario | Required behaviour |
| --- | --- |
| Future controller change or retried craft | A repeated operation ID must lead to one economic mutation. Today each intentional craft consumes a separate set of ingredients. |
| Crash after a kill but before its reply | Reconnect reads the last committed revision. No duplicate progression. |
| A party splits three ways | One roster. Each field has its own authority, visible actors and bounded work. |
| Role or membership revoked with an open browser | Later commands and snapshots stop. A stale room subscription cannot expose other players. |
| Content update moves a cliff over a player | Resolve a known safe position and keep the rest of the character unchanged. |
| An item or quest key is renamed | Explicit versioned mapping with an old-save fixture, dry run, audit of counts and rollback point. |
| Shutdown while players are active | Close admissions, quiesce commands, persist acknowledged state, release writer and let the application finish shutdown. |
| Database unavailable on restart | Stay in maintenance. Avoid creating an empty replacement world. Log the failing operation without payloads. |

Measure with synthetic principals first. Exercise real login only in a deliberate staging session. Keep the isolated preview loopback-only and independent of production databases, secrets, workers, analytics and public game routing.
