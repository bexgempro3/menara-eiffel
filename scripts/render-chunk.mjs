#!/usr/bin/env node
/**
 * Deterministic frame-range chunk renderer for distributed GitHub Actions matrix.
 * Reuses Cinecode's _page.mjs contract and identical FFmpeg H.264 TV-range yuv420p encoding.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { spawn } from "node:child_process";
import { loadPlaywright, openFilmPage, parseSize, startServer } from "./cinecode/_page.mjs";

function parseArgs(argv) {
  const flags = {};
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const k = a.slice(2);
      const next = argv[i + 1];
      const isBool = !next || next.startsWith("--");
      flags[k] = isBool ? true : next;
      if (!isBool) i++;
    } else {
      pos.push(a);
    }
  }
  return { flags, pos };
}

async function main() {
  const { flags, pos } = parseArgs(process.argv.slice(2));
  const filmDir = path.resolve(pos[0] || ".");
  const startFrame = Number(flags["start-frame"]);
  const endFrame = Number(flags["end-frame"]);
  const fps = Number(flags.fps || 24);
  const crf = String(flags.crf ?? 23);
  const preset = String(flags.preset || "fast");
  const { width, height } = parseSize(flags.size || "720x1280");
  const outPath = path.resolve(flags.out || path.join(filmDir, "out/chunks/chunk.mp4"));

  if (!Number.isInteger(startFrame) || !Number.isInteger(endFrame) || startFrame < 0 || endFrame <= startFrame) {
    throw new Error(`Invalid frame range [${startFrame}, ${endFrame})`);
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const playwright = loadPlaywright(filmDir);
  const srv = await startServer(filmDir);
  const ctx = await openFilmPage(playwright, srv.url, {
    width,
    height,
    angle: flags.angle || "swiftshader",
    query: flags.q || "",
  });

  const cdp = await ctx.page.context().newCDPSession(ctx.page);
  const ff = spawn(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-f",
      "image2pipe",
      "-framerate",
      String(fps),
      "-c:v",
      "mjpeg",
      "-i",
      "-",
      "-vf",
      "scale=in_range=full:out_range=tv,format=yuv420p",
      "-c:v",
      "libx264",
      "-preset",
      preset,
      "-crf",
      crf,
      "-pix_fmt",
      "yuv420p",
      "-color_range",
      "tv",
      "-movflags",
      "+faststart",
      outPath,
    ],
    { stdio: ["pipe", "inherit", "inherit"] }
  );

  let ffErr = null;
  const closed = new Promise((resolve) => {
    ff.on("error", (e) => {
      ffErr = e;
      resolve(-1);
    });
    ff.on("close", (code) => resolve(code));
  });
  ff.stdin.on("error", () => {
    ffErr ??= new Error("ffmpeg stdin closed early");
  });

  const t0 = Date.now();
  const count = endFrame - startFrame;
  console.log(`Rendering frames [${startFrame}, ${endFrame}) (${count} frames @ ${fps}fps, ${width}x${height}) -> ${path.relative(process.cwd(), outPath)}`);

  try {
    for (let f = startFrame; f < endFrame && !ffErr; f++) {
      await ctx.page.evaluate(async (sec) => {
        await window.render(sec);
      }, f / fps);
      if (ctx.getFatal()) throw ctx.getFatal();

      const { data } = await cdp.send("Page.captureScreenshot", {
        format: "jpeg",
        quality: 95,
        fromSurface: true,
        optimizeForSpeed: true,
      });
      const buf = Buffer.from(data, "base64");
      if (ffErr) break;
      if (!ff.stdin.write(buf)) {
        await Promise.race([new Promise((r) => ff.stdin.once("drain", r)), closed]);
      }

      if ((f - startFrame) % 30 === 0 || f === endFrame - 1) {
        const lost = await ctx.glLost();
        if (lost) throw new Error(`WebGL context lost (${lost}) near frame ${f}`);
        console.log(`  frame ${f - startFrame + 1}/${count} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
      }
    }
  } finally {
    ff.stdin.end();
    const code = await closed;
    await ctx.close();
    await srv.close();
    if (ffErr) throw ffErr;
    if (code !== 0) throw new Error(`ffmpeg exited with code ${code}`);
  }

  const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(`Chunk complete: ${outPath} (${kb} KB, ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
