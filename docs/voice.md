# The voice of the core

When the core comes online it says one line, in the language of the page. Both languages are spoken in the same synthetic voice ("joe"). The lines were made offline with free text-to-speech models whose licences allow publishing the audio. No real person's voice was recorded or imitated.

| File | Line | Made with | Licence |
| --- | --- | --- | --- |
| `public/voice/core-en.mp3` (8.9 s) | "Systems check complete. Good to see you. I am Core, the system behind this portfolio, and everything is fully operational." | [Piper](https://github.com/rhasspy/piper), voice `en_US-joe-medium` (male, US) | voice: CC0 |
| `public/voice/core-pl.mp3` (7.6 s) | "Sprawdzanie systemów zakończone. Dobrze cię widzieć. Jestem Rdzeń, system tego portfolio, i wszystko działa bez zarzutu." | [Chatterbox Multilingual](https://github.com/resemble-ai/chatterbox) (Resemble AI), with a Piper joe recording as its reference voice: joe speaking Polish | model: MIT; reference voice: CC0 |

- Piper itself is GPL-3.0 software. That licence does not cover the audio it produces; the voice model's licence (above) applies.
- Chatterbox is MIT licensed, both code and weights. It adds an inaudible watermark (Perth) that marks the audio as generated.
- The lines are original; they are not quotes.

## How the page plays it

The sound of the core is generated in the browser with the Web Audio API (`src/core/audio.ts`). The voice file is the only recorded sound. It plays only after a visitor clicks "Activate core" and only while the sound is on in the HUD. It goes through a light "AI" filter (`speak`): no rumble, a little presence, a faint doubled copy that wavers slowly, and a short, quiet echo. While it speaks, its loudness makes the core pulse (`voiceLevel`).

## Regenerating

**English (Piper, Python 3.13 is fine):**

```bash
pip install piper-tts
# download en_US-joe-medium.onnx and .onnx.json from https://huggingface.co/rhasspy/piper-voices
echo "Systems check complete. Good to see you. I am Core: the system behind this portfolio, and everything is fully operational." > line.txt
PYTHONUTF8=1 piper -m en_US-joe-medium.onnx -i line.txt -f en.wav --length-scale 1.12 --sentence-silence 0.3
```

- The line is written with a colon after "I am Core" for Piper; with a comma the words run together.
- `PYTHONUTF8=1` matters on Windows. Without it the input file is read in the system code page, and letters such as "ń" are mispronounced.

**Polish (Chatterbox, Python 3.11, `pip install chatterbox-tts "setuptools<81"`; the model is a few GB):**

```python
import torch, torchaudio
from chatterbox.mtl_tts import ChatterboxMultilingualTTS

model = ChatterboxMultilingualTTS.from_pretrained(device="cpu")
torch.manual_seed(1)  # each seed gives a different take
wav = model.generate(
    "Sprawdzanie systemów zakończone. Dobrze cię widzieć. Jestem Rdzeń, system tego portfolio, i wszystko działa bez zarzutu.",
    language_id="pl", audio_prompt_path="joe-reference.wav",  # a short Piper joe recording
    exaggeration=0.35, cfg_weight=0.3,
)
torchaudio.save("pl.wav", wav, model.sr)
```

**Both, after generating:**

1. Check each take with speech recognition (faster-whisper, model "small") to catch clearly wrong words. Recognition of "Rdzeń" and "I am Core" flips with even small changes to the file, so a doubtful result is judged by ear.
2. Cut the take from 0.15 s before the first sound over 1.5 % of the peak to 0.3 s after the last sound over 4 %.
3. Level the speech to an RMS of 0.2, with a soft limit on the peaks. `VOICE_RMS` in `src/core/audio.ts` assumes this level.
4. Save as mono MP3 with [soundfile](https://github.com/bastibe/python-soundfile) (`sf.write("core-en.mp3", audio, rate, format="MP3", compression_level=0.45)`), at the model's own sample rate (Piper 22.05 kHz, Chatterbox 24 kHz). Each file is about 100 KB.
