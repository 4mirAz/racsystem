# Rajah use case dan activity (SVG tulisan tangan) untuk Chapter 4
import pathlib
from html import escape

OUT = pathlib.Path(__file__).parent
FONT = "font-family='Arial, Helvetica, sans-serif'"
HTML = """<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{margin:0;background:#fff}#d{display:inline-block;padding:16px}</style></head>
<body data-done="1"><div id="d">%s</div></body></html>"""
DEFS = """<defs>
<marker id="arr" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#222"/></marker>
<marker id="open" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="10" markerHeight="10" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10" fill="none" stroke="#222" stroke-width="1.4"/></marker>
</defs>"""


def text(x, y, s, size=14, anchor="middle", weight="normal", style="normal"):
    lines = s.split("\n")
    out = []
    y0 = y - (len(lines) - 1) * size * 0.6
    for i, line in enumerate(lines):
        out.append(f"<text x='{x}' y='{y0 + i * size * 1.2:.1f}' {FONT} font-size='{size}' text-anchor='{anchor}' "
                   f"dominant-baseline='middle' font-weight='{weight}' font-style='{style}' fill='#111'>{escape(line)}</text>")
    return "".join(out)


def actor(x, y, name):
    return (f"<g stroke='#222' stroke-width='2' fill='none'><circle cx='{x}' cy='{y - 50}' r='14'/>"
            f"<line x1='{x}' y1='{y - 36}' x2='{x}' y2='{y + 4}'/><line x1='{x - 26}' y1='{y - 22}' x2='{x + 26}' y2='{y - 22}'/>"
            f"<line x1='{x}' y1='{y + 4}' x2='{x - 20}' y2='{y + 36}'/><line x1='{x}' y1='{y + 4}' x2='{x + 20}' y2='{y + 36}'/></g>"
            + text(x, y + 56, name, 16, weight="bold"))


def use_case_diagram():
    cx, rx, ry = 640, 165, 28
    order = [("UC01", "Login"), ("UC02", "Manage Profile"), ("UC06", "View Reservation Calendar"),
             ("UC07", "View Notifications"), ("UC08", "Manage Resources"), ("UC09", "Process Reservation"),
             ("UC10", "Generate Usage Report"), ("UC03", "Manage Reservation"), ("UC05", "Manage Waiting List")]
    pos = {uc: 110 + i * 74 for i, (uc, _) in enumerate(order)}
    staff = (170, 420)
    admin = (1290, 330)
    staff_links = ["UC01", "UC02", "UC06", "UC07", "UC03", "UC05"]
    admin_links = ["UC01", "UC02", "UC06", "UC07", "UC08", "UC09", "UC10"]
    w, h = 1400, 820
    parts = [f"<svg xmlns='http://www.w3.org/2000/svg' width='{w}' height='{h}' viewBox='0 0 {w} {h}'>", DEFS,
             "<rect width='100%' height='100%' fill='#fff'/>",
             f"<rect x='380' y='40' width='800' height='{h - 70}' fill='none' stroke='#222' stroke-width='1.6'/>",
             text(780, 66, "Shared Resource Reservation System", 16, weight="bold")]
    # garisan pelakon dahulu supaya elips menutup hujung garisan
    for uc in staff_links:
        parts.append(f"<line x1='{staff[0] + 30}' y1='{staff[1] - 22}' x2='{cx - rx}' y2='{pos[uc]}' stroke='#222' stroke-width='1.3'/>")
    for uc in admin_links:
        parts.append(f"<line x1='{admin[0] - 30}' y1='{admin[1] - 22}' x2='{cx + rx}' y2='{pos[uc]}' stroke='#222' stroke-width='1.3'/>")
    for uc, name in order:
        y = pos[uc]
        parts.append(f"<ellipse cx='{cx}' cy='{y}' rx='{rx}' ry='{ry}' fill='#fff' stroke='#222' stroke-width='1.6'/>")
        parts.append(text(cx, y, f"{name}", 14))
    # UC04 dimasukkan oleh UC03
    uc4x, uc4y = 1030, pos["UC03"]
    parts.append(f"<ellipse cx='{uc4x}' cy='{uc4y}' rx='125' ry='{ry + 6}' fill='#fff' stroke='#222' stroke-width='1.6'/>")
    parts.append(text(uc4x, uc4y, "Check Resource\nAvailability", 14))
    parts.append(f"<line x1='{cx + rx}' y1='{uc4y}' x2='{uc4x - 125}' y2='{uc4y}' stroke='#222' stroke-width='1.3' stroke-dasharray='6 4' marker-end='url(#open)'/>")
    parts.append(text((cx + rx + uc4x - 125) / 2, uc4y - 16, "«include»", 13, style="italic"))
    # UC05 memanjangkan UC03
    parts.append(f"<line x1='{cx}' y1='{pos['UC05'] - ry}' x2='{cx}' y2='{pos['UC03'] + ry}' stroke='#222' stroke-width='1.3' stroke-dasharray='6 4' marker-end='url(#open)'/>")
    parts.append(text(cx + 48, (pos["UC05"] + pos["UC03"]) / 2, "«extend»", 13, style="italic"))
    parts.append(actor(*staff, "Staff"))
    parts.append(actor(*admin, "Admin"))
    parts.append("</svg>")
    return "".join(parts)


