"""Validate a complete 24 fps game capture and export it with its Web Audio mix.

Run after tools/doorway-film.mjs --film. Needs FFmpeg and FFprobe with libx264,
NumPy, Pillow, Node and the same Chromium dependencies as the capture.
"""
import json
import os
import re
import subprocess
from hashlib import sha256
from pathlib import Path

import numpy as np
from PIL import Image

os.chdir(Path(__file__).resolve().parents[1])
name = os.getenv("STAGE", "doorway-film")
assert re.fullmatch("[a-zA-Z0-9_-]+", name)
root = Path("qa/motion") / name
read = lambda p: json.loads((root / p).read_text())
info = read("render.json")
assert not info["test"], "Keyframes from --probe are not a movie"
fps = info["fps"]
count = fps * info["duration"]
assert fps == 24 and count == 408
poses = read("poses.json")
trace = read("trace.json")
events = read("crossing.json")
assert len(trace["frames"]) == len(poses) == count
assert 0 < events["cross"] < events["exit"] < events["close"] < events["depart"] < count
assert poses[-1]["location"] == "platform" and poses[-1]["v"] > 1.4
assert not any(q.get("muted") for q in trace["frames"])

# Check every rendered image before encoding. Maintain a compact frame log
# for repeatable inspection of high-motion cuts and suspected duplicates.
rows = []
previous = None
for i in range(count):
    p = root / f"{i:04d}.jpg"
    with Image.open(p) as im:
        assert im.size == (info["width"], info["height"]), i
        a = np.asarray(im.convert("RGB"), dtype=np.float32)
    delta = float(np.mean(np.abs(previous - a))) if previous is not None else 0.0
    mean, std = float(a.mean()), float(a.std())
    assert 10 < mean < 252 and std > 8, f"invalid or blank frame {i}"
    rows.append([i, mean, std, delta, poses[i]["turn"], poses[i]["gap"]])
    previous = a
metrics = np.array(rows)
np.savetxt(root / "frames.csv", metrics, fmt="%.6f", delimiter=",",
           header="frame,mean,std,mean_delta,turn_deg_s,crowd_gap_m")
duplicates = np.flatnonzero(metrics[1:, 3] == 0) + 1
assert len(duplicates) == 0, f"repeated neighbours: {duplicates}"
print("Render:", count, "distinct successive frames. Greatest shifts:",
      metrics[:, 3].argsort()[:-6:-1].tolist())

# The same game audio engine is replayed offline on Web Audio's sample clock.
wav = root / "ride.wav"
proc = subprocess.run(["node", "tools/audio/from-trace.mjs", str(root / "trace.json"), str(wav)],
                      check=True, capture_output=True, text=True)
report = json.loads(proc.stdout)
(root / "audio.json").write_text(json.dumps(report, indent=2))
assert report["sampleCount"] == 48000 * count // fps and report["channels"] == 2
assert report["maxFrameErrorMs"] < 3.0 and report["networkCalls"] == 0
assert not report["warnings"] and all(v["accepted"] for v in report["events"])
assert report["events"][0]["station"] == "Kendall/MIT"
assert report["traceSha256"] == sha256((root / "trace.json").read_bytes()).hexdigest()
print("Web Audio:", report["sampleCount"], "stereo frames;", report["maxFrameErrorMs"], "ms max timing error")

catalog = json.loads(Path("assets/audio/foley.json").read_text())
credits = [
    "Headway Boston | independent 3D simulation, filmed in the game, not real-world footage.",
    "Kendall/MIT toward Braintree. The player steps off and watches the train depart. Simulated service, no cross-traffic.",
    "Transit data provided by MassDOT / MBTA. Maps: © OpenStreetMap contributors, https://www.openstreetmap.org/copyright",
    "Innerscene character bases (CC0), adapted. Public-domain historic panels. Other credits: https://github.com/isiliconx/boston",
    "Synthetic PA with Kyutai Pocket TTS, not an official or cloned voice.",
    "Audio excerpts cut, filtered, retimed and layered with synthesis by the simulator.",
    "CRRC on the Orange Line used for related door tones and an undercarriage texture, not an isolated Red Line propulsion recording:",
]
for key in ("crrc-open", "crrc-close", "crrc-locator", "orange-roll"):
    assert catalog[key]["source"] == catalog["crrc-open"]["source"]
credit = catalog["crrc-open"]
assert credit["license"] == "CC-BY-2.0"
credits += [f'{credit["title"]}; {credit["creator"]}; {credit["source"]}',
            "CC BY 2.0: https://creativecommons.org/licenses/by/2.0/",
            "Additional recordings (CC0): https://creativecommons.org/publicdomain/zero/1.0/"]
for key in ("red-roll", "red-cabin-roll", "ambient-platform", "steps-rubber", "steps-tile"):
    row = catalog[key]
    assert row["license"].startswith("CC0")
    credits.append(f'{row["title"]}, {row["creator"]}: {row["source"]}')

out = root / "Headway-Kendall-Departure.mp4"
subprocess.run([
    "ffmpeg", "-v", "error", "-y", "-framerate", str(fps), "-start_number", "0", "-i",
    str(root / "%04d.jpg"), "-i", str(wav), "-map", "0:v:0", "-map", "1:a:0", "-map_metadata", "-1",
    "-t", str(info["duration"]), "-vf",
    "scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,setsar=1",
    "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-pix_fmt", "yuv420p", "-colorspace", "bt709",
    "-color_primaries", "bt709", "-color_trc", "bt709", "-threads", "4", "-c:a", "aac", "-b:a", "224k",
    "-af", "afade=t=out:st=16.76:d=0.24", "-movflags", "+faststart", "-metadata",
    "title=Stepping off at Kendall/MIT · Headway Boston", "-metadata", "artist=Headway Boston",
    "-metadata", "comment=" + "\n".join(credits), str(out)
], check=True)
probe = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_format",
                                            "-show_streams", "-of", "json", str(out)]))
v, a = probe["streams"]
assert v["codec_name"] == "h264" and v["avg_frame_rate"] == "24/1" and int(v["nb_frames"]) == count
assert a["codec_name"] == "aac" and int(a["sample_rate"]) == 48000 and a["channels"] == 2
assert abs(float(v["duration"]) - float(a["duration"])) < .005
assert credit["source"] in probe["format"]["tags"]["comment"]
subprocess.run(["ffmpeg", "-v", "error", "-xerror", "-i", str(out), "-f", "null", "-"], check=True)
print("Wrote", out.name, out.stat().st_size, "bytes, SHA-256", sha256(out.read_bytes()).hexdigest())
