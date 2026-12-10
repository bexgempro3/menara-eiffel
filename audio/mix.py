#!/usr/bin/env python3
"""
Event-synced 3-stem stereo mix (VO + Hybrid CC0/DSP Foley + Scene-Locked Ambience)
for "Anatomi Konstruksi & Rekayasa Menara Eiffel (1887-1889)".
"""

import json
import os
import sys
import numpy as np

sys.path.insert(0, os.path.abspath("scripts/cinecode"))
from dsp import (
    SR,
    add,
    bp,
    brown,
    bus,
    compress,
    duck,
    env_ar,
    env_exp,
    fade,
    hp,
    limit,
    load_wav,
    lp,
    make_rng,
    modal,
    noise,
    norm,
    pink,
    plucked,
    room,
    samples,
    saturate,
    save_wav,
    stereo_wide,
    sweep,
    swept_bp,
    time_axis,
    trim_silence,
)

LEAD_IN = 0.35  # Must match --offset-sec 0.35 passed to vtt.mjs


def loop_to_dur(sig: np.ndarray, dur: float, xfade_sec: float = 0.25) -> np.ndarray:
    """Seamlessly tile a mono or stereo ambience clip to exact duration dur."""
    target_n = samples(dur)
    if len(sig) >= target_n:
        return sig[:target_n].copy()
    xf = min(samples(xfade_sec), len(sig) // 4)
    out = np.zeros((target_n, 2) if sig.ndim == 2 else (target_n,), dtype=np.float64)
    pos = 0
    first = True
    while pos < target_n:
        take = min(len(sig), target_n - pos)
        chunk = sig[:take].copy()
        if not first and xf > 1 and take > xf:
            w = np.linspace(0.0, 1.0, xf)
            if chunk.ndim == 2:
                chunk[:xf] *= w[:, None]
                out[pos : pos + xf] *= (1.0 - w)[:, None]
            else:
                chunk[:xf] *= w
                out[pos : pos + xf] *= 1.0 - w
        out[pos : pos + take] += chunk
        pos += max(1, len(sig) - xf)
        first = False
    return out


def safe_load(path: str, mono: bool = False, pitch: float = 1.0) -> np.ndarray | None:
    if not os.path.exists(path):
        return None
    return load_wav(path, target_sr=SR, mono=mono, pitch=pitch)


def build_ambience(e: dict, rng: np.random.Generator) -> np.ndarray | None:
    kind = e["type"]
    dur = float(e.get("d", 8.0))
    n = samples(dur)

    if kind == "amb_dawn_paris":
        birds = safe_load("assets/sfx/morning_birds.wav")
        river = safe_load("assets/sfx/river_water.wav")
        bed = stereo_wide(lp(pink(dur, rng), 650.0) * 0.14, 14.0)
        if birds is not None:
            bed += loop_to_dur(hp(birds, 180.0), dur) * 0.36
        if river is not None:
            bed += loop_to_dur(lp(hp(river, 90.0), 1800.0), dur) * 0.22
        return fade(norm(bed, 0.72), 0.35, 0.40)

    if kind == "amb_construction_day":
        wind = safe_load("assets/sfx/wind_storm.wav")
        base = stereo_wide(bp(pink(dur, rng), 110.0, 1400.0) * 0.25, 11.0)
        if wind is not None:
            base += loop_to_dur(lp(hp(wind, 80.0), 1100.0), dur) * 0.26
        # Distant rhythmic iron-yard clinks
        t_pos = 1.2
        while t_pos < dur - 0.8:
            clink = modal(noise(0.015, rng) * env_exp(0.015, 0.003), [(480, 0.14, 0.5), (1120, 0.09, 0.35)])
            add(base, norm(clink, 0.12), at_sec=t_pos, gain=float(rng.uniform(0.5, 1.0)), pan=float(rng.uniform(-0.6, 0.6)))
            t_pos += float(rng.uniform(2.4, 4.6))
        return fade(norm(base, 0.65), 0.35, 0.35)

    if kind == "amb_underground_caisson":
        air = safe_load("assets/sfx/hydraulic_air.wav")
        river = safe_load("assets/sfx/river_water.wav")
        rumble = stereo_wide(lp(brown(dur, rng), 210.0) * 0.45, 16.0)
        if air is not None:
            rumble += loop_to_dur(bp(air, 320.0, 2200.0), dur) * 0.24
        if river is not None:
            rumble += loop_to_dur(lp(river, 750.0), dur) * 0.18
        return fade(room(norm(rumble, 0.72), size=0.55, mix=0.30, damp=0.68), 0.35, 0.35)

    if kind == "amb_storm_wind":
        w1 = safe_load("assets/sfx/wind_storm.wav")
        w2 = safe_load("assets/sfx/wind_whistle.wav")
        bed = stereo_wide(lp(brown(dur, rng), 260.0) * 0.38, 18.0)
        if w1 is not None:
            bed += loop_to_dur(hp(w1, 65.0), dur) * 0.65
        if w2 is not None:
            bed += loop_to_dur(bp(w2, 240.0, 2600.0), dur) * 0.35
        return fade(norm(bed, 0.90), 0.45, 0.45)

    if kind == "amb_dusk_paris":
        river = safe_load("assets/sfx/river_water.wav")
        bed = stereo_wide(lp(pink(dur, rng), 520.0) * 0.24, 15.0)
        if river is not None:
            bed += loop_to_dur(lp(hp(river, 90.0), 1200.0), dur) * 0.24
        return fade(norm(bed, 0.58), 0.35, 0.35)

    if kind == "amb_night_paris":
        river = safe_load("assets/sfx/river_water.wav")
        t = time_axis(dur)
        # Warm low harmonic night city hum + Seine gentle water
        pad = (np.sin(2 * np.pi * 65.4 * t) * 0.22 + np.sin(2 * np.pi * 98.0 * t) * 0.14 + np.sin(2 * np.pi * 130.8 * t) * 0.08)
        bed = stereo_wide(pad * env_ar(dur, 1.2, 1.8) + lp(pink(dur, rng), 420.0) * 0.16, 17.0)
        if river is not None:
            bed += loop_to_dur(lp(hp(river, 90.0), 950.0), dur) * 0.20
        return fade(norm(bed, 0.68), 0.45, 1.20)

    return None


def build_sfx(e: dict, rng: np.random.Generator) -> np.ndarray | None:
    kind = e["type"]
    dur = float(e.get("d", 1.2))
    pitch = float(rng.uniform(0.93, 1.07))

    if kind == "blueprint_resolve":
        t = time_axis(dur)
        f_curve = 180.0 + 1400.0 * (t / max(dur, 0.1)) ** 1.4
        whoosh = swept_bp(pink(dur, rng), f_curve, bw_ratio=0.4) * env_ar(dur, 0.45, 0.85)
        chime = modal(noise(0.03, rng) * env_exp(0.03, 0.005), [(330, 0.9, 0.4), (660, 0.6, 0.25)])[: len(t)]
        sig = whoosh * 0.7 + np.pad(chime, (0, max(0, len(t) - len(chime))))[: len(t)] * 0.4
        return fade(norm(sig, 0.85), 0.05, 0.25)

    if kind in ("metal_lock", "girder_seat", "arch_lock"):
        clang = safe_load("assets/sfx/metal_clang.wav", mono=True, pitch=pitch)
        d = 1.45 if kind != "metal_lock" else 0.95
        t = time_axis(d)
        sub = sweep(np.linspace(105.0, 38.0, len(t))) * env_exp(len(t), 0.11) * 0.65
        res = modal(
            hp(noise(0.02, rng), 400.0) * env_exp(0.02, 0.004),
            [(182 * pitch, 0.38, 0.6), (435 * pitch, 0.24, 0.45), (910 * pitch, 0.14, 0.3)],
            tail_sec=d,
        )[: len(t)]
        sig = sub + norm(res, 0.55)
        if clang is not None:
            c_trim = trim_silence(hp(clang, 75.0))[: len(t)]
            sig[: len(c_trim)] += norm(c_trim, 0.72)
        return fade(norm(saturate(sig, 1.3), 0.92), 0.002, 0.12)

    if kind == "rivet_insert":
        d = 0.45
        t = time_axis(d)
        slide = swept_bp(noise(d, rng), (1400, 520), bw_ratio=0.35) * env_ar(d, 0.02, 0.18)
        clack = modal(noise(0.012, rng) * env_exp(0.012, 0.002), [(540, 0.08, 0.6), (1380, 0.05, 0.4)])[: len(t)]
        sig = slide * 0.45 + np.pad(clack, (0, max(0, len(t) - len(clack))))[: len(t)] * 0.7
        return fade(norm(sig, 0.80), 0.004, 0.05)

    if kind == "rivet_hammer":
        anvil = safe_load("assets/sfx/anvil_hit.wav", mono=True, pitch=float(rng.uniform(0.95, 1.09)))
        d = 0.85
        t = time_axis(d)
        click = hp(noise(0.012, rng), 1200.0) * env_exp(0.012, 0.002)
        ring = modal(click, [(620 * pitch, 0.22, 0.55), (1490 * pitch, 0.14, 0.45), (2950 * pitch, 0.08, 0.3)], tail_sec=d)[: len(t)]
        punch = sweep(np.linspace(140.0, 48.0, len(t))) * env_exp(len(t), 0.06) * 0.65
        sig = punch + norm(ring, 0.55)
        if anvil is not None:
            a_trim = trim_silence(hp(anvil, 80.0))[: len(t)]
            sig[: len(a_trim)] += norm(a_trim, 0.88)
        return fade(norm(saturate(sig, 1.4), 0.96), 0.001, 0.08)

    if kind in ("steam_puff", "metal_sizzle"):
        hiss = safe_load("assets/sfx/steam_hiss.wav", mono=True, pitch=pitch)
        d = dur
        syn = bp(noise(d, rng), 1600.0, 7200.0) * env_ar(d, 0.06, d * 0.65)
        if hiss is not None:
            h_trim = trim_silence(hp(hiss, 250.0))
            tiled = loop_to_dur(h_trim, d, 0.12)
            sig = norm(tiled, 0.72) * env_ar(d, 0.05, d * 0.55) + norm(syn, 0.35)
        else:
            sig = syn
        return fade(norm(sig, 0.80), 0.02, 0.20)

    if kind in ("air_pressure", "hydraulic_press", "hydraulic_glide"):
        air = safe_load("assets/sfx/hydraulic_air.wav", mono=True, pitch=0.92 if kind == "hydraulic_glide" else 1.0)
        d = dur
        t = time_axis(d)
        hum = sweep(np.linspace(62.0, 74.0, len(t))) * 0.35 * env_ar(d, 0.25, 0.45)
        syn = bp(pink(d, rng), 260.0, 1800.0) * 0.4 * env_ar(d, 0.2, 0.4)
        sig = hum + syn
        if air is not None:
            tiled = loop_to_dur(hp(air, 85.0), d, 0.25)
            sig += norm(tiled, 0.62) * env_ar(d, 0.25, 0.45)
        return fade(norm(sig, 0.78), 0.12, 0.30)

    if kind == "water_seep":
        river = safe_load("assets/sfx/river_water.wav", mono=True)
        d = dur
        sig = bp(pink(d, rng), 450.0, 2600.0) * 0.35
        if river is not None:
            sig += norm(loop_to_dur(bp(river, 300.0, 2800.0), d, 0.2), 0.75)
        return fade(norm(sig, 0.65), 0.25, 0.40)

    if kind == "wood_creak":
        d = dur
        t = time_axis(d)
        f = 135.0 + 45.0 * np.sin(2 * np.pi * 1.6 * t)
        creak = bp(saturate(sweep(f), 2.5), 180.0, 950.0) * env_ar(d, 0.25, 0.45)
        return fade(norm(creak, 0.72), 0.08, 0.20)

    if kind == "crane_ratchet":
        d = 0.55
        sig = np.zeros(samples(d), dtype=np.float64)
        for k in range(4):
            click = modal(hp(noise(0.015, rng), 600.0) * env_exp(0.015, 0.003), [(520, 0.05, 0.6), (1340, 0.03, 0.45)])
            idx = int(k * 0.11 * SR)
            end = min(len(sig), idx + len(click))
            sig[idx:end] += norm(click, 0.85)[: end - idx]
        return fade(norm(sig, 0.84), 0.003, 0.06)

    if kind in ("winch_cable", "lift_cable_hum"):
        d = dur
        t = time_axis(d)
        whir = bp(pink(d, rng), 320.0, 1450.0) * (0.4 + 0.15 * np.sin(2 * np.pi * 4.5 * t))
        twang = plucked(min(1.2, d), 145.0 * pitch, decay=0.994, brightness=0.45, rng=rng)
        sig = whir * 0.55
        sig[: len(twang)] += twang * 0.35
        return fade(norm(sig, 0.72), 0.15, 0.30)

    if kind == "wind_gust":
        w = safe_load("assets/sfx/wind_whistle.wav", mono=True, pitch=pitch)
        d = dur
        t = time_axis(d)
        env = np.sin(np.pi * (t / max(d, 0.1))) ** 1.4
        whistle = swept_bp(pink(d, rng), 260.0 + 480.0 * env, bw_ratio=0.35) * env
        sig = norm(whistle, 0.72)
        if w is not None:
            sig += norm(loop_to_dur(hp(w, 90.0), d, 0.2), 0.65) * env
        return fade(norm(sig, 0.88), 0.15, 0.35)

    if kind == "iron_creak":
        d = dur
        t = time_axis(d)
        f = 92.0 + 28.0 * np.sin(2 * np.pi * 0.8 * t)
        sig = modal(bp(saturate(sweep(f), 2.2), 140.0, 760.0), [(220, 0.18, 0.5), (490, 0.12, 0.35)])[: len(t)]
        return fade(norm(sig * env_ar(d, 0.25, 0.55), 0.68), 0.1, 0.25)

    if kind == "light_ignite":
        d = 1.15
        t = time_axis(d)
        relay = modal(hp(noise(0.015, rng), 300.0) * env_exp(0.015, 0.003), [(280, 0.06, 0.7), (920, 0.03, 0.4)])[: len(t)]
        bloom = (np.sin(2 * np.pi * 220 * pitch * t) * 0.45 + np.sin(2 * np.pi * 440 * pitch * t) * 0.25) * env_ar(d, 0.08, 0.85)
        sig = np.pad(relay, (0, max(0, len(t) - len(relay))))[: len(t)] * 0.75 + bloom * 0.45
        return fade(norm(sig, 0.82), 0.004, 0.25)

    if kind == "beacon_hum":
        d = dur
        t = time_axis(d)
        hum = (np.sin(2 * np.pi * 110.0 * t) * 0.35 + np.sin(2 * np.pi * 165.0 * t) * 0.18) * (0.75 + 0.25 * np.sin(2 * np.pi * 0.35 * t))
        return fade(norm(hum * env_ar(d, 0.8, 1.5), 0.48), 0.3, 1.0)

    return None


def main():
    ev_data = json.load(open("audio/events.json", encoding="utf-8"))
    dur = float(ev_data["dur"])
    events = ev_data["ev"]
    rng = make_rng(1889)

    vo = bus(dur)
    fx = bus(dur)
    amb = bus(dur)

    # 1. Indonesian documentary narration
    narr = compress(load_wav("audio/narration.wav", target_sr=SR, mono=True), threshold=0.28, ratio=3.0)
    add(vo, narr, at_sec=LEAD_IN, gain=0.95, pan=0.0)

    # 2. Physics-driven foley & scene-locked ambience
    matched = 0
    unmatched = []
    for e in events:
        if str(e["type"]).startswith("amb_"):
            bed = build_ambience(e, rng)
            if bed is not None:
                matched += 1
                add(amb, bed, at_sec=e["t"], gain=float(e.get("v", 1.0)) * 0.26)
            else:
                unmatched.append(e["type"])
            continue

        sig = build_sfx(e, rng)
        if sig is not None:
            matched += 1
            add(fx, sig, at_sec=e["t"], gain=float(e.get("v", 1.0)) * 0.56, pan=float(e.get("pan", 0.0)))
        else:
            unmatched.append(e["type"])

    fx = room(fx, size=0.38, mix=0.18, damp=0.55)
    amb = duck(amb, vo, amount=0.52, threshold=0.02, hold=0.22, smooth=0.18)

    mix = limit(vo + fx + amb, ceiling=0.94)
    save_wav("audio/mix.wav", mix, SR)

    db = lambda b: 20.0 * np.log10(np.sqrt(np.mean(b ** 2)) + 1e-9)
    print(f"events {matched}/{len(events)} | vo {db(vo):.1f}dB | fx {db(fx):.1f}dB | amb {db(amb):.1f}dB")
    if unmatched:
        print(f"UNMATCHED EVENTS: {unmatched}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
