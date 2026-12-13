# Withheld from this record

The sitting's step 3 printed the key check's account line, which is account data. By the owner's ruling, it is
withheld here: in each of the three files below, everything after
`key check: accepted; ` on that line is replaced by `[withheld]`, and no other byte of the file is changed.

| File | sha256 as the sitting wrote it | sha256 as committed |
|---|---|---|
| `sitting/sitting.json` | `5c08bba7b48d5071d10afa3369a9135fee41ae63312ec544fc6ec4348f5e29b4` | `4fa44377c53f87fa982b0ddeda996266ef967050fb0e3788121fa678afd19297` |
| `sitting/step-3.out` | `ea463866fb6e1ce7519da0d6daad612c413201b58e49d226432021be244a4380` | `f93d1f30807d46abf602824d5befa912445dc0f8b0a1c3c234710f4accfeaf39` |
| `sitting/step-6.out` | `d6bafdd31bd3bc162a863b17c6e2460b4cf2eafafb9eef18bad243c31ab5488d` | `e6dbb101fb1f2f20178e0529734c7d009874c8a557a0c4189c2e06547d2c6e94` |

`sitting/sitting.json` records each step's output hash as the sitting wrote it (`.steps[].sha256`), so its
entries for steps 3 and 6 name the first column, not the committed files. Every other file of this record is
byte-equal to the sitting's.
