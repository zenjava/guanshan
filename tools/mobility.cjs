const assert = require('assert/strict'),
  fs = require('fs');
module.exports = async function ({ page, go, state, click, shot, advance, baseline }) {
  await page.setViewportSize({ width: 900, height: 580 });
  await go('person');
  await go('arena-16');
  await advance(0.4);
  const play = async (steps) =>
    page.evaluate(
      (steps) =>
        new Promise((ok) => {
          const k = window.villageStatus,
            rows = [];
          let idx = -1,
            start = 0,
            prev = [];
          const key = (c, down) =>
            window.dispatchEvent(
              new KeyboardEvent(down ? 'keydown' : 'keyup', {
                key: c === 'Space' ? ' ' : c.slice(-1).toLowerCase(),
                code: c,
                bubbles: true,
                cancelable: true,
              }),
            );
          function next(t) {
            idx++;
            start = t;
            const keys = steps[idx]?.[2] || [];
            for (const c of prev) if (!keys.includes(c)) key(c, false);
            for (const c of keys) if (!prev.includes(c)) key(c, true);
            prev = keys;
            if (steps[idx]?.[3]) document.querySelector(steps[idx][3]).click();
          }
          function frame() {
            const p = k(),
              v = p.speed,
              d = p.duel;
            if (idx < 0) next(p.time);
            else {
              const rad = p.viewYaw,
                a = -v.x * Math.cos(rad) + v.z * Math.sin(rad);
              rows.push({
                label: steps[idx][0],
                t: p.time - start,
                x: p.character.x,
                z: p.character.z,
                v: Math.hypot(v.x, v.z),
                lat: a,
                angle: p.heading - rad,
                aim: p.gear.aiming,
                run: p.running,
                shots: d.fire,
                hp: d.hp,
                age: d.age,
                active: d.active,
              });
              if (p.time - start >= steps[idx][1] - 0.001) next(p.time);
            }
            if (idx >= steps.length) ok(rows);
            else requestAnimationFrame(frame);
          }
          frame();
        }),
      steps,
    );
  const track = await play([
    ['right', 0.6, ['KeyD']],
    ['left', 0.8, ['KeyA']],
    ['stop', 0.5, []],
    ['run', 0.53, ['Space', 'KeyD']],
    ['shoot', 0.68, ['Space', 'KeyD'], '#gear-aim'],
    ['reset', 0.63, []],
  ]);
  await go('arena-16');
  await advance(0.28);
  await click('#gear-aim');
  await advance(0.4);
  track.push(
    ...(await play([
      ['ads', 0.62, ['KeyA']],
      ['adsRev', 0.68, ['KeyD']],
      ['adsStop', 0.47, []],
    ])),
  );
  await go('arena-16');
  await advance(0.45);
  track.push(
    ...(await play([
      ['diagonal', 0.58, ['KeyW', 'KeyD']],
      ['turn', 0.61, ['KeyA', 'KeyW']],
      ['release', 0.32, []],
    ])),
  );
  const label = baseline ? 'before' : 'after';
  const pick = (s) => track.filter((p) => p.label === s);
  fs.mkdirSync('checks/arena', { recursive: true });
  fs.writeFileSync('checks/arena/' + label + '.json', JSON.stringify(track, null, 2));
  for (const l of new Set(track.map((p) => p.label))) {
    const r = pick(l),
      top = r.at(-1);
    const first = (fn) => r.find(fn)?.t.toFixed(3);
    console.log(
      l,
      'end',
      top.v.toFixed(2),
      '90%',
      first((p) => p.v >= top.v * 0.9 && (l !== 'left' || p.lat < 0)),
      'zero',
      first((p) => p.v < 0.01),
      'rev',
      first((p) => p.lat < 0),
      'aim',
      top.aim,
      'yaw',
      (top.angle * 57.3).toFixed(2),
    );
  }
  const stop = pick('stop').at(-1);
  console.log(
    'brake distance',
    Math.hypot(stop.x - pick('left').at(-1).x, stop.z - pick('left').at(-1).z).toFixed(3),
  );
  if (!baseline) {
    assert(pick('right').at(-1).v > 4.35);
    assert(pick('ads').at(-1).v > 3);
    assert(pick('left').find((p) => p.lat < 0).t < 0.145);
    assert(pick('stop').find((p) => p.v < 0.01).t < 0.21);
    assert(pick('shoot').at(-1).aim);
    assert(pick('diagonal').at(-1).v < 5.4);
    assert(Math.abs(pick('right').at(-1).angle) < 0.01);
  }
  await go('arena-16');
  await advance(0.45);
  const roam = await play(Array.from({ length: 16 }, (_, i) => ['evade', 0.76, [i % 2 ? 'KeyA' : 'KeyD']]));
  const a = roam.at(-1);
  console.log('evade', a.age.toFixed(2), a.hp, a.shots);
  await go('arena-16');
  await advance(0.45);
  const wait = await play([['still', 12.16, []]]),
    b = wait.at(-1);
  console.log('still', b.age.toFixed(2), b.hp, b.shots);
  fs.writeFileSync('checks/arena/' + label + '-health.json', JSON.stringify({ roam, wait }));
  if (!baseline) {
    assert(a.hp > b.hp);
    assert(b.hp < 100);
    assert(b.active);
  }
  await click('#arena-leave');
  await advance(0.4);
  const walk = await play([['walk', 0.69, ['KeyD']]]);
  const w = walk.at(-1);
  console.log('village', w.v, w.active);
  assert(!w.active && w.v < 1.6 && w.v > 1.4);
};
