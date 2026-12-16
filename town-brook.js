import {drawDog} from './town-dogs.js?v=release10';

// Three little found-object adventures. Every scene is painted at native pixel
// size; progress only follows an intentional gesture or one assistance step.
const near = (x, y, p, radius = 23) => Math.hypot(x - p.x, y - p.y) <= radius;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function make(index, {state = {}, side = 0, signal = () => {}, quiet = false} = {}) {
  if (![0, 1, 2].includes(index)) throw new RangeError('Brook scene index');
  side = side === 1 ? 1 : 0;
  const pet = {...(state.life?.pet || {breed: 'hana'}), crown: state.life?.crown};
  let t = 0, n = 0, held = null, flash = 0;
  let wrong = false, catchUp = 0, lastBeat = -1;
  const mirror = x => side ? 224 - x : x;
  const rocks = [{x: 92, y: 76}, {x: 127, y: 105}, {x: 96, y: 136}].map((p, i) => ({
    ...p, x: mirror(p.x), homeX: mirror(p.x), homeY: p.y,
    tx: mirror(i === 1 ? 180 : 43), done: false,
  }));
  const knots = [
    {x: 70, y: 86, dx: 1, dy: 0},
    {x: 151, y: 83, dx: 0, dy: 1},
    {x: 150, y: 135, dx: -1, dy: 0},
    {x: 80, y: 135, dx: 0, dy: 1},
  ].map(p => ({...p, x: mirror(p.x), dx: side ? -p.dx : p.dx}));
  const total = index === 0 ? 3 : 4;
  const beat = () => t % 1.6 < .72;
  const advance = () => {
    if (n >= total) return;
    n++;
    flash = .7;
    wrong = false;
    signal(n === total ? 'found' : index === 0 ? 'paw' : index === 1 ? 'bark' : 'brush');
  };

  function input(type, x, y) {
    if (type === 'help') {
      held = null;
      if (index === 0) {
        const rock = rocks.find(rock => !rock.done);
        if (rock) {
          rock.done = true;
          rock.x = rock.tx;
          advance();
        }
      } else advance();
      return;
    }
    if (n === total) return;
    if (type === 'cancel') {
      if (index === 0 && held) {
        held.r.x = held.r.homeX;
        held.r.y = held.r.homeY;
      }
      held = null;
      return;
    }
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (type === 'down') {
      if (held) return;
      wrong = false;
      if (index === 0) {
        const rock = rocks.find(rock => !rock.done && near(x, y, rock));
        if (rock) {
          held = {r: rock, dx: x - rock.x, dy: y - rock.y};
          signal('paw');
        } else wrong = true;
      }
      if (index === 1) {
        held = {};
        if (near(x, y, {x: mirror(139), y: 99}, 42)) {
          const cycle = Math.floor(t / 1.6);
          if (beat() && cycle !== lastBeat) {
            lastBeat = cycle;
            advance();
          } else {
            wrong = true;
            signal('paw');
          }
        } else wrong = true;
      }
      if (index === 2) {
        const point = knots[n];
        if (near(x, y, point, 26)) {
          held = {x, y, px: x, py: y};
          signal('pick');
        } else wrong = true;
      }
    }
    if (type === 'move' && held) {
      if (index === 0) {
        held.r.x = clamp(x - held.dx, 10, 214);
        held.r.y = clamp(y - held.dy, 35, 185);
      }
      if (index === 2) {
        held.px = x;
        held.py = y;
      }
    }
    if (type === 'up' && held) {
      if (index === 0) {
        const rock = held.r;
        rock.x = clamp(x - held.dx, 10, 214);
        rock.y = clamp(y - held.dy, 35, 185);
        if (Math.abs(rock.x - rock.tx) < 28 && Math.abs(rock.y - rock.homeY) < 40) {
          rock.done = true;
          rock.x = rock.tx;
          rock.y = rock.homeY;
          advance();
        } else {
          rock.x = rock.homeX;
          rock.y = rock.homeY;
          wrong = true;
        }
      }
      if (index === 2) {
        const point = knots[n], dx = x - held.x, dy = y - held.y;
        const along = dx * point.dx + dy * point.dy;
        const across = Math.abs(dx * point.dy - dy * point.dx);
        if (along >= 28 && across < 40) advance();
        else wrong = true;
      }
      held = null;
    }
  }

  function update(dt) {
    dt = clamp(Number.isFinite(dt) ? dt : 0, 0, .05);
    t += dt;
    flash = Math.max(0, flash - dt);
    if (n === total) catchUp = Math.min(1, catchUp + dt * 1.6);
  }

  function hint() {
    if (n === total) return ['狗狗接住了纸船', '铃声唤醒了丝带', '朋友帮忙抖开丝带'][index];
    if (index === 0) return wrong ? '把石头移到岸边亮圈' : '拖动石头到岸边亮圈';
    if (index === 1) return wrong ? '等狗狗举爪再轻点铃' : '狗狗举爪时，轻点铃';
    const point = knots[n];
    return (wrong ? '顺着箭头' : '拉动亮圈') +
      (point.dx > 0 ? '向右' : point.dx < 0 ? '向左' : '向下') + '解开丝带';
  }
  function draw(g) {
    const anim = quiet ? 0 : t;
    const r = (x, y, w, h, color) => {
      g.fillStyle = color;
      g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    const line = (x, y, xx, yy, color, width = 2) => {
      const steps = Math.max(Math.abs(xx - x), Math.abs(yy - y));
      for (let i = 0; i <= steps; i += 1) {
        r(x + (xx - x) * i / (steps || 1), y + (yy - y) * i / (steps || 1), width, width, color);
      }
    };
    const oval = (x, y, rx, ry, color) => {
      for (let dy = -ry; dy <= ry; dy += 2) {
        const half = Math.floor(rx * Math.sqrt(Math.max(0, 1 - dy * dy / (ry * ry))));
        r(x - half, y + dy, half * 2, 2, color);
      }
    };
    // Broken pixel halos leave the object clear and do not look like UI boxes.
    const ring = (x, y, color, size = 16) => {
      for (let i = 0; i < 16; i++) {
        if (i % 4 === 3) continue;
        const angle = i * Math.PI / 8;
        r(x + Math.cos(angle) * size - 1, y + Math.sin(angle) * size - 1, 3, 3, color);
      }
    };
    const arrow = (x, y, dx, dy) => {
      const pulse = quiet ? 0 : Math.round(Math.sin(t * 3) * 2);
      x += dx * pulse;
      y += dy * pulse;
      for (const [offset, color, width] of [[1, '#5c6349', 5], [0, '#fff2bd', 3]]) {
        line(x + offset, y + offset, x + dx * 22 + offset, y + dy * 22 + offset, color, width);
        line(x + dx * 22 + offset, y + dy * 22 + offset, x + dx * 15 - dy * 6 + offset, y + dy * 15 + dx * 6 + offset, color, width);
        line(x + dx * 22 + offset, y + dy * 22 + offset, x + dx * 15 + dy * 6 + offset, y + dy * 15 - dx * 6 + offset, color, width);
      }
    };
    const flower = (x, y, color = '#f1d8a0') => {
      r(x, y, 1, 8, '#456f52');
      r(x - 3, y + 4, 3, 2, '#769a59');
      r(x + 1, y + 3, 3, 2, '#95b274');
      r(x - 2, y - 2, 5, 5, color);
      r(x - 3, y - 1, 7, 3, color);
      r(x, y, 2, 2, '#ceaa54');
    };
    const bush = (x, y, scale = 1) => {
      oval(x, y + 8, 21 * scale, 9 * scale, '#355e52');
      oval(x - 10 * scale, y, 12 * scale, 11 * scale, '#477a58');
      oval(x + 7 * scale, y - 4, 16 * scale, 13 * scale, '#608b60');
      oval(x + 1 * scale, y - 8, 11 * scale, 6 * scale, '#85a76f');
      for (let i = 0; i < 8; i++) {
        r(x - 15 + (i * 13) % 31, y - 7 + (i * 7) % 19, 3, 2, i % 2 ? '#9eb980' : '#416d53');
      }
    };
    const grass = (x, y, color = '#527e56') => {
      line(x, y, x - 3, y - 5, color, 1);
      line(x + 1, y, x + 1, y - 8, color, 1);
      line(x + 2, y, x + 5, y - 4, color, 1);
    };
    const dog = (x, y, pose = 'idle', dir = 'right') => {
      oval(x, y, 18, 4, '#46645455');
      drawDog(g, pet.breed, x, y, {
        pet, scarf: state.scarf, pose, dir, time: anim,
        look: held ? (side ? -1 : 1) : 0,
        lean: held ? .5 : 0,
      });
    };
    const boat = (x, y) => {
      oval(x + 1, y + 7, 16, 3, '#4d8c8a');
      r(x - 13, y, 26, 3, '#9b795a');
      r(x - 10, y + 3, 20, 3, '#e1c49b');
      r(x - 7, y + 6, 14, 2, '#aa8e6e');
      for (let j = 0; j < 10; j++) {
        r(x - j, y - j, j * 2 + 1, 1, j < 5 ? '#fff5d6' : '#e9dfbc');
      }
      line(x, y - 9, x + 5, y, '#b5b59c', 1);
      r(x - 5, y + 2, 2, 2, '#a46b52');
      r(x + 2, y + 2, 2, 2, '#a46b52');
    };
    const clouds = (color) => {
      oval(31, 16, 19, 5, color);
      oval(43, 13, 11, 6, color);
      oval(179, 23, 24, 4, color);
      oval(187, 20, 11, 5, color);
    };

    r(0, 0, 224, 208, index === 1 ? '#c1d5cd' : index === 2 ? '#dfd5ae' : '#c2d9cb');
    clouds(index === 2 ? '#f3e8c8' : '#e6e8d0');

    if (index === 0) {
      // Cool wooded hollow: a winding stream, cut grassy banks and foam.
      oval(22, 57, 91, 23, '#87a98a');
      oval(191, 55, 87, 30, '#6d9980');
      r(0, 57, 224, 151, '#8aab79');
      const center = y => 109 + Math.sin((y - 36) / 37) * 12;
      const width = y => 22 + y * .135;
      for (let y = 38; y < 208; y += 2) {
        const c = center(y), w = width(y);
        r(c - w - 9, y, w * 2 + 18, 2, '#54785d');
        r(c - w - 5, y, w * 2 + 10, 2, '#c2bc88');
        r(c - w, y, w * 2, 2, '#4e898a');
        r(c - w + 5, y, w * 2 - 10, 2, '#78b3ac');
        r(c - w + 11, y, w * 2 - 23, 2, '#91c5b5');
      }
      for (let i = 0; i < 34; i++) {
        const y = 45 + (i * 23 + anim * 12) % 162;
        const x = center(y) + ((i * 19) % 53 - 26) * width(y) / 49;
        r(x, y, 5 + i % 7, 1, i % 3 ? '#c5e0c3' : '#5a9d9b');
        if (i % 3 === 0) r(x + 5, y + 2, 5, 1, '#a1d2c0');
      }
      for (const [x, y, scale] of [[12, 49, 1.4], [202, 46, 1.3], [4, 120, .9], [215, 157, 1.1]]) {
        bush(x, y, scale);
      }
      for (let i = 0; i < 21; i++) {
        const x = i % 2 ? 10 + (i * 19) % 45 : 173 + (i * 13) % 43;
        const y = 64 + (i * 31) % 137;
        grass(x, y);
        if (i % 3) flower(x + 5, y - 6, i % 2 ? '#f2d8af' : '#c4b8dc');
      }
      // Pebbles and fern fronds embed each landing place into the shore.
      rocks.forEach(o => {
        oval(o.tx, o.homeY + 3, 22, 12, '#aab78a');
        oval(o.tx - 13, o.homeY + 10, 5, 3, '#778b73');
        r(o.tx - 15, o.homeY + 8, 4, 1, '#c4c6a0');
        if (!o.done) ring(o.tx, o.homeY, '#fff0bd', 18);
      });
      rocks.forEach(o => {
        if (!o.done) {
          oval(o.x, o.y + 11, 22, 5, '#4f9593');
          for (let i = 0; i < 5; i++) {
            r(o.x - 19 + i * 8, o.y + 13 + (i % 2) * 2, 5, 2, '#d8e8d0');
          }
        }
        oval(o.x, o.y + 5, 18, 11, '#475f61');
        oval(o.x - 2, o.y - 2, 16, 12, '#7e9390');
        oval(o.x - 5, o.y - 7, 10, 5, '#acb9a2');
        line(o.x + 5, o.y - 8, o.x + 10, o.y + 3, '#617b79', 2);
        r(o.x - 11, o.y, 8, 4, '#728d58');
        r(o.x - 10, o.y - 1, 5, 2, '#a2b675');
        r(o.x + 4, o.y + 6, 4, 2, '#95a494');
      });
      const active = held?.r || rocks.find(o => !o.done);
      if (active) {
        ring(active.x, active.y, '#fff5ce', 21);
        arrow(active.x + Math.sign(active.tx - active.homeX) * 23, active.y, Math.sign(active.tx - active.homeX), 0);
      }
      const y = n === 3 ? 54 + catchUp * 108 : 51 + n * 28;
      boat(n === 3 ? 112 + (mirror(164) - 112) * catchUp : 112, y + (quiet ? 0 : Math.sin(t * 3)));
      dog(mirror(183), 184, n === 3 || flash > 0 ? 'happy' : held ? 'paw' : 'sniff', side ? 'right' : 'left');
      for (const x of [16, 32, 205, 217]) {
        grass(x, 207, '#426b53');
        flower(x + 4, 197, '#edc0b0');
      }
    } else if (index === 1) {
      // Warm village bridge. The bell hangs in a stone arch above old paving.
      oval(47, 53, 89, 22, '#9bb394');
      oval(198, 50, 75, 21, '#87a78e');
      r(0, 62, 224, 146, '#95ab80');
      r(0, 67, 77, 141, '#4f8e98');
      r(0, 68, 61, 140, '#76acaf');
      for (let i = 0; i < 22; i++) {
        const y = 68 + (i * 17 + anim * 10) % 140;
        r((i * 31) % 60, y, 8 + i % 9, 2, i % 3 ? '#b1d1c5' : '#4e909c');
      }
      for (let y = 72; y < 208; y += 13) {
        r(75 + y % 3, y, 9, 10, '#7d8c71');
        r(76 + y % 3, y, 7, 2, '#b6b495');
      }
      for (let i = 0; i < 22; i++) {
        const x = 89 + (i * 39) % 129, y = 72 + Math.floor(i / 5) * 29;
        oval(x, y, 15, 7, '#899a7c');
        oval(x, y - 2, 14, 6, '#c3bd98');
        r(x - 8, y - 5, 9, 1, '#d6cda8');
      }
      // Plank deck, bowed rope rails, nail heads and reflections below.
      oval(37, 132, 45, 10, '#416f7b');
      for (let i = 0; i < 10; i++) {
        const x = i * 9 - 5, y = 102 - Math.round(Math.sin(i / 9 * Math.PI) * 5);
        r(x, y, 8, 25, '#695b49');
        r(x, y, 7, 20, '#b49a70');
        r(x + 1, y + 2, 2, 16, '#cfb588');
        r(x + 5, y + 5, 1, 10, '#937953');
        r(x + 3, y + 2, 1, 1, '#584d43');
        r(x + 3, y + 17, 1, 1, '#584d43');
      }
      for (const x of [5, 37, 72]) {
        r(x + 1, 82, 6, 58, '#5a5a48');
        r(x, 81, 5, 55, '#9c855f');
        r(x, 82, 2, 51, '#c7ac7c');
        r(x - 1, 80, 8, 4, '#d0b98b');
      }
      line(7, 88, 39, 93, '#e0cf9f', 2);
      line(39, 93, 75, 88, '#e0cf9f', 2);
      line(7, 101, 39, 106, '#6c6551', 2);
      line(39, 106, 75, 101, '#6c6551', 2);
      const bx = mirror(139), sway = quiet ? 0 : Math.round(Math.sin(t * 13) * flash * 5);
      // Stepped voussoirs make a recognisable arch rather than a plain frame.
      oval(bx, 145, 47, 9, '#667e6966');
      for (const direction of [-1, 1]) {
        for (let row = 0; row < 7; row++) {
          const x = bx + direction * 38 - 7;
          r(x, 67 + row * 11, 14, 10, '#7f897b');
          r(x + 1, 67 + row * 11, 11, 8, '#c2bea1');
          r(x + 2, 67 + row * 11, 9, 2, '#e0d7b6');
          r(x + 10, 69 + row * 11, 2, 6, '#9b9f88');
        }
        for (let j = 0; j < 4; j++) {
          const x = bx + direction * (32 - j * 8) - 7, y = 55 - j * 5;
          r(x, y, 16, 14, '#8b927e');
          r(x + 1, y, 14, 11, '#c9c4a4');
          r(x + 2, y, 10, 3, '#e5dbb9');
        }
      }
      r(bx - 6, 36, 12, 17, '#e2d4ac');
      r(bx - 3, 38, 6, 10, '#b3ad8b');
      r(bx - 2, 52, 4, 20, '#6c6950');
      r(bx - 1, 54, 1, 15, '#c4af75');
      const b = bx + sway;
      oval(b, 112, 23, 5, '#656d53');
      r(b - 7, 70, 14, 6, '#aa8b50');
      r(b - 12, 76, 24, 8, '#c5a965');
      r(b - 16, 84, 32, 15, '#b8a565');
      r(b - 20, 99, 40, 8, '#a69356');
      r(b - 14, 85, 5, 13, '#e8d290');
      r(b - 9, 78, 4, 21, '#d7c484');
      r(b + 8, 81, 6, 19, '#838b62');
      r(b + 12, 99, 5, 6, '#798768');
      r(b - 22, 106, 44, 5, '#e4ce8d');
      r(b - 18, 111, 36, 2, '#746e4c');
      for (let i = 0; i < 5; i++) r(b - 12 + i * 6, 101, 2, 2, '#736e4d');
      oval(b, 117, 5, 4, '#eee3c5');
      r(b - 2, 120, 3, 17, '#8c7954');
      oval(b, 138, 6, 4, '#d8be82');
      // A tiny moving glint belongs to the metal, while the halo is the cue.
      if (!quiet) {
        const shine = Math.round(t * 5) % 19;
        r(b - 13 + Math.min(shine, 6), 80 + shine, 2, 3, '#f5e4ad');
      }
      if (beat() && n < 4) {
        ring(b, 96, '#fff0b2', 30);
        arrow(b + (side ? -36 : 36), 99, side ? 1 : -1, 0);
      }
      if (flash > 0) ring(b, 96, '#fff2c7', 36 + Math.round((.7 - flash) * 10));
      oval(mirror(66), 179, 25, 8, '#637c72');
      oval(mirror(66), 175, 24, 6, '#c2bda0');
      r(mirror(66) - 13, 171, 15, 2, '#ddd1af');
      dog(mirror(66), 177, n === 4 ? 'happy' : beat() ? 'paw' : 'idle', 'down');
      for (let i = 0; i < 4; i++) {
        const x = 101 + i * 16;
        oval(x, 170, 5, 4, i < n ? '#edd38e' : '#74886c');
        r(x - 3, 162, 2, 3, i < n ? '#fff0bf' : '#a9b08a');
        r(x + 1, 161, 2, 3, i < n ? '#fff0bf' : '#a9b08a');
      }
      bush(203, 181, 1);
      for (let i = 0; i < 6; i++) flower(91 + i * 20, 196 + i % 3, i % 2 ? '#e5bdac' : '#dfdca6');
    } else {
      // Sunlit kitchen garden: trellis silhouettes, rich soil and varied crops.
      r(0, 43, 224, 165, '#b2b58a');
      oval(17, 53, 58, 18, '#7d9a6c');
      oval(194, 48, 65, 20, '#8ba273');
      r(88, 48, 48, 160, '#c6b58c');
      for (let i = 0; i < 32; i++) {
        r(91 + i * 23 % 40, 54 + i * 37 % 150, 3, 1, '#e1cda3');
      }
      const bed = (x, y, w, h) => {
        r(x - 3, y + 3, w + 6, h + 5, '#7a7650');
        r(x, y, w, h, '#80694d');
        r(x, y, w, 3, '#a78a63');
        r(x + 2, y + h - 2, w - 4, 3, '#c0a376');
        for (let i = 0; i < w; i += 9) r(x + i, y + 8 + i % 17, 4, 2, '#5c5b42');
      };
      bed(8, 53, 71, 41);
      bed(147, 51, 67, 43);
      bed(8, 110, 67, 35);
      bed(150, 112, 65, 33);
      bed(8, 187, 208, 17);
      // Tomato vines and scarlet produce in the left upper bed.
      for (let i = 0; i < 4; i++) {
        const x = 17 + i * 16;
        r(x + 3, 40, 2, 48, '#ab9466');
        line(x + 4, 84, x - 2, 49, '#547446', 2);
        for (let j = 0; j < 3; j++) {
          oval(x + (j % 2 ? -3 : 7), 52 + j * 10, 6, 3, '#688b4e');
          oval(x + (j % 2 ? 6 : -2), 60 + j * 9, 4, 4, '#b85d45');
          r(x + (j % 2 ? 5 : -3), 58 + j * 9, 2, 2, '#e19a63');
        }
      }
      // Cabbage hearts with folded leaves in the opposite bed.
      for (let i = 0; i < 8; i++) {
        const x = 159 + i % 4 * 15, y = 65 + Math.floor(i / 4) * 18;
        oval(x, y + 2, 9, 7, '#4d7652');
        oval(x - 2, y, 7, 6, '#7eaa68');
        oval(x + 1, y - 2, 4, 4, '#b3c58a');
        line(x - 1, y - 5, x + 1, y + 4, '#d2d7a2', 1);
      }
      // Golden pumpkins and pale leeks give the lower beds a different rhythm.
      for (let i = 0; i < 4; i++) {
        const x = 19 + i * 15;
        oval(x, 128, 8, 7, '#b48645');
        oval(x - 1, 126, 6, 6, '#dcb46c');
        line(x + 1, 121, x + 2, 132, '#b9904e', 1);
        r(x, 117, 2, 5, '#5c7850');
      }
      for (let i = 0; i < 5; i++) {
        const x = 157 + i * 12;
        r(x, 132, 3, 9, '#ddd2a2');
        line(x + 1, 133, x - 4, 117, '#6e945a', 2);
        line(x + 1, 133, x + 5, 114, '#8fa96d', 2);
      }
      // A narrow weathered trellis supports real branching stems and ribbon.
      for (const x of [29, 195]) {
        r(x, 32, 6, 126, '#706848');
        r(x, 32, 2, 123, '#c1a477');
        r(x - 2, 31, 10, 4, '#d2b88a');
      }
      for (const y of [42, 60]) {
        r(28, y, 172, 4, '#9b845c');
        r(28, y, 172, 1, '#d5ba87');
      }
      for (let i = 0; i < 8; i++) {
        const x = 38 + i * 20;
        line(x, 42, x + 17, 61, '#ba9f6e', 2);
        line(x + 17, 42, x, 61, '#ba9f6e', 2);
      }
      line(39, 153, 64, 77, '#6b6445', 5);
      line(179, 151, 155, 74, '#6b6445', 5);
      line(50, 118, 89, 101, '#7f7650', 3);
      line(172, 122, 132, 105, '#7f7650', 3);
      for (const [x, y] of [[47, 119], [57, 95], [80, 103], [171, 120], [163, 91], [135, 105]]) {
        oval(x - 4, y - 4, 7, 4, '#4f7950');
        oval(x + 4, y + 2, 7, 3, '#7d9c5e');
        r(x - 5, y - 5, 5, 1, '#a2b575');
      }
      const pts = [{x: mirror(39), y: 63}, ...knots, {x: mirror(116), y: 173}];
      for (let i = n; i < pts.length - 1; i++) {
        line(pts[i].x + 2, pts[i].y + 3, pts[i + 1].x + 2, pts[i + 1].y + 3, '#665d4d55', 6);
        line(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, '#995568', 6);
        line(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, '#e1a3a0', 3);
        line(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, '#f2c4ad', 1);
      }
      knots.forEach((p, i) => {
        line(p.x - 17, p.y - 7, p.x + 15, p.y + 5, '#756349', 5);
        line(p.x - 17, p.y - 7, p.x + 15, p.y + 5, '#b8996a', 2);
        if (i >= n) {
          oval(p.x, p.y, 10, 9, '#ab657a');
          oval(p.x, p.y, 6, 5, '#7b6b4c');
          line(p.x - 6, p.y - 7, p.x + 6, p.y - 7, '#f0b4a1', 3);
          r(p.x - 8, p.y, 3, 7, '#d78f96');
        }
      });
      if (n < 4) {
        const p = knots[n];
        ring(p.x, p.y, '#fff3bb', 17);
        arrow(p.x + p.dx * 21, p.y + p.dy * 21, p.dx, p.dy);
        if (held) line(p.x, p.y, clamp(held.px, 0, 220), clamp(held.py, 0, 202), '#f4c6ad', 4);
      }
      dog(mirror(41), 174, n === 4 || flash > 0 ? 'happy' : held ? 'paw' : 'sniff', side ? 'left' : 'right');
      oval(mirror(184), 175, 18, 4, '#61714955');
      drawDog(g, state.story?.route === 1 ? 'corgi' : 'puff', mirror(184), 175, {
        pose: n === 4 ? 'happy' : n > 0 ? 'bow' : 'idle',
        dir: side ? 'right' : 'left', time: anim,
      });
      for (let i = 0; i < n; i++) {
        r(mirror(174) + i * 2 - 5, 158 + i * 3, 14, 3, i % 2 ? '#e4a397' : '#b96d79');
      }
      for (let i = 0; i < 14; i++) {
        const x = 15 + i * 15;
        r(x, 193, 4, 7, '#c5915c');
        grass(x + 1, 193, i % 2 ? '#6d8c4f' : '#8aa563');
      }
      // Watering can and a discarded seed pot frame the foreground.
      oval(210, 182, 10, 5, '#637f73');
      r(202, 173, 15, 11, '#83a394');
      r(204, 174, 4, 9, '#b2c2a8');
      line(202, 176, 195, 170, '#83a394', 3);
      ring(218, 173, '#7b9989', 5);
    }
    if (flash > 0 && !quiet) {
      for (let i = 0; i < 5; i++) {
        const x = 75 + i * 19, y = 37 - Math.round((.7 - flash) * 12) + (i % 2) * 5;
        r(x, y, 3, 3, '#fff0b0');
      }
    }
  }
  return {
    input, update, draw, hint,
    get done() { return n === total; },
    get progress() { return n / total; },
  };
}
