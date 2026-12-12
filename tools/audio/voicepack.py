#!/usr/bin/env python3
"""Build replayable, non-cloned US-English PA clips from official MBTA GTFS."""
import argparse
import csv
import io
import json
import os
import subprocess
import time
import wave
import zipfile
from pathlib import Path

import numpy as np
import onnxruntime as ort
from kokoro_onnx import Kokoro

ROUTES = {"Red", "Orange", "Blue", "Green-B", "Green-C", "Green-D", "Green-E", "Mattapan"}
RATE = 24000
PAD = np.zeros(round(0.105 * RATE), np.float32)

# Edits are made before G2P, not shown in the visual UI.
PRON = {
    "Charles/MGH": "Charles, M G H",
    "JFK/UMass": "J F K, U Mass",
    "Kendall/MIT": "Kendall, M I T",
    "Medford/Tufts": "Medford, Tufts",
    "Science Park/West End": "Science Park, West End",
    "Bowdoin": "Bowden",
    "Brigham Circle": "Brigum Circle",
    "FENWAY": "Fenway",
    "Hawes Street": "Haws Street",
    "Revere Beach": "Reveer Beach",
    "Lechmere": "Leech-meer",
    "Braintree": "Brain Tree",
    "Brookline": "Brook line",
    "Ruggles": "Rugguls",
    "Savin Hill": "Savin Hill",
    "Worcester": "WUSS-ter",
}
IPA = {
    "Alewife": "ˈeɪlwˌaɪf",
    "Wollaston": "wˈʊləstən",
    "Magoun": "məɡˈuːn",
    "Quincy": "kwˈɪnzi",
}
EXTRAS = {
    "left": "Doors will open on the left.",
    "right": "Doors will open on the right.",
    "both": "Doors will open on both sides.",
    "close": "Please stand clear of the closing doors.",
    "parkElevatorLight": "For elevator access, exit to the right.",
    "eBranch": "Outbound passengers for the E Branch, change here at Copley.",
    "parkElevator": "For elevator service, please exit on the left onto the center platform.",
    "northGreen": "Change here for the Orange Line, commuter rail, and Amtrak.",
    "northOrange": "Change here for the Green Line, commuter rail, and Amtrak.",
    "end": "This is the last stop. All passengers, please exit the train.",
    "board": "Welcome aboard.",
    "airport": "Change here for shuttle buses to Logan Airport terminals.",
    "mattapan": "Change here for the Mattapan Trolley.",
    "rail": "Change here for commuter rail and Amtrak.",
    "commuter": "Change here for commuter rail.",
    "south": "Change here for the Silver Line, commuter rail, and Amtrak.",
}
for line in ["Red", "Orange", "Blue", "Green"]:
    EXTRAS["x" + line.lower()] = f"Change here for the {line} Line."

def gtfs(path):
    z = zipfile.ZipFile(path)
    def rows(name):
        with z.open(name + ".txt") as f:
            yield from csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig"))
    trips = {r["representative_trip_id"]: r["route_id"] for r in rows("route_patterns") if r["route_id"] in ROUTES}
    names = {r["stop_id"]: r["stop_name"] for r in rows("stops")}
    result = {"rapid": set(), "light": set(), "pcc": set()}
    goals = {"rapid": set(), "light": set(), "pcc": set()}
    group = lambda r: "light" if r.startswith("Green") else "pcc" if r == "Mattapan" else "rapid"
    for r in rows("stop_times"):
        route = trips.get(r["trip_id"])
        if route:
            result[group(route)].add(names[r["stop_id"]])
    for r in rows("trips"):
        route = trips.get(r["trip_id"])
        if route:
            goals[group(route)].add(r["trip_headsign"])
    return result, goals

def normalize(text):
    if text in PRON:
        return PRON[text]
    for old, new in PRON.items():
        if text.startswith(old + " "):
            return new + text[len(old):]
    return text

def utterances(stations, goals, style):
    for s in sorted(stations):
        v = normalize(s)
        yield f"next:{s}", f"Next stop, {v}."
        if style != "pcc":
            yield f"approach:{s}", f'{"Entering" if style == "rapid" else "Approaching"} {v}.'
        yield f"arrive:{s}", f"{v}!" if style == "pcc" else f"This is {v}."
    for h in sorted(goals):
        yield f"to:{h}", f"The destination of this train is {normalize(h)}."
    for key, text in EXTRAS.items():
        yield key, text

