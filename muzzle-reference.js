// All work stays in the browser. A donor is never uploaded or retained in full.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const makeCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
const point = (p, w, h) => [p[0] * w, p[1] * h];
function frame(points, w, h) {
  const validPoint = (p) =>
    Array.isArray(p) && p.length >= 2 && p.slice(0, 2).every((v) => Number.isFinite(v) && v >= 0 && v <= 1);
  if (!Array.isArray(points) || points.length !== 3 || !points.every(validPoint))
    throw Error('请依次标记照片左边的眼睛、右边的眼睛和鼻尖。');
  const [left, right, nose] = points.map((p) => point(p, w, h)),
    dx = right[0] - left[0],
    dy = right[1] - left[1],
    gap = Math.hypot(dx, dy);
  const ex = [dx / gap, dy / gap],
    ey = [-ex[1], ex[0]],
    mid = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2];
  const rise = ((nose[0] - mid[0]) * ey[0] + (nose[1] - mid[1]) * ey[1]) / gap;
  const offset = ((nose[0] - mid[0]) * ex[0] + (nose[1] - mid[1]) * ex[1]) / gap;
  if (gap < 14 || dx < gap * 0.65 || rise < 0.22 || rise > 1.45 || Math.abs(offset) > 0.42)
    throw Error('眼睛和鼻尖的位置不太对，请重新标记一张正面的闭嘴照。');
  return { left, right, nose, gap, ex, ey, rise, offset };
}
export function muzzleAlignment(donorPoints, basePoints, donorSize, baseSize) {
  const d = frame(donorPoints, ...donorSize),
    b = frame(basePoints, ...baseSize);
  const ratio = b.rise / d.rise;
  if (ratio < 0.48 || ratio > 2.05 || Math.abs(d.offset - b.offset) > 0.35)
    throw Error('两张照片的角度相差较大，请换一张更接近原照片角度的闭嘴照。');
  // Three point affine fit: both eyes and nose coincide exactly.
  const [p, q, r] = [d.left, d.right, d.nose],
    [u, v, z] = [b.left, b.right, b.nose];
  const xx = q[0] - p[0],
    xy = q[1] - p[1],
    yx = r[0] - p[0],
    yy = r[1] - p[1],
    det = xx * yy - xy * yx;
  const a = ((v[0] - u[0]) * yy - (z[0] - u[0]) * xy) / det,
    c = (-(v[0] - u[0]) * yx + (z[0] - u[0]) * xx) / det;
  const bb = ((v[1] - u[1]) * yy - (z[1] - u[1]) * xy) / det,
    dd = (-(v[1] - u[1]) * yx + (z[1] - u[1]) * xx) / det;
  return { matrix: [a, bb, c, dd, u[0] - a * p[0] - c * p[1], u[1] - bb * p[0] - dd * p[1]], base: b };
}
export async function makeMouthPatch({ donor, points, image, shape, nose }) {
  const eyes = shape?.rig?.eyes;
  if (!eyes || eyes.length !== 2) throw Error('原照片的眼睛还没有识别清楚，请使用眼睛清晰可见的正面照片。');
  const w = image.width,
    h = image.height;
  const { matrix, base: b } = muzzleAlignment(points, [...eyes, nose], [donor.width, donor.height], [w, h]);
  const radius = b.gap * 1.08;
  const x0 = Math.max(0, Math.floor(b.nose[0] - radius)),
    y0 = Math.max(0, Math.floor(b.nose[1] - radius));
  const x1 = Math.min(w, Math.ceil(b.nose[0] + radius)),
    y1 = Math.min(h, Math.ceil(b.nose[1] + radius));
  const width = x1 - x0,
    height = y1 - y0;
  const out = makeCanvas(width, height),
    ctx = out.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.setTransform(matrix[0], matrix[1], matrix[2], matrix[3], matrix[4] - x0, matrix[5] - y0);
  ctx.drawImage(donor, 0, 0);
  ctx.resetTransform();
  const patch = ctx.getImageData(0, 0, width, height),
    original = makeCanvas(width, height).getContext('2d', { willReadFrequently: true });
  original.drawImage(image, -x0, -y0);
  const base = original.getImageData(0, 0, width, height).data;
  const mask = new Float32Array(width * height),
    sourceMean = [0, 0, 0],
    baseMean = [0, 0, 0];
  let count = 0,
    opaque = 0,
    covered = 0;
  const eyePixels = eyes.map((eye) => point(eye, w, h));
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x,
        k = i * 4,
        dx = x + x0 - b.nose[0],
        dy = y + y0 - b.nose[1];
      const u = (dx * b.ex[0] + dy * b.ex[1]) / b.gap,
        v = (dx * b.ey[0] + dy * b.ey[1]) / b.gap;
      // A broad, soft muzzle only. Keep original outer whiskers and all eye pixels.
      const edge = Math.pow(Math.abs(u) / 0.91, 4) + Math.pow(Math.abs((v - 0.08) / 0.57), 4);
      let alpha = 1 - smooth(0.48, 1, edge);
      for (const [ex, ey] of eyePixels)
        alpha *= smooth(0.19, 0.31, Math.hypot(x + x0 - ex, y + y0 - ey) / b.gap);
      mask[i] = alpha * (base[k + 3] / 255);
      if (alpha > 0.7) {
        opaque++;
        if (patch.data[k + 3] > 240 && base[k + 3] > 180) covered++;
      }
      // Match neutral coat at the sides, excluding the dark nose and pink tongue.
      if (
        alpha > 0.05 &&
        Math.abs(u) > 0.43 &&
        Math.abs(u) < 0.78 &&
        v < 0.24 &&
        base[k + 3] > 245 &&
        patch.data[k + 3] > 245
      ) {
        if (base[k] > base[k + 1] * 1.35 && base[k] > base[k + 2] * 1.25) continue;
        for (let c = 0; c < 3; c++) {
          sourceMean[c] += patch.data[k + c];
          baseMean[c] += base[k + c];
        }
        count++;
      }
    }
  if (opaque < 25 || covered / opaque < 0.9)
    throw Error('嘴部没有完整落在照片里，请换一张嘴部无遮挡的照片。');
  const gains = sourceMean.map((v, c) =>
    count > 20 ? clamp(baseMean[c] / Math.max(1, v), 0.78, 1.24) : 1,
  );
  for (let i = 0; i < mask.length; i++) {
    const k = i * 4;
    for (let c = 0; c < 3; c++) patch.data[k + c] = clamp(patch.data[k + c] * gains[c], 0, 255);
    patch.data[k + 3] = Math.round(patch.data[k + 3] * mask[i]);
  }
  ctx.putImageData(patch, 0, 0);
  const blob = await new Promise((resolve) => out.toBlob(resolve, 'image/png'));
  if (!blob) throw Error('照片没能保存，请重试。');
  return { blob, rect: [x0 / w, y0 / h, width / w, height / h], canvas: out };
}

