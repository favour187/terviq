"""WCAG contrast audit for the Terviq palette, light and dark themes. Prints pairs below 4.5:1 (text)."""
def lum(h):
    h = h.lstrip("#"); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
def ratio(a, b):
    la, lb = sorted([lum(a), lum(b)], reverse=True); return (la + 0.05) / (lb + 0.05)
LIGHT = {  # text token -> hex
    "navy-800 #102A43": "#102A43", "slate-800 (#486581)": "#486581", "teal-700 #075E59": "#075E59",
    "teal-800 #064B47": "#064B47", "amber-900": "#78350F", "red-700": "#B91C1C", "emerald-900": "#064E3B", "ai #5B3FA0": "#5B3FA0",
}
LIGHT_BG = {"white": "#FFFFFF", "navy-50/offwhite #F4F8F7": "#F4F8F7", "teal-50 #DDF5EF": "#DDF5EF", "amber-50": "#FFFBEB", }
WHITE_TEXT = {"white on navy-800 #102A43": "#102A43", "white on teal-600 #087F78": "#087F78", "white on teal-700 #075E59": "#075E59", "white on ai #5B3FA0": "#5B3FA0", "white on red #B3261E": "#B3261E"}
DARK = {  # dark theme overrides in index.css
    "navy-800 -> #E6EEF5": "#E6EEF5", "slate -> #B8C7D6": "#B8C7D6", "teal -> #5FD3C7": "#5FD3C7", "amber -> #FCD34D": "#FCD34D", "red -> #FCA5A5": "#FCA5A5", "emerald -> #6EE7B7": "#6EE7B7",
}
DARK_BG = {"white -> #132437": "#132437", "offwhite -> #0B1A2A": "#0B1A2A", "navy-50 -> #1A3049": "#1A3049", "teal-50 -> #0F3B38": "#0F3B38", "amber-50 -> #3A2A0E": "#3A2A0E"}
fails = []
for bname, bc in WHITE_TEXT.items():
    r = ratio("#FFFFFF", bc)
    if r < 4.5: fails.append(("white-text", bname, round(r, 2)))
for tname, tc in LIGHT.items():
    for bname, bc in LIGHT_BG.items():
        r = ratio(tc, bc)
        if r < 4.5: fails.append(("light", tname, bname, round(r, 2)))
for tname, tc in DARK.items():
    for bname, bc in DARK_BG.items():
        r = ratio(tc, bc)
        if r < 4.5: fails.append(("dark", tname, bname, round(r, 2)))
print("pairs checked:", len(LIGHT) * len(LIGHT_BG) + len(DARK) * len(DARK_BG) + len(WHITE_TEXT))
for f in fails: print("FAIL", f)
print("failures:", len(fails))