def activity_diagram():
    lanes = [("Staff", 200), ("System", 580), ("Admin", 960)]
    lw = 380
    w, h = 1160, 1250
    p = [f"<svg xmlns='http://www.w3.org/2000/svg' width='{w}' height='{h}' viewBox='0 0 {w} {h}'>", DEFS,
         "<rect width='100%' height='100%' fill='#fff'/>"]
    for i, (name, cx) in enumerate(lanes):
        x = 10 + i * lw
        p.append(f"<rect x='{x}' y='10' width='{lw}' height='{h - 20}' fill='{'#fafafa' if i % 2 else '#fff'}' stroke='#222' stroke-width='1.5'/>")
        p.append(f"<line x1='{x}' y1='50' x2='{x + lw}' y2='50' stroke='#222' stroke-width='1.5'/>")
        p.append(text(cx, 30, name, 17, weight="bold"))

    def action(cx, cy, label, wdt=250, hgt=58):
        p.append(f"<rect x='{cx - wdt / 2}' y='{cy - hgt / 2}' width='{wdt}' height='{hgt}' rx='16' fill='#fff' stroke='#222' stroke-width='1.6'/>")
        p.append(text(cx, cy, label, 14))

    def decision(cx, cy, label=None):
        p.append(f"<polygon points='{cx},{cy - 26} {cx + 34},{cy} {cx},{cy + 26} {cx - 34},{cy}' fill='#fff' stroke='#222' stroke-width='1.6'/>")
        if label:
            p.append(text(cx + 44, cy - 30, label, 13, anchor="start", style="italic"))

    def arrow(points, label=None, lx=None, ly=None, anchor="middle"):
        d = " ".join(f"{x},{y}" for x, y in points)
        p.append(f"<polyline points='{d}' fill='none' stroke='#222' stroke-width='1.4' marker-end='url(#arr)'/>")
        if label:
            p.append(text(lx, ly, label, 13, anchor=anchor))

    S, Y, A = 200, 580, 960
    # mula
    p.append(f"<circle cx='{S}' cy='85' r='13' fill='#111'/>")
    action(S, 160, "Select resource,\ndate and time")
    action(S, 260, "Enter title, purpose\nand equipment")
    action(S, 360, "Submit reservation")
    action(Y, 360, "Validate input")
    decision(Y, 455)
    action(Y, 555, "Check availability of\nroom and equipment")
    decision(Y, 650)
    action(S, 650, "Display Schedule\nConflict Detected", 230)
    decision(S, 750)
    action(S, 850, "Join waiting list", 230)
    p.append(f"<circle cx='{S}' cy='935' r='14' fill='#fff' stroke='#111' stroke-width='2'/><circle cx='{S}' cy='935' r='8' fill='#111'/>")
    action(Y, 760, "Create reservation (Pending)\nwith reference number\nand approval parts", 270, 74)
    action(Y, 860, "Notify admin")
    action(A, 860, "Review room part and\nequipment part")
    decision(A, 955)
    action(A - 85, 1050, "Approve part", 150)
    action(A + 95, 1050, "Reject part\nwith reason", 150)
    action(Y, 1050, "Recalculate overall\nstatus (BR7)")
    action(Y, 1150, "Notify staff")
    action(S, 1150, "View status in\nMy Bookings")
    p.append(f"<circle cx='{S}' cy='1220' r='14' fill='#fff' stroke='#111' stroke-width='2'/><circle cx='{S}' cy='1220' r='8' fill='#111'/>")

    arrow([(S, 98), (S, 131)])
    arrow([(S, 189), (S, 231)])
    arrow([(S, 289), (S, 331)])
    arrow([(S + 125, 360), (Y - 125, 360)])
    arrow([(Y, 389), (Y, 429)])
    # tidak sah: kembali ke borang
    arrow([(Y - 34, 455), (360, 455), (360, 260), (S + 125, 260)], "[invalid] error message", 480, 440)
    arrow([(Y, 481), (Y, 526)], "[valid]", Y + 34, 503, anchor="start")
    arrow([(Y, 584), (Y, 624)])
    arrow([(Y - 34, 650), (S + 115, 650)], "[not available]", Y - 120, 636)
    arrow([(S, 679), (S, 724)])
    arrow([(S, 776), (S, 821)], "[yes]", S + 10, 798, anchor="start")
    arrow([(S, 879), (S, 921)])
    # tidak: pilih slot lain
    arrow([(S - 34, 750), (S - 160, 750), (S - 160, 160), (S - 125, 160)], "[no] choose\nanother slot", S - 148, 700, anchor="start")
    arrow([(Y, 676), (Y, 723)], "[available]", Y + 10, 699, anchor="start")
    arrow([(Y, 797), (Y, 831)])
    arrow([(Y + 125, 860), (A - 125, 860)])
    arrow([(A, 889), (A, 929)])
    arrow([(A - 34, 955), (A - 85, 955), (A - 85, 1021)], "[approve]", A - 92, 940, anchor="end")
    arrow([(A + 34, 955), (A + 95, 955), (A + 95, 1021)], "[reject]", A + 100, 940, anchor="start")
    arrow([(A - 160, 1040), (Y + 125, 1040)])
    arrow([(A + 95, 1079), (A + 95, 1100), (740, 1100), (740, 1065), (Y + 125, 1065)])
    arrow([(Y, 1079), (Y, 1121)])
    arrow([(Y - 125, 1150), (S + 125, 1150)])
    arrow([(S, 1179), (S, 1206)])
    p.append("</svg>")
    return "".join(p)


(OUT / "fig02_use_case.html").write_text(HTML % use_case_diagram(), encoding="utf-8")
(OUT / "fig01_activity.html").write_text(HTML % activity_diagram(), encoding="utf-8")
print("ok")
