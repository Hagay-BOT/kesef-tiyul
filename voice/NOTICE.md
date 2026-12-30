# התמלול

הקבצים `he.tzf.gz`, `tinyasr.wasm` ו-`tinyasr-relaxed.wasm` הם של TinyASR (https://github.com/dkaraush/tinyasr), ברישיון Apache 2.0 (הקובץ LICENSE), והם כאן בלי שינוי.
המודל אומן בעיקר על YODAS v3 (ESPnet, CC BY 3.0).
`silero_vad.onnx.gz` הוא Silero VAD (https://github.com/snakers4/silero-vad), ברישיון MIT, בלי שינוי.
`core.js` ו-`worker.js` נכתבו כאן. `core.js` משנה בזיכרון, בזמן ריצה בלבד, את ההטיה של טוקני הספרות, כדי לתמלל קטע פעם שנייה במילים.

## Silero VAD, MIT License

Copyright (c) 2020-present Silero Team

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
