# Heading font

Anek Bangla, copyright 2021 The Anek Project Authors (https://github.com/EkType/Anek), under the SIL Open Font License 1.1 (https://openfontlicense.org).

The two files here are Google Fonts' Bengali and Latin pieces with the weight range narrowed from 100-800 to 600-700, the only weights headings use: 156 KB became 100 KB and 43 KB became 30 KB. Nothing else was changed.

To make them again from the downloaded originals, with Python's `fonttools` and `brotli`:

```python
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
font = instancer.instantiateVariableFont(TTFont("original.woff2"), {"wght": (600, 700)})
font.flavor = "woff2"
font.save("narrowed.woff2")
```
