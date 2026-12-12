# Heading font

Anek Bangla, copyright 2021 The Anek Project Authors (https://github.com/EkType/Anek), under the SIL Open Font License 1.1 (https://openfontlicense.org).

The file here is Google Fonts' Bengali piece with the weight range narrowed from 100-800 to 600-700, the only weights headings use: 156 KB became 100 KB. Nothing else was changed. English letters use Public Sans, set in `src/app/layout.tsx`.

To make it again from the downloaded original, with Python's `fonttools` and `brotli`:

```python
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
font = instancer.instantiateVariableFont(TTFont("original.woff2"), {"wght": (600, 700)})
font.flavor = "woff2"
font.save("narrowed.woff2")
```
