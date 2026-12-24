"""Sisipkan klasemen baru (multistage & swiss) ke halaman turnamen tanpa menimpa isinya."""
import pathlib
import re
import sys

PAGE = pathlib.Path("frontend/src/app/tournaments/[id]/page.tsx")
raw = PAGE.read_bytes().decode("utf-8")
crlf = "\r\n" in raw
s = raw.replace("\r\n", "\n")

if "@/components/Standings" in s:
    sys.exit("Klasemen sudah terpasang, tidak ada yang diubah.")

tree = re.search(r"<BracketTree\b.*?/>", s, re.S)
row = s.find("leaderboard.map(")
start, end = s.rfind("<table", 0, row), s.find("</table>", row)
imp = re.search(r"^import .*BracketTree.*\n", s, re.M)
if not (tree and imp) or min(row, start, end) < 0:
    sys.exit("GAGAL: bentuk halaman berbeda. Kirim file page.tsx itu ke chat.")


def prop(name):
    found = re.search(r"\b" + name + r"=\{([^{}]+)\}", tree.group(0))
    return found.group(1) if found else None


fmt, matches, select = prop("format"), prop("matches"), prop("onSelectTeam")
if not (fmt and matches):
    sys.exit("GAGAL: properti bracket tidak dikenali. Kirim file page.tsx itu ke chat.")
end += len("</table>")
extra = f" onSelectTeam={{{select}}}" if select else ""
new = (
    f'{{{fmt} === "multistage" || {fmt} === "swiss_system" ? (\n'
    f"<Standings rows={{leaderboard}} format={{{fmt}}} matches={{{matches}}}{extra} />\n"
    f") : (\n{s[start:end]}\n)}}"
)
s = s[:start] + new + s[end:]
s = s.replace(imp.group(0), imp.group(0) + 'import { Standings } from "@/components/Standings";\n', 1)
PAGE.write_bytes((s.replace("\n", "\r\n") if crlf else s).encode("utf-8"))
print("Klasemen terpasang.")
