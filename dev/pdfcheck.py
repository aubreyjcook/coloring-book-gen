"""Dev tool: inspect print-test.pdf — decompress each page content
stream and report what it draws (image paint ops, text, sizes)."""
import re, zlib

data = open(r'dev\screenshots\print-test.pdf', 'rb').read()

# Split into indirect objects
objects = {}
for m in re.finditer(rb'(\d+)\s+(\d+)\s+obj(.*?)endobj', data, re.S):
    num = int(m.group(1))
    objects[num] = m.group(3)

pages = []
for num, body in objects.items():
    if re.search(rb'/Type\s*/Page[^s]', body) and b'/Parent' in body:
        mb = re.search(rb'/MediaBox\s*\[([^\]]+)\]', body)
        contents = re.findall(rb'/Contents\s+(\d+)\s+\d+\s+R', body)
        pages.append((num, mb.group(1) if mb else b'?', contents))

print('pages found:', len(pages))
for pnum, mb, contents in pages:
    print(f'--- page obj {pnum} | MediaBox {mb.decode()} | contents {contents}')
    for cnum in contents:
        cbody = objects.get(int(cnum), b'')
        stream = re.search(rb'stream\r?\n(.*?)endstream', cbody, re.S)
        if not stream:
            print(f'   content {cnum}: NO STREAM (len {len(cbody)})')
            continue
        raw = stream.group(1)
        try:
            dec = zlib.decompress(raw)
        except Exception:
            dec = raw
        n_img = dec.count(b' Do')
        texts = re.findall(rb'\((.*?)\)\s*Tj', dec)
        texts += re.findall(rb'\[(.*?)\]\s*TJ', dec)
        print(f'   content {cnum}: {len(dec)}B decompressed | image paints: {n_img} | text ops: {len(texts)}')
        for t in texts[:6]:
            print('      text:', t[:80])