export function bindMouthReference({ selectedPhoto, register, choose, saveRecord, photoSkeleton }) {
  const $ = (id) => document.getElementById(id),
    dialog = $('mouth-editor'),
    file = $('mouth-file'),
    note = $('mouth-note');
  const mark = $('mouth-mark'),
    sample = $('mouth-donor'),
    result = $('mouth-result'),
    review = $('mouth-review'),
    save = $('save-mouth');
  const names = ['照片左边的眼睛', '照片右边的眼睛', '鼻尖'];
  let target = null,
    donor = null,
    points = [],
    patch = null,
    job = 0,
    saving = false,
    cursor = [0.5, 0.5];
  function reset() {
    job++;
    target = null;
    donor = null;
    points = [];
    patch = null;
    file.value = '';
    file.disabled = false;
    mark.hidden = true;
    result.hidden = true;
    review.hidden = true;
    save.disabled = true;
    $('mouth-compare').checked = false;
  }
  function drawMarks() {
    const g = sample.getContext('2d');
    g.clearRect(0, 0, sample.width, sample.height);
    g.drawImage(donor, 0, 0, sample.width, sample.height);
    points.forEach((p, i) => {
      g.beginPath();
      g.arc(p[0] * sample.width, p[1] * sample.height, 7, 0, Math.PI * 2);
      g.fillStyle = '#366d54';
      g.fill();
      g.strokeStyle = 'white';
      g.lineWidth = 2;
      g.stroke();
      g.font = 'bold 15px sans-serif';
      g.fillStyle = 'white';
      g.fillText(String(i + 1), p[0] * sample.width + 12, p[1] * sample.height - 8);
    });
  }
  function drawResult() {
    const g = result.getContext('2d'),
      image = target.image,
      eyes = target.shape.rig.eyes;
    const gap = Math.hypot(
      (eyes[1][0] - eyes[0][0]) * image.width,
      (eyes[1][1] - eyes[0][1]) * image.height,
    );
    // Show the actual eye/muzzle seam at useful size, rather than a tiny full pet.
    const sw = Math.min(image.width, gap * 3.15),
      sh = Math.min(image.height, sw * 0.75);
    const sx = clamp(target.pet.nose[0] * image.width - sw / 2, 0, image.width - sw);
    const sy = clamp(target.pet.nose[1] * image.height - sh * 0.6, 0, image.height - sh);
    g.clearRect(0, 0, result.width, result.height);
    g.drawImage(image, sx, sy, sw, sh, 0, 0, result.width, result.height);
    if (patch && !$('mouth-compare').checked) {
      const [x, y, w, h] = patch.rect;
      g.drawImage(
        patch.canvas,
        ((x * image.width - sx) / sw) * result.width,
        ((y * image.height - sy) / sh) * result.height,
        ((w * image.width) / sw) * result.width,
        ((h * image.height) / sh) * result.height,
      );
    }
  }
  function startMarks() {
    job++;
    points = [];
    patch = null;
    save.disabled = true;
    result.hidden = true;
    review.hidden = true;
    mark.hidden = false;
    cursor = [0.5, 0.5];
    drawMarks();
    note.textContent = '依次点一下：' + names.join('、') + '。';
    mark.focus();
  }
  async function place(x, y) {
    if (!donor || saving || points.length >= 3) return;
    points.push([clamp(x, 0, 1), clamp(y, 0, 1)]);
    drawMarks();
    if (points.length < 3) {
      note.textContent = '接下来点一下' + names[points.length] + '。';
      return;
    }
    const ticket = ++job;
    note.textContent = '正在本机对齐嘴部…';
    try {
      const next = await makeMouthPatch({
        donor,
        points,
        image: target.image,
        shape: target.shape ?? photoSkeleton(target.pet, target.image),
        nose: target.pet.nose,
      });
      if (ticket !== job) return;
      patch = next;
      drawResult();
      mark.hidden = true;
      result.hidden = false;
      review.hidden = false;
      save.disabled = false;
      note.textContent = '嘴部放大预览：看看嘴边是否自然，满意后保存。';
    } catch (error) {
      if (ticket !== job) return;
      points = [];
      drawMarks();
      note.textContent = error.message + ' 请从照片左边的眼睛重新开始。';
    }
  }
  $('mouth-photo').onclick = () => {
    const active = selectedPhoto();
    if (!active) return;
    reset();
    target = { ...active, shape: active.shape ?? photoSkeleton(active.pet, active.image) };
    const eyes = target.shape?.rig?.eyes;
    if (!eyes || eyes.length !== 2) {
      file.disabled = true;
      note.textContent = '原照片没能识别清楚双眼，暂时无法对齐闭嘴照。请先用双眼清晰的正面照片建立宠物。';
    } else note.textContent = '选一张同一只宠物的正面闭嘴照，照片只留在本机。';
    dialog.showModal();
  };
  file.onchange = async () => {
    const selected = file.files[0];
    if (!selected) return;
    const ticket = ++job;
    donor = null;
    patch = null;
    save.disabled = true;
    mark.hidden = true;
    review.hidden = true;
    result.hidden = true;
    const url = URL.createObjectURL(selected);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (ticket !== job) return;
      if (image.width < 64 || image.height < 64) throw Error('small');
      // Bound decoded working pixels. Retain enough detail for a small muzzle.
      const scale = Math.min(1, 2400 / Math.max(image.width, image.height));
      donor = makeCanvas(Math.round(image.width * scale), Math.round(image.height * scale));
      donor.getContext('2d').drawImage(image, 0, 0, donor.width, donor.height);
      const previewScale = Math.min(1, 1200 / Math.max(donor.width, donor.height));
      sample.width = Math.max(1, Math.round(donor.width * previewScale));
      sample.height = Math.max(1, Math.round(donor.height * previewScale));
      startMarks();
    } catch {
      if (ticket === job) note.textContent = '无法读取这张照片，请选择清晰的 JPG、PNG 或 WebP。';
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  mark.onclick = (e) => {
    if (e.detail === 0) {
      place(...cursor);
      return;
    }
    const b = mark.getBoundingClientRect();
    place((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height);
  };
  mark.onkeydown = (e) => {
    const step = e.shiftKey ? 0.04 : 0.008,
      delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[
        e.key
      ];
    if (!delta || !donor) return;
    e.preventDefault();
    cursor = [clamp(cursor[0] + delta[0], 0, 1), clamp(cursor[1] + delta[1], 0, 1)];
    drawMarks();
    const g = sample.getContext('2d');
    g.strokeStyle = 'white';
    g.lineWidth = 2;
    g.strokeRect(cursor[0] * sample.width - 5, cursor[1] * sample.height - 5, 10, 10);
  };
  $('mouth-retry').onclick = () => {
    if (donor && !saving) startMarks();
  };
  $('mouth-compare').onchange = drawResult;
  $('cancel-mouth').onclick = () => {
    if (!saving) dialog.close();
  };
  dialog.oncancel = (e) => {
    if (saving) e.preventDefault();
  };
  dialog.onclose = reset;
  save.onclick = async () => {
    if (!target || !patch || saving) return;
    saving = true;
    save.disabled = true;
    file.disabled = true;
    $('cancel-mouth').disabled = true;
    $('mouth-retry').disabled = true;
    try {
      const pet = await saveRecord(target.pet, { blob: patch.blob, rect: patch.rect });
      register(pet);
      await choose(pet.id, true);
      dialog.close();
    } catch {
      note.textContent = '没能完成保存或显示，请检查浏览器空间后重试。';
    } finally {
      saving = false;
      file.disabled = false;
      $('cancel-mouth').disabled = false;
      $('mouth-retry').disabled = false;
      save.disabled = !patch;
    }
  };
}
