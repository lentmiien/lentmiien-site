# The online world and its saves

[Design book](README.md) · [Security contract](../security.md) · [Current implementation](../expansion-development.md)

The signed-in playtest is open from Games. It runs in one process, uses bounded HTTP commands and has no durable saves. The following roster, transport and recovery work describes the next release. New network features must follow the [security framework](../../security-framework.md) and update the contract before implementation.

## The unit of play

One friends' world, one automatically assembled company and at most eight concurrent characters. The server owns a character by immutable account ID. A short party number identifies the actor to others. A character may leave and return without depending on a leader, a host player's browser or any other particular member. Characters may also choose the same name. A [room name](../README.md#pack-and-personal-room) is optional, bounded display text. Keep the number even when a name is present. Never use a name to identify a target, loot claim, permission or owner.

The signed-in playtest admits all accounts with the play capability to one company. For the durable release choose a membership roster. The play capability lets a site account reach the feature. Roster membership grants entry to this world. Neither implies the other. If reducing the party limit or changing membership, preserve the excluded save privately until a documented retention decision. No implicit administrator read access to packs, diaries or play history. Separate any future operations capability from play.

The signed-in [playtest desk](../security.md) additionally requires `bellward.playtest.manage` for its page, scripts and operations. It sees active public names, combat stats and a temporary visit reference from this process only. Only the current job’s level can be raised. A mismatched visit, job or starting level fails. The desk cannot join or pause a fight or refresh anyone’s seat. Remove or explicitly redesign level changes before adding durable characters.

A personal room is a private field. Only the owner receives its contents, position and effects. Keep the owner on the company roster by number, optional name, job, level, HP and area. Personal loadouts and action sets are visible only to their owner. Visible gear travels separately with appearances in shared fields.

Before persistence, plan absolute UTC times for [extra-space items](loot.md#when-both-inventories-are-full), pending lots and individual spawns. On recovery resolve outstanding lots in deadline order, expire each unit using its original award time, and issue a new life identifier for a ready spawn. A restore must never extend an old deadline or deliver the same drop twice.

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

Choose stable keys before shipping. A sample shape follows. Values are deliberately illustrative. Schema names here do not register any database models.

```text
World     worldId, schemaVersion, contentVersion, revision, writerLease, accessMode
Roster    worldId, immutableAccountId, aliasSlot, active, joinedAt
Character worldId, immutableAccountId, revision, activeJob, xpByJob, fieldId,
          safePosition, returnSiteId, vitals, equippedByJob, stackCounts,
          personalDiscoveries, questFacts, claimedReceipts, cooldownEnds
Region    worldId, fieldId, revision, structures, sharedProjects, exceptionalTimers
Drop      worldId, dropId, itemId, sourceLife, eligibleOwnerIds, decisions, deadline, settledReceipt
Receipt   worldId, immutableAccountId, operationId, revision, resultKind, expiresAt
```

- Unique indexes for world plus account, world plus field, and the operation tuple. Use owner and membership in the database predicate and revision compare-and-set. A server-derived world ID is never sufficient alone.
- Keep permanent quest grants in the character's bounded receipt set. Short-lived retry receipts can expire after the retry horizon. A personal transaction should consume ingredients, add the output and record its result together. A shared project with multiple owners needs an atomic protocol or a recoverable ledger before enabling it.
- Validate data before accepting a checkpoint. Check job and item catalogs, safe integers, positive counts, slot compatibility, known flags, capped array lengths, field bounds and free standing space. Recover an invalid position at the last safe location. Quarantine a corrupt save instead of overwriting it with defaults.
- Durable grants and crafting need confirmation before publication. Movement may checkpoint on a short interval and on a safe transition. Do not write a database record per animation frame. Store each deadline as an absolute timestamp. Do not store routine animal transforms unless a specific quest requires them.
- Start one writer under a lease with a generation value. Fence old writes on lease loss, pause commands on storage failure, show a recoverable status and report an actionable error through the shared logger. Targets for recovery are zero acknowledged transaction loss and at most one movement checkpoint of position loss.
- Before shipping, define an owner-approved restore procedure, backup location outside public directories, access restrictions, retention period and deletion process. Do not copy personal saves into fixture tests.

## Expansion and failure rehearsals

| Scenario | Required behaviour |
| --- | --- |
| Two sessions issue the same craft | One economic mutation. Both see the settled receipt or an explicit controller change. |
| Crash after a kill but before its reply | Reconnect resolves the awarded revision or replays the operation once. No duplicate progression. |
| A party splits three ways | One roster. Each field has its own authority, visible actors and bounded work. |
| Role or membership revoked with an open browser | Later commands and snapshots stop. A stale room subscription cannot expose other players. |
| Content update moves a cliff over a player | Resolve a known safe position and keep the rest of the character unchanged. |
| An item or quest key is renamed | Explicit versioned mapping with an old-save fixture, dry run, audit of counts and rollback point. |
| Shutdown while players are active | Close admissions, quiesce commands, persist acknowledged state, release writer and let the application finish shutdown. |
| Database unavailable on restart | Stay in maintenance. Avoid creating an empty replacement world. Log the failing operation without payloads. |

Measure with synthetic principals first. Exercise real login only in a deliberate staging session. Keep the isolated preview loopback-only and independent of production databases, secrets, workers, analytics and public game routing.
