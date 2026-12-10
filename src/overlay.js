import * as THREE from "three";
import { PALETTE } from "./palette.js";
import { clamp, segT, smoothstep } from "./prng.js";
import { SHOTS } from "./timeline.js";

/**
 * Parse WebVTT text into [{ start, end, text }].
 */
export function parseVtt(vttText) {
  const cues = [];
  const blocks = String(vttText || "").replace(/\r\n/g, "\n").split(/\n\n+/);
  for (const b of blocks) {
    const lines = b.trim().split("\n");
    const tsIdx = lines.findIndex((l) => l.includes("-->"));
    if (tsIdx === -1) continue;
    const m = lines[tsIdx].match(/(\d+):(\d+):(\d+(?:\.\d+)?)\s*-->\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
    if (!m) continue;
    const start = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
    const end = Number(m[4]) * 3600 + Number(m[5]) * 60 + Number(m[6]);
    const text = lines.slice(tsIdx + 1).join(" ").trim();
    if (text) cues.push({ start, end, text });
  }
  return cues;
}

/**
 * World-projected 2D technical drafting HUD + high-contrast floating Indonesian subtitles.
 */
export function createOverlay(canvas, cues = []) {
  const ctx = canvas.getContext("2d");
  const _proj = new THREE.Vector3();

  function project(worldVec, camera) {
    _proj.copy(worldVec).project(camera);
    const w = canvas.width;
    const h = canvas.height;
    return {
      x: (_proj.x * 0.5 + 0.5) * w,
      y: (-_proj.y * 0.5 + 0.5) * h,
      visible: _proj.z >= -1 && _proj.z <= 1,
    };
  }

  function drawShadowText(text, x, y, font, fill = PALETTE.captionText, align = "left", alpha = 1.0) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.font = font;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(10, 14, 22, 0.88)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function drawCallout(anchorWorld, dx, dy, title, sub, color, camera, alpha = 1.0) {
    if (alpha <= 0.02) return;
    const p = project(anchorWorld, camera);
    if (!p.visible) return;

    // Measure text width so callouts NEVER clip past the left/right edges of 720px frame
    ctx.save();
    ctx.font = '600 17px "IBM Plex Mono", monospace';
    const wTitle = ctx.measureText(title).width;
    ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
    const wSub = sub ? ctx.measureText(sub).width : 0;
    ctx.restore();
    const maxTextW = Math.max(wTitle, wSub);

    let dir = dx >= 0 ? 1 : -1;
    // Flip direction if too close to edge
    if (dir > 0 && p.x + dx + maxTextW + 34 > canvas.width) dir = -1;
    if (dir < 0 && p.x + dx - maxTextW - 34 < 0) dir = 1;

    const minEx = dir < 0 ? maxTextW + 34 : 36;
    const maxEx = dir > 0 ? canvas.width - maxTextW - 34 : canvas.width - 36;
    const rawEx = p.x + Math.abs(dx) * dir;
    const ex = clamp(rawEx, Math.min(minEx, maxEx), Math.max(minEx, maxEx));
    const ey = clamp(p.y + dy, 96, canvas.height - 230);
    const align = dir >= 0 ? "left" : "right";
    const textX = dir >= 0 ? ex + 10 : ex - 10;

    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);

    // Hairline leader line with clean elbow
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = "rgba(10, 14, 22, 0.75)";
    ctx.shadowBlur = 4;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Anchor dot
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#F7F4EC";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    drawShadowText(title, textX, ey - 8, '600 17px "IBM Plex Mono", monospace', color, align, alpha);
    if (sub) {
      drawShadowText(sub, textX, ey + 12, '500 14px "Plus Jakarta Sans", sans-serif', "#F7F4EC", align, alpha * 0.95);
    }
  }

  function drawChapterTag(num, label, alpha) {
    if (alpha <= 0.02) return;
    const x = 36;
    const y = 52;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.strokeStyle = PALETTE.accentAmber;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y + 16);
    ctx.lineTo(x + 170, y + 16);
    ctx.stroke();
    ctx.restore();
    drawShadowText(`${num}  /  ${label}`, x, y, '600 14px "IBM Plex Mono", monospace', PALETTE.accentAmber, "left", alpha);
  }

  function drawSubtitle(t) {
    const active = cues.find((c) => t >= c.start && t <= c.end);
    if (!active) return;
    const fadeIn = smoothstep(active.start, active.start + 0.14, t);
    const fadeOut = 1 - smoothstep(active.end - 0.14, active.end, t);
    const alpha = Math.min(fadeIn, fadeOut);
    if (alpha <= 0.02) return;

    const w = canvas.width;
    const maxW = w - 92;
    ctx.save();
    ctx.font = '600 25px "Plus Jakarta Sans", sans-serif';
    const words = active.text.split(/\s+/);
    const lines = [];
    let cur = "";
    for (const word of words) {
      const test = cur ? `${cur} ${word}` : word;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = word;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    ctx.restore();

    const baseY = canvas.height - 132 - (lines.length - 1) * 16;
    lines.forEach((line, i) => {
      const ly = baseY + i * 34;
      // Soft local text halo only (NO full-width dark bar!)
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '600 25px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 5.5;
      ctx.strokeStyle = "rgba(10, 14, 22, 0.78)";
      ctx.lineJoin = "round";
      ctx.strokeText(line, w * 0.5, ly);
      ctx.shadowColor = "rgba(8, 12, 18, 0.92)";
      ctx.shadowBlur = 12;
      ctx.fillStyle = PALETTE.captionText;
      ctx.fillText(line, w * 0.5, ly);
      ctx.restore();
    });
  }

  function drawWindStreamlines(t, camera, alpha) {
    if (alpha <= 0.02) return;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);

    // 6 aerodynamic streamlines slicing through the open wrought-iron lattice
    const heights = [4.5, 8.5, 12.8, 17.5, 22.0, 26.2];
    for (let i = 0; i < heights.length; i++) {
      const y = heights[i];
      const pL = project(new THREE.Vector3(-8.5, y, 0), camera);
      const pC = project(new THREE.Vector3(0, y, 0), camera);
      const pR = project(new THREE.Vector3(8.5, y, 0), camera);
      if (!pC.visible) continue;

      const phase = ((t * 1.45 + i * 0.19) % 1);
      const grad = ctx.createLinearGradient(pL.x, pL.y, pR.x, pR.y);
      grad.addColorStop(0, "rgba(79,209,232,0)");
      grad.addColorStop(clamp(phase - 0.18, 0.01, 0.98), "rgba(79,209,232,0.18)");
      grad.addColorStop(clamp(phase, 0.02, 0.99), "rgba(79,209,232,0.92)");
      grad.addColorStop(clamp(phase + 0.16, 0.03, 1.0), "rgba(79,209,232,0.08)");
      grad.addColorStop(1, "rgba(79,209,232,0)");

      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(pL.x, pL.y);
      ctx.quadraticCurveTo(pC.x, pC.y - 6 * Math.sin(t * 3 + i), pR.x, pR.y);
      ctx.stroke();
    }

    // Amber Koechlin exponential compression tangent vectors curving down both outer legs
    const curveYs = [27.5, 22.0, 16.5, 11.57, 5.76, 1.0];
    const outerXs = [0.85, 1.25, 1.68, 2.05, 3.53, 5.8];
    for (const sx of [-1, 1]) {
      ctx.strokeStyle = PALETTE.accentAmber;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -t * 48;
      ctx.beginPath();
      curveYs.forEach((y, idx) => {
        const pt = project(new THREE.Vector3(sx * outerXs[idx], y, 0.5), camera);
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  function render(t, shot, camera, state = {}) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const w = canvas.width;

    // Shot-specific world-projected 2D technical drafting HUD
    if (shot.id === "S1") {
      const titleA = smoothstep(0.4, 1.6, t) * (1 - smoothstep(7.2, 8.6, t));
      drawShadowText("MENARA EIFFEL", w * 0.5, 138, '700 44px "Fraunces", serif', "#F7F4EC", "center", titleA);
      drawShadowText("ANATOMI KONSTRUKSI  •  PARIS 1889", w * 0.5, 180, '500 15px "IBM Plex Mono", monospace', PALETTE.accentAmber, "center", titleA);

      // Right-edge hairline altitude scale (0m -> 300m)
      const scaleA = smoothstep(1.2, 2.5, t) * (1 - smoothstep(10.8, 11.9, t));
      const p0 = project(new THREE.Vector3(6.8, 0, 0), camera);
      const p300 = project(new THREE.Vector3(2.0, 30.0, 0), camera);
      if (scaleA > 0.02 && p0.visible && p300.visible) {
        const sx = w - 42;
        const yBot = clamp(p0.y, 260, canvas.height - 210);
        const yTop = clamp(p300.y, 120, yBot - 120);
        ctx.save();
        ctx.globalAlpha = scaleA * 0.85;
        ctx.strokeStyle = PALETTE.accentAmber;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sx, yBot);
        ctx.lineTo(sx, yTop);
        ctx.stroke();
        ctx.restore();
        drawShadowText("300 m", sx - 10, yTop, '600 14px "IBM Plex Mono", monospace', PALETTE.accentAmber, "right", scaleA);
        drawShadowText("0 m", sx - 10, yBot, '500 13px "IBM Plex Mono", monospace', "#F7F4EC", "right", scaleA);
      }
    } else if (shot.id === "S2") {
      const a = smoothstep(SHOTS.S2.start + 0.5, SHOTS.S2.start + 1.4, t) * (1 - smoothstep(SHOTS.S2.end - 0.8, SHOTS.S2.end, t));
      drawChapterTag("01", "PRA-FABRIKASI LEVALLOIS-PERRET", a);
      drawCallout(new THREE.Vector3(-1.2, 0.9, 10.9), -80, -105, "18.038 BAGIAN", "Besi tempa (fer puddlé)", PALETTE.accentAmber, camera, a);
      drawCallout(new THREE.Vector3(1.1, 1.1, 10.9), 70, -70, "TOLERANSI 0,1 mm", "Total 7.300 ton", PALETTE.accentCyan, camera, a * smoothstep(16.0, 17.2, t));
    } else if (shot.id === "S3") {
      const a = smoothstep(SHOTS.S3.start + 0.5, SHOTS.S3.start + 1.3, t) * (1 - smoothstep(SHOTS.S3.end - 0.8, SHOTS.S3.end, t));
      drawChapterTag("02", "CAISSON & DONGKRAK HIDROLIK", a);
      const caissonA = a * (1 - smoothstep(36.8, 37.8, t));
      const jackA = a * smoothstep(37.2, 38.2, t);
      drawCallout(new THREE.Vector3(0.4, -13.0, 1.5), 65, -55, "CAISSON -15 m", "Udara bertekanan", PALETTE.accentCyan, camera, caissonA);
      drawCallout(new THREE.Vector3(-4.2, -5.8, 1.0), 60, -45, "AIR SUNGAI SEINE", "Tertahan tekanan", PALETTE.accentCyan, camera, caissonA * 0.92);
      drawCallout(new THREE.Vector3(0.4, 4.2, 0.2), 75, -80, "DONGKRAK 800 TON", "Sudut kaki 54°", PALETTE.accentAmber, camera, jackA);
    } else if (shot.id === "S4") {
      const a = smoothstep(SHOTS.S4.start + 0.5, SHOTS.S4.start + 1.3, t) * (1 - smoothstep(SHOTS.S4.end - 0.7, SHOTS.S4.end, t));
      drawChapterTag("03", "LANTAI PERTAMA & PERANCAH", a);
      drawCallout(new THREE.Vector3(3.3, 2.8, 3.3), 65, 35, "PERANCAH KAYU", "Penopang sementara", PALETTE.accentAmber, camera, a * (1 - smoothstep(52.5, 54.0, t)));
      drawCallout(new THREE.Vector3(3.6, 5.9, 0.0), 58, -75, "LANTAI 1 • 57,6 m", "Balok sabuk pengunci", PALETTE.accentAmber, camera, a * smoothstep(49.0, 50.2, t));
    } else if (shot.id === "S5") {
      const a = smoothstep(SHOTS.S5.start + 0.5, SHOTS.S5.start + 1.2, t) * (1 - smoothstep(SHOTS.S5.end - 0.7, SHOTS.S5.end, t));
      drawChapterTag("04", "DEREK MERAMBAT (GRUE GRIMPANTE)", a);
      drawCallout(new THREE.Vector3(2.4, state.craneY ?? 9.0, 2.4), 72, -65, "DEREK MERAMBAT", "Memanjat rel kaki", PALETTE.accentAmber, camera, a);
      drawCallout(new THREE.Vector3(-2.1, 11.6, 0), -70, -60, "LANTAI 2 • 115,7 m", "Kisi baja presisi", PALETTE.accentCyan, camera, a * smoothstep(63.2, 64.5, t));
    } else if (shot.id === "S6") {
      const a = smoothstep(SHOTS.S6.start + 0.5, SHOTS.S6.start + 1.2, t) * (1 - smoothstep(SHOTS.S6.end - 0.7, SHOTS.S6.end, t));
      drawChapterTag("05", "2,5 JUTA PAKU KELING PANAS", a);
      const deg = Math.round(90 + (state.rivetTemp ?? 1) * 810);
      const tempCol = deg > 420 ? PALETTE.accentHeat : PALETTE.accentCyan;
      drawCallout(new THREE.Vector3(0, 0.2, 0.6), 88, -110, `${deg}°C`, deg > 420 ? "Paku pijar ditempa" : "Menyusut & menjepit", tempCol, camera, a * smoothstep(72.5, 73.6, t));
    } else if (shot.id === "S7") {
      const a = smoothstep(SHOTS.S7.start + 0.5, SHOTS.S7.start + 1.4, t) * (1 - smoothstep(SHOTS.S7.end - 0.7, SHOTS.S7.end, t));
      drawChapterTag("06", "KURVA KOECHLIN MELAWAN ANGIN", a);
      drawWindStreamlines(t, camera, a * smoothstep(84.2, 85.8, t));
      drawCallout(new THREE.Vector3(1.1, 27.6, 0), 65, -45, "GOYANGAN ±10 cm", "Kisi terbuka bebas angin", PALETTE.accentCyan, camera, a * smoothstep(92.0, 93.4, t));
      drawCallout(new THREE.Vector3(-3.5, 6.2, 0), -60, -45, "GAYA TEKAN AKSIAL", "Mengikuti kurva kaki", PALETTE.accentAmber, camera, a * smoothstep(87.0, 88.2, t));
    } else if (shot.id === "S8") {
      const a = smoothstep(SHOTS.S8.start + 0.5, SHOTS.S8.start + 1.2, t) * (1 - smoothstep(SHOTS.S8.end - 0.7, SHOTS.S8.end, t));
      drawChapterTag("07", "LIFT HIDROLIK KAKI MIRING", a);
      const deg = Math.round(((state.liftAngleRad ?? 1.05) * 180) / Math.PI);
      drawCallout(state.liftCabinPos ?? new THREE.Vector3(-2, 10, 0), 75, -85, `REL ${deg}° -> KABIN 0°`, "Gimbal perata otomatis", PALETTE.accentAmber, camera, a);
    } else if (shot.id === "S9") {
      const endA = smoothstep(118.0, 120.2, t);
      drawShadowText("MENARA EIFFEL  •  300 m", w * 0.5, 118, '700 32px "Fraunces", serif', "#F7F4EC", "center", endA);
      drawShadowText("2 TAHUN 2 BULAN 5 HARI  •  1889", w * 0.5, 154, '500 14px "IBM Plex Mono", monospace', PALETTE.accentAmber, "center", endA);
    }

    // Always draw crisp VTT subtitles on top
    drawSubtitle(t);
  }

  return { render };
}
