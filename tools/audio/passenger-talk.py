#!/usr/bin/env python3
"""Render fictional Headway passengers from scratch with local Kokoro (no voice cloning).

Install kokoro-onnx==0.4.9, espeakng-loader==0.2.4 and numpy. Download
the v1.0 INT8 weights and style bank from the upstream model-files-v1.1 release.
No models or private input recordings belong in the archive.
"""
import argparse
import json
from pathlib import Path
import subprocess
import wave

import numpy as np

SAMPLE_RATE = 24000
# Distinct voices and reading speeds; pairs can be different registers.
# These are ordinary fragments rather than jokes, exposition or directions
# spoken to the player. No chatter claims to be the conductor.
EXCHANGES = [
    (("af_heart", 1.07, "Did you grab your jacket?"), ("am_adam", 1.10, "Yeah, it's in my bag.")),
    (("am_michael", 1.02, "I can move over."), ("af_nicole", 1.08, "Oh, thanks.")),
    (("af_bella", 1.11, "You want the window?"), ("af_sarah", 1.05, "No, I'm good here.")),
    (("am_echo", 1.04, "Did you ever find that place?"), ("am_fenrir", 1.08, "Yeah. It's around the corner.")),
    (("af_sarah", 1.08, "Do you know what time it closes?"), ("am_echo", 1.07, "I think we have time.")),
    (("am_michael", 1.10, "Oh, are those yours?"), ("af_heart", 1.11, "Yeah, let me grab those.")),
    (("af_nicole", 1.11, "It's easier if we walk."), ("af_bella", 1.13, "Okay. Which way?")),
    (("am_adam", 1.10, "That was the last one, right?"), ("am_michael", 1.12, "No, there's one more.")),
    (("af_heart", 1.12, "I thought you meant tomorrow."), ("am_echo", 1.09, "No, I'm free this afternoon.")),
    (("am_fenrir", 1.04, "Did you order it already?"), ("af_sarah", 1.08, "Not yet. You want anything?")),
    (("af_sarah", 1.10, "I think it's in my other bag."), ("af_heart", 1.15, "Here, you can use mine.")),
    (("am_echo", 1.05, "I'll meet you out front."), ("am_adam", 1.09, "Okay, I'll text you.")),
    (("af_nicole", 1.12, "How far do we have to walk?"), ("am_michael", 1.09, "It's a couple blocks.")),
    (("am_adam", 1.12, "I finally took it back."), ("af_bella", 1.16, "Oh, the blue one?")),
    (("af_heart", 1.10, "Do you have room there?"), ("af_nicole", 1.04, "Hang on. There you go.")),
    (("am_fenrir", 1.02, "Was it raining when you left?"), ("am_echo", 1.15, "A little bit, yeah.")),
    (("af_bella", 1.14, "The second one on the left."), ("am_michael", 1.14, "Oh, I know where you mean.")),
    (("am_michael", 1.08, "Should we go straight there?"), ("af_sarah", 1.12, "Let's get coffee first.")),
    (("af_sarah", 1.13, "I can take that if you want."), ("af_nicole", 1.13, "Oh. Yeah, thanks.")),
    (("am_adam", 1.05, "I don't mind waiting."), ("am_fenrir", 1.11, "It won't be very long.")),
    (("af_nicole", 1.09, "The one you showed me before?"), ("am_echo", 1.12, "Yeah, just like that.")),
    (("am_echo", 1.10, "Did you bring the receipt?"), ("af_heart", 1.14, "I have it on my phone.")),
    (("af_bella", 1.09, "Are you getting off here?"), ("af_sarah", 1.08, "Not until the next one.")),
    (("am_fenrir", 1.07, "I can take the other one."), ("am_michael", 1.10, "Okay, that's easier.")),
    (("af_heart", 1.12, "Oh, I didn't see that."), ("am_adam", 1.10, "It just came through.")),
    (("am_michael", 1.09, "How'd it go this morning?"), ("af_nicole", 1.10, "Pretty well, actually.")),
    (("af_nicole", 1.10, "This seat isn't taken."), ("af_bella", 1.13, "That's okay. I'm standing.")),
    (("am_adam", 1.07, "Where'd you leave it?"), ("am_echo", 1.13, "On the table, I think.")),
    (("af_sarah", 1.07, "I'll hold the bag for you."), ("am_fenrir", 1.10, "No, I'm all set.")),
    (("am_echo", 1.10, "Did I tell you about Friday?"), ("af_bella", 1.08, "No. What happened?")),
    (("af_bella", 1.10, "I took the long way home."), ("af_heart", 1.14, "Oh, through the park?")),
    (("am_fenrir", 1.12, "The book's in your bag."), ("am_adam", 1.13, "I thought I left it at home.")),
]
SOLOS = [
    ("af_nicole", 1.09, "Excuse me, sorry."),
    ("am_adam", 1.16, "Sorry. Coming through."),
    ("af_heart", 1.16, "I'm just gonna stand here."),
    ("am_michael", 1.13, "Oop. Sorry about that."),
    ("af_sarah", 1.12, "Oh, this is my stop."),
    ("am_fenrir", 1.12, "Excuse me, thanks."),
    ("af_bella", 1.14, "Is anyone sitting here?"),
    ("am_echo", 1.09, "Do you mind if I sit?"),
]


