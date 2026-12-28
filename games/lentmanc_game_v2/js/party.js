// Record the path Aren actually used. Followers can walk the same narrow
// bridges and turn through gates without planning their own path every frame.
export function party(scene, makeActor, field, hero, facts) {
  const members = [];
  const trail = [];
  let length = 0;
  const lead = hero.root.position;
  function join(name, side) {
    const actor = makeActor(name, field.zone);
    scene.add(actor.root);
    actor.root.rotation.y = Math.PI;
    members.push({ actor, side });
  }
  const localBram = field.sites.some((site) => site.kind === 'bram');
  if (facts.bram && !localBram) join('bram', -1);
  if (facts.crew && field.zone !== 'green') join('mira', 1);

  function place() {
    if (trail.length) return;
    trail.push(lead.clone());
    for (const { actor, side } of members) {
      const x = lead.x + side * 1.8,
        z = lead.z + 0.6;
      if (field.free(x, z)) actor.root.position.set(x, AdventureField.terrain(field.zone, x, z), z);
      else actor.root.position.copy(lead);
    }
  }
  function follow(dt, camera, speaker, focus) {
    if (!members.length) return;
    const distance = lead.distanceTo(trail.at(-1));
    if (distance > 0.14) {
      trail.push(lead.clone());
      length += distance;
      while (length > 3.5 && trail.length > 1) {
        const first = trail.shift();
        length -= first.distanceTo(trail[0]);
      }
    }
    for (const { actor, side } of members) {
      let anchor = trail.at(-1);
      let remaining = side < 0 ? 1.35 : 2.48;
      for (let i = trail.length - 2; i >= 0 && remaining > 0; i--) {
        remaining -= anchor.distanceTo(trail[i]);
        anchor = trail[i];
      }
      const pos = actor.root.position;
      const direction = Math.atan2(lead.x - anchor.x, lead.z - anchor.z);
      let x = anchor.x - side * 1.36 * Math.cos(direction),
        z = anchor.z + side * 1.36 * Math.sin(direction);
      if (trail.length === 1) {
        x = pos.x;
        z = pos.z;
      }
      if (!field.free(x, z) || !field.visible(anchor.x, anchor.z, x, z, 0)) {
        x = anchor.x;
        z = anchor.z;
      }
      const delta = Math.hypot(x - pos.x, z - pos.z);
      const move = delta > 0.23 && !focus;
      const angle = move ? Math.atan2(x - pos.x, z - pos.z) : Math.atan2(lead.x - pos.x, lead.z - pos.z);
      if (move) {
        const step = Math.min(delta, dt * Math.min(6.2, 2 + delta * 2.8));
        const nx = pos.x + Math.sin(angle) * step,
          nz = pos.z + Math.cos(angle) * step;
        if (field.free(nx, nz)) pos.set(nx, AdventureField.terrain(field.zone, nx, nz), nz);
        else if (delta > 3.5) pos.copy(anchor);
      }
      const turn = angle - actor.root.rotation.y;
      actor.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 6);
      const depth = pos.clone();
      depth.y += 1;
      depth.project(camera);
      // Don't cover a conversation or the player when the camera swings behind the party.
      actor.root.visible =
        pos.distanceTo(lead) > 0.73 &&
        !(camera.position.distanceTo(pos) < 4.3 && Math.abs(depth.x) < 0.42) &&
        (!focus || actor.name === speaker || Math.abs(depth.x) > 0.55);
      actor.update(
        dt,
        speaker === actor.name
          ? 'Idle_Talking_Loop'
          : move
            ? delta > 0.8
              ? 'Jog_Fwd_Loop'
              : 'Walk_Loop'
            : 'Idle_Loop'
      );
    }
  }
  return { place, follow };
}
