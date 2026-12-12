"""Render one headphone sample from the game's Web Audio scene.

The inputs here are synthetic test telemetry. All raw ingredients come from
the same packaged resources and engine as the browser game, not a microphone.
Needs Chromium, Node, FFmpeg with MP3 and ffprobe.
"""
from pathlib import Path
import json
import math
import subprocess

root = Path(__file__).resolve().parents[2]
qa = root / "qa/audio"
qa.mkdir(parents=True, exist_ok=True)
source = qa / "North-Station-and-Boylston.wav"
catalog = json.loads((root / "assets/audio/foley.json").read_text())
trace = qa / "audition.json"
events = {
    44: {"kind": "platformApproach", "headsign": "Oak Grove"},
    318: {"kind": "arrive", "headsign": "Oak Grove"},
    509: {"kind": "depart", "headsign": "Oak Grove"},
    700: {"kind": "approach", "headsign": "Riverside"},
}
frames = []
for i in range(42 * 24):
    t = i / 24
    remain = max(0, 10.5 - t)
    delta = .49 * remain**2
    a = dict(route="Orange", trainId="audition-1", variant="orange", tunnel=1, section="tunnel", wet=0, time=t,
             events=[events[i]] if i in events else [], side=-1, station="North Station" if t < 21 else "Community College",
             view="platform" if t < 12.75 else "passenger", crowd=.59, speed=.98 * remain + max(0, t - 20.75) * 1.08,
             acceleration=-.98 if remain else 1.08 if t > 20.75 else 0, curve=0, trainDistance=math.hypot(2.3, delta),
             trainPan=.85 * delta / math.hypot(5, delta), trainRadialVelocity=-.98 * remain,
             walkSpeed=1.5 if .8 < t < 4.2 or 11.66 < t < 13.23 else 0, surface="tile" if t < 12.75 else "rubber",
             door=min(1, max(0, (t - 10.8) / 1.35), max(0, (20.1 - t) / 1.28)),
             doorCommand="open" if 10.8 <= t < 18.15 else "close" if 18.15 <= t < 20.1 else "")
    if t >= 28:
        across = (31.58 - t) * 21
        r = math.hypot(4.35, across)
        a.update(route="Green-D", variant="type8", trainId="audition-2", station="Boylston", side=1,
                 view="passenger", speed=max(0, 10.4 - 1.33 * max(0, t - 33.2)), acceleration=-1.33 if 33.2 < t < 41 else 0,
                 curve=min(1, max(0, (t - 32) * .88)) / 21,
                 nearby=[dict(id="passing-E", route="Green-E", speed=10.3, distance=r, pan=-4.35/r, radialVelocity=-21*across/r)])
    frames.append(a)
trace.write_text(json.dumps(dict(fps=24, frames=frames)))
report = json.loads(subprocess.check_output(["node", "tools/audio/from-trace.mjs", str(trace), str(source)], cwd=root))
(qa / "audition-report.json").write_text(json.dumps(report, indent=2))
assert not report["networkCalls"] and not report["warnings"]
assert len(report["events"]) == len(events) and all(e["accepted"] for e in report["events"])
assert report["maxFrameErrorMs"] < 3 and report["peakDbFS"] < -.7

parts = [
    "Headway Boston, an independent simulator. Chromium Web Audio capture, not a field recording.",
    "0:00 North Station, Orange Line platform. 0:13 On board toward Oak Grove. 0:28 Green Line, a passing trolley and the Boylston curve.",
    "Announcements synthesized with Kyutai Pocket TTS. No voice cloning or official MBTA voice clips.",
    "Effects are cut, filtered, looped, retimed and mixed in the game with synthesized layers.",
    "Byron A. Nash (Beantowndude316), CC BY 2.0: https://creativecommons.org/licenses/by/2.0/ .",
]
used = set()
for key in ("orange-roll", "crrc-open", "type8-roll", "type9-roll", "green-traction", "boylston-screech"):
    row = catalog[key]
    assert row["license"] == "CC-BY-2.0" and "Byron" in row["creator"]
    if row["source"] not in used:
        parts.append(f"{row['title']}: {row['source']}")
        used.add(row["source"])
parts.append("Other field and ambience layers from the game's CC0 catalog: https://creativecommons.org/publicdomain/zero/1.0/ .")
for key in ("green-screech", "green-roll", "green-brake", "ambient-boston", "ambient-platform", "orange-pa-tone", "steps-tile", "steps-rubber"):
    row = catalog.get(key)
    if row and row["license"].startswith("CC0"):
        parts.append(f"{row['title']}, {row['creator']}: {row['source']}")
target = qa / "Headway-North-Station-and-Boylston.mp3"
subprocess.run([
    "ffmpeg", "-v", "error", "-y", "-i", str(source), "-map", "0:a:0", "-map_metadata", "-1",
    "-vn", "-t", "42.0", "-af", "afade=t=out:st=41.2:d=0.80", "-c:a", "libmp3lame", "-b:a", "224k",
    "-id3v2_version", "3", "-metadata", "title=North Station / Boylston · Headway Boston",
    "-metadata", "artist=Headway Boston", "-metadata", "comment=" + "\n".join(parts), str(target)
], check=True)
tags = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format_tags=comment",
                                          "-of", "json", str(target)]))
assert all(source in tags["format"]["tags"]["comment"] for source in used)
print(f"{target.name}: {target.stat().st_size:,} bytes; {len(used)} CC BY source links embedded")
