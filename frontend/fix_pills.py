import re
import pathlib

p = pathlib.Path('src/pages/inspeksi/HasilInspeksiPage.jsx')
text = p.read_text(encoding='utf-8')
# Find the exact pills div content using regex
pattern = r'<div className="hi-status-pills">.*?</div>'
replacement = """<div className="hi-status-pills">
                        {hasilList.length > 0 ? (
                           <>
                             <span className="pill-yes">✓ {yesCount} Yes</span>
                             {noCount > 0 && <span className="pill-no">✗ {noCount} Temuan</span>}
                           </>
                        ) : (
                           <span className={hasTemuan ? "pill-no" : "pill-yes"}>
                             {hasTemuan ? "✗ Terdapat Temuan" : "✓ Semua Baik"}
                           </span>
                        )}
                      </div>"""
text = re.sub(pattern, replacement, text, flags=re.DOTALL)
p.write_text(text, encoding='utf-8')