def prep(x):
    """Trim excessive bookend silence, retain attack/breath, match speaking effort."""
    x = np.asarray(x, dtype=np.float64).copy()
    frames = len(x)//240
    rms = np.sqrt(np.mean(x[:frames*240].reshape(-1, 240)**2, axis=1))
    voiced = np.flatnonzero(rms > max(.002, rms.max()*.035))
    if not len(voiced):
        raise RuntimeError("empty model output")
    start = max(0, (int(voiced[0])-3)*240)
    end = min(len(x), (int(voiced[-1])+8)*240)
    # Exclude machine noise/silence from level matching. Retain differences
    # within a voice and limit only rare overshoots with mild headroom.
    gain = .091/np.sqrt(np.mean(rms[voiced]**2))
    x = x[start:end]*np.clip(gain, .42, 2.6)
    x = .7*np.tanh(x/.7)
    x[:120] *= np.linspace(0, 1, 120)
    x[-384:] *= np.linspace(1, 0, 384)
    return x


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--model", type=Path, required=True)
    p.add_argument("--voices", type=Path, required=True)
    p.add_argument("--output", type=Path, default=Path("assets/audio"))
    p.add_argument("--work", type=Path, required=True)
    args = p.parse_args()
    args.work.mkdir(parents=True, exist_ok=True)
    args.output.mkdir(parents=True, exist_ok=True)
    import os
    import espeakng_loader
    os.environ['PHONEMIZER_ESPEAK_LIBRARY'] = espeakng_loader.get_library_path()
    os.environ['ESPEAK_DATA_PATH'] = espeakng_loader.get_data_path()
    import onnxruntime as ort
    from kokoro_onnx import Kokoro
    options = ort.SessionOptions()
    options.intra_op_num_threads = min(5, os.cpu_count() or 1)
    options.inter_op_num_threads = 1
    session = ort.InferenceSession(str(args.model), sess_options=options,
        providers=["CPUExecutionProvider"])
    model = Kokoro.from_session(session, str(args.voices))
    tokens_key = session.get_inputs()[0].name
    if session.get_inputs()[2].type != "tensor(float)":
        raise ValueError("Expect a Kokoro v1.0 export with a floating-point speed.")
    def synthesize(words, voice, speed):
        tokens = model.tokenizer.tokenize(model.tokenizer.phonemize(words, "en-us"))
        style = model.get_voice_style(voice)[len(tokens)]
        # Kokoro ONNX 0.4.9 assumes input_ids implies int32 speed. The v1.1
        # quantized export uses input_ids and float32 speed.
        return session.run(["waveform"], {
            tokens_key: np.array([[0,*tokens,0]], dtype=np.int64),
            "style": np.asarray(style,dtype=np.float32),
            "speed": np.array([speed], dtype=np.float32),
        })[0], SAMPLE_RATE
    config = {"pairs": [], "solos": []}
    for bank in range(4):
        pairs = EXCHANGES[bank*8:(bank+1)*8]
        solos = SOLOS[bank*2:(bank+1)*2]
        pcm = [np.zeros(3840)]
        offset = len(pcm[0])
        entries = []
        for n, (voice, speed, words) in enumerate([x for pair in pairs for x in pair]+solos):
            audio, rate = synthesize(words, voice, speed)
            if rate != SAMPLE_RATE:
                raise ValueError(f"unexpected sample rate {rate}")
            y = prep(audio)
            if not .42 < len(y)/rate < 3.35:
                raise ValueError(f"unexpected timing: {words} {len(y)/rate}")
            entries.append([bank, round(offset/rate, 5), round(len(y)/rate, 5), voice])
            pcm.extend([y, np.zeros(6240)])
            offset += len(y)+len(pcm[-1])
            print(f"{bank}:{n:2d} {voice:12s} {len(y)/rate:.2f} {words}", flush=True)
        name = f"passenger-talk-{bank}"
        wav = args.work/(name+".wav")
        with wave.open(str(wav), "wb") as f:
            f.setnchannels(1)
            f.setsampwidth(2)
            f.setframerate(SAMPLE_RATE)
            f.writeframes(np.round(np.concatenate(pcm)*32767).astype("<i2").tobytes())
        subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-i", str(wav),
            "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "40k", str(args.output/(name+".mp3"))], check=True)
        config["pairs"].extend([entries[k:k+2] for k in range(0, len(pairs)*2, 2)])
        situations = ("any", "standing", "standing", "any", "slow", "any", "standing", "standing")
        config["solos"].extend([x+[s] for x,s in zip(entries[len(pairs)*2:], situations[bank*2:(bank+1)*2])])
    (args.output/"passenger-talk.json").write_text(json.dumps(config, separators=(",",":"))+"\n")
    transcripts = {"pairs":EXCHANGES, "solos":SOLOS}
    (args.work/"passenger-transcript.json").write_text(json.dumps(transcripts, indent=2)+"\n")


if __name__ == "__main__":
    main()
