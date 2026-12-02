import re,sys,pathlib
docs=pathlib.Path(sys.argv[1]); out=pathlib.Path(sys.argv[2])
def blocks(f): return re.findall(r"```js\n(.*?)```", (docs/f).read_text(), re.S)
b1=[b for b in blocks('01-opencv-js-functions-and-loading.md') if 'function lineArt(' in b]
b2=blocks('02-webassembly-memory-and-workers.md')
w=[b for b in b2 if b.lstrip().startswith('// cv-worker.js')]
e=[b for b in b2 if 'class CvEngine' in b]
assert len(b1)==1 and len(w)==1 and len(e)==1, (len(b1),len(w),len(e))
(out/'js/line-art.js').write_text(b1[0])
(out/'cv-worker.js').write_text(w[0])
(out/'js/engine.js').write_text(e[0]+"\nself.CvEngine = CvEngine;\n")
print('extracted', len(b1[0]), len(w[0]), len(e[0]))
