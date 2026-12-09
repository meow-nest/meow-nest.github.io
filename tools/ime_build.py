#!/usr/bin/env python3
"""做喵喵鍵盤的新字典（拼音不用另外的字典，直接用 zhuyin.txt）。

用法：python3 tools/ime_build.py <OpenCC 資料夾> <rime-cantonese 資料夾> <mozc 資料夾>
產生：
  ime/yue.txt   粵拼：每行「不帶聲調的粵拼（空白分開）\t詞:頻率 詞:頻率…」
                來源 rime-cantonese（CC BY 4.0，見 ime/yue-LICENSE.txt）
  ime/ja.txt    日文：每行「平假名讀音\t寫法,分數 寫法,分數…」（= 跟讀音一樣、~ 片假名）
                來源 Mozc dictionary_oss（BSD-3＋IPAdic 授權，見 ime/ja-LICENSE.txt）
  ime/t2s.txt   繁轉簡：每行「繁\t簡」，先放詞再放字
                來源 OpenCC（Apache-2.0，見 ime/t2s-LICENSE.txt）
"""
import os, re, sys, shutil, collections

OPENCC, RIME, MOZC = sys.argv[1:4]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ime")
os.makedirs(OUT, exist_ok=True)

# ---------- 繁轉簡 ----------
def opencc(name):
    out = []
    for line in open(os.path.join(OPENCC, "data", "dictionary", name), encoding="utf-8"):
        if line.startswith("#") or "\t" not in line: continue
        k, v = line.rstrip("\n").split("\t", 1)
        v = v.split(" ")[0]
        if k != v: out.append((k, v))
    return out
with open(os.path.join(OUT, "t2s.txt"), "w", encoding="utf-8") as f:
    for k, v in opencc("TSPhrases.txt") + opencc("TSCharacters.txt"): f.write(f"{k}\t{v}\n")
shutil.copy(os.path.join(OPENCC, "LICENSE"), os.path.join(OUT, "t2s-LICENSE.txt"))

# ---------- 粵拼 ----------
freq = {}
for line in open(os.path.join(RIME, "essay-cantonese.txt"), encoding="utf-8"):
    p = line.rstrip("\n").split("\t")
    if len(p) == 2: freq[p[0]] = int(p[1])

def rime(name):
    body = False
    for line in open(os.path.join(RIME, name), encoding="utf-8"):
        line = line.rstrip("\n")
        if not body:
            if line == "...": body = True
            continue
        if not line or line.startswith("#"): continue
        p = line.split("\t")
        if len(p) < 2 or not p[1]: continue
        yield p
yue = collections.defaultdict(dict)
for p in rime("jyut6ping3.chars.dict.yaml"):
    w, r = p[0], p[1]
    pct = 1.0
    if len(p) > 2 and p[2].endswith("%"):
        try: pct = float(p[2][:-1]) / 100
        except ValueError: pass
    key = re.sub(r"\d", "", r)
    f = int(freq.get(w, 0) * pct) + (1 if pct >= 0.5 else 0)
    yue[key][w] = max(yue[key].get(w, 0), f)
for p in rime("jyut6ping3.words.dict.yaml"):
    w, r = p[0], p[1]
    n = len(w)
    if n < 2 or n > 6: continue
    f = freq.get(w, 0)
    if f == 0 and n > 4: continue
    key = re.sub(r"\d", "", r)
    if len(key.split(" ")) != n: continue
    yue[key][w] = max(yue[key].get(w, 0), f)
with open(os.path.join(OUT, "yue.txt"), "w", encoding="utf-8") as f:
    for key in sorted(yue):
        ws = sorted(yue[key].items(), key=lambda x: -x[1])[:60]
        f.write(key + "\t" + " ".join(f"{w}:{c}" for w, c in ws) + "\n")
with open(os.path.join(OUT, "yue-LICENSE.txt"), "w", encoding="utf-8") as f:
    f.write("ime/yue.txt 由 rime-cantonese（https://github.com/rime/rime-cantonese）的\n"
            "jyut6ping3.chars／jyut6ping3.words／essay-cantonese 轉換而成（拿掉聲調、只留常用的詞）。\n"
            "原作者：粵語計算語言學基礎建設組 CanCLID，授權：Creative Commons Attribution 4.0 International（CC BY 4.0）\n"
            "https://creativecommons.org/licenses/by/4.0/\n\n")
    f.write(open(os.path.join(RIME, "LICENSE-CC-BY"), encoding="utf-8").read())

# ---------- 日文 ----------
def kata(s): return "".join(chr(ord(c) + 0x60) if "ぁ" <= c <= "ゖ" else c for c in s)
best = {}
d = os.path.join(MOZC, "src", "data", "dictionary_oss")
for i in range(10):
    for line in open(os.path.join(d, f"dictionary0{i}.txt"), encoding="utf-8"):
        p = line.rstrip("\n").split("\t")
        if len(p) < 5: continue
        r, lid, _, c, s = p[:5]
        c = int(c)
        if int(lid) in (1922, 1923): continue        # 人名太多、會蓋掉一般的詞
        if c > 5200 or len(r) > 14: continue
        m = best.setdefault(r, {})
        if s not in m or c < m[s]: m[s] = c
with open(os.path.join(OUT, "ja.txt"), "w", encoding="utf-8") as f:
    for r in sorted(best):
        items = sorted(best[r].items(), key=lambda x: x[1])[:8]
        enc = []
        for s, c in items:
            t = "=" if s == r else "~" if s == kata(r) else s
            enc.append(f"{t},{c // 10}")
        f.write(r + "\t" + " ".join(enc) + "\n")
with open(os.path.join(OUT, "ja-LICENSE.txt"), "w", encoding="utf-8") as f:
    f.write("ime/ja.txt 由 Mozc（https://github.com/google/mozc）的 src/data/dictionary_oss 轉換而成（只留常用的詞）。\n\n"
            "===== Mozc LICENSE =====\n")
    f.write(open(os.path.join(MOZC, "LICENSE"), encoding="utf-8").read())
    f.write("\n\n===== dictionary_oss/README.txt（IPAdic、沖縄辞書的授權） =====\n")
    f.write(open(os.path.join(d, "README.txt"), encoding="utf-8").read())

for n in ("t2s.txt", "yue.txt", "ja.txt"):
    print(n, os.path.getsize(os.path.join(OUT, n)))
