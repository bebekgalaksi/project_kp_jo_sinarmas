import pathlib
p = pathlib.Path('src/pages/inspeksi/HasilInspeksiPage.jsx')
text = p.read_text(encoding='utf-8')

# We can just normalize `jenis` directly where it is declared!
old = "const jenis = item.jenis || item.jenis_inspeksi || '';"
new = "const jenis = (item.jenis || item.jenis_inspeksi || '').toLowerCase().replace(' ', '-');"
text = text.replace(old, new)
p.write_text(text, encoding='utf-8')
