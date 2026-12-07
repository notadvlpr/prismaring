# PrismaRing

A dual-mode **Anti-All-Pass & Negative Group Delay Spectral Pre-Ringer** patch for [Cmajor](https://cmajor.dev/)[cite: 5].

It started as a super-disperser concept and grew to include heavy linear EQ style pre-ringing, paired with a UI and logo based on a Figma sketch (with missing UI elements completed with AI)[cite: 3, 4, 5]. Generated with **Gemini 4 Hydrogen**.

## How to Use

1. **Download Cmajor:** Install the Cmajor tools/plugin from [cmajor.dev](https://cmajor.dev/).
2. **Download the code:** Clone this repository or download and unzip the release files (keep `PrismaRing.cmajorpatch`, `PrismaRing.cmajor`, and `index.js` in the same folder)[cite: 3, 4, 5].
3. **Load the patch:** Open `PrismaRing.cmajorpatch` in Cmajor or load into the Cmajor plugin in your host/DAW[cite: 5].

## Known Limitations & Notes

* **Latency reporting:** Because this is shipped as a Cmajor patch inside a wrapper rather than a standalone compiled plugin, host latency compensation/reporting does not work here (less or non noticable on my other plugins as this one has a lot of latency)[cite: 4, 5].
* **UI quirks:** The UI has some rough edges (including window/drag behavior shared across my Cmajor patches) that are intentionally unfixed in this quick release.
* **The code is full of typical for AI weird terms, technobabble or general verbosity.

## Roadmap

* Export and ship native **VST3** and **CLAP** builds in a future release.
* Maybe add ability to change FFT bin count.

## License

MIT