def prepare(x):
    x = np.asarray(x, dtype=np.float32)
    # Normalize active speech, not its leading or trailing silence.
    x -= np.mean(x)
    zi = np.flatnonzero(abs(x) >= np.max(abs(x)) * .012)
    if not len(zi): raise ValueError("empty utterance")
    x = x[max(0,zi[0]-480):min(len(x),zi[-1]+961)]
    rms = np.mean(x ** 2) ** .5
    x *= min(.105 / max(.0001, rms), .90 / np.max(abs(x)))
    fade = 158
    x[:fade] *= np.linspace(0,1,fade)
    x[-fade:] *= np.linspace(1,0,fade)
    return x

def main():
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("--gtfs", required=True)
    a.add_argument("--models", type=Path, required=True)
    a.add_argument("--cache", type=Path, required=True)
    a.add_argument("--out", type=Path, required=True)
    a.add_argument("--style", choices=("rapid","light","pcc"))
    opt = a.parse_args()
    stations, goals = gtfs(opt.gtfs)
    s = ort.SessionOptions()
    s.intra_op_num_threads = int(os.getenv("AUDIO_ORT_THREADS", "2"))
    s.inter_op_num_threads = 1
    sess = ort.InferenceSession(str(opt.models / "kokoro-v1.0.int8.onnx"), sess_options=s, providers=["CPUExecutionProvider"])
    talk = Kokoro.from_session(sess, str(opt.models / "voices-v1.0.bin"))
    opt.out.mkdir(parents=True, exist_ok=True)
    opt.cache.mkdir(parents=True, exist_ok=True)
    for style in ((opt.style,) if opt.style else ("rapid","light","pcc")):
        voice, pace = {"rapid":("am_michael",1.08), "light":("af_heart",.99), "pcc":("am_fenrir",1.00)}[style]
        offset = len(PAD)
        bank = [PAD]
        cues = {}
        chunks = []
        def write_chunk():
            signal = np.concatenate(bank)
            name=f"{style}-{len(chunks):02d}"
            fname=opt.out / f"{name}.mp3"
            subprocess.run(["ffmpeg","-nostdin","-v","error","-f","f32le","-ar",str(RATE),"-ac","1","-i","pipe:", "-codec:a","libmp3lame","-b:a","40k","-write_xing","1", "-y",str(fname)], input=signal.tobytes(),check=True)
            chunks.append(name)
        start = time.perf_counter()
        for idx,(key,phrase) in enumerate(utterances(stations[style],goals[style],style)):
            import hashlib
            patch = {word: sound for word,sound in IPA.items() if word in phrase}
            phonemes = None
            if patch:
                phonemes = talk.tokenizer.phonemize(phrase,lang="en-us")
                for word, sound in patch.items():
                    generated=talk.tokenizer.phonemize(word,lang="en-us")
                    if generated not in phonemes:
                        raise ValueError(f"Cannot replace {word!r} / {generated!r} in {phonemes!r}")
                    phonemes=phonemes.replace(generated,sound)
            signature=f'{voice}:{pace}:{phrase}' + (f':{phonemes}' if phonemes else "")
            file = opt.cache / (hashlib.sha256(signature.encode()).hexdigest()+".npy")
            if file.exists():
                take = np.load(file)
            else:
                take, rate = talk.create(phonemes or phrase, voice=voice, speed=pace, lang="en-us", is_phonemes=phonemes is not None)
                if rate != RATE: raise ValueError(f"Unexpected synthesis rate {rate}")
                take = prepare(take)
                np.save(file,take)
            if offset > RATE*46:
                write_chunk()
                bank=[PAD]
                offset=len(PAD)
            cues[key] = [len(chunks),round(offset/RATE, 5),round(len(take)/RATE,5)]
            bank.extend([take,PAD])
            offset += len(take)+len(PAD)
            if idx % 25 == 0: print(style, idx, key, round(time.perf_counter()-start,1), flush=True)
        write_chunk()
        metadata={"cues":cues,"chunks":chunks}
        (opt.out / f"{style}.json").write_text(json.dumps(metadata, ensure_ascii=False, separators=(",",":")) + "\n")
        print(style, len(cues), len(chunks), round(time.perf_counter()-start,1), flush=True)

if __name__ == "__main__":
    main()
