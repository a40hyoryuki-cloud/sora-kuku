#!/usr/bin/env python3
"""九九マスター用の ずんだもんの声（VOICEVOX 127.0.0.1:50021）

  python3 master_voice.py <出力フォルダ>

数や段の名前は カタカナで 入れる（ひらがなだと「はち」が「ワチ」になる）。
作ったあと 実際の読み（カナ）を 期待と くらべて、ちがえば 一覧に出す。
"""
import json
import os
import sys
import urllib.parse
import urllib.request

HOST = "http://127.0.0.1:50021"
SP = 3  # ずんだもん ノーマル

DAN_K = {1: "イチノダン", 2: "ニノダン", 3: "サンノダン", 4: "ヨンノダン", 5: "ゴノダン",
         6: "ロクノダン", 7: "ナナノダン", 8: "ハチノダン", 9: "キュウノダン"}

LINES = {
    "m_s1": "うたで おぼえるのだ！ いっしょに うたうのだ！",
    "m_s2": "あなうめなのだ！ ずんだもんが とまったら、つづきを えらぶのだ！",
    "m_s3": "モンスターが あらわれたのだ！ くくで やっつけるのだ！",
    "m_s4": "ボスが あらわれたのだ！ すうじを おして こたえるのだ！",
    "m_hit": "こうげき！",
    "m_combo": "コンボなのだ！ ひっさつわざ！",
    "m_miss": "はずれなのだ。こたえは…",
    "m_win": "やっつけたのだ！",
    "m_bosswin": "ボスを たおしたのだ！ おうかん ゲットなのだ！",
    "m_bosslose": "ボスに にげられたのだ。うたで れんしゅうして、また ちょうせんするのだ！",
    "m_gold": "おぼえた！ きんいろに なったのだ！",
    "m_review": "まいにち ふくしゅうバトルなのだ！",
    "m_reviewdone": "きょうの ふくしゅう、クリアなのだ！",
    "m_newworld": "あたらしい ワールドが ひらいたのだ！",
    "m_damage": "いたいのだ！",
    "m_next": "つぎの かず、いくつ？",
    "m_songdone": "うた、クリアなのだ！",
    "m_filldone": "あなうめ、クリアなのだ！",
    "m_zakodone": "モンスター、ぜんぶ やっつけたのだ！",
    "m_tsuzuki": "つづきは？",
    "m_hyou": "おぼえた ひょうなのだ！",
    "m_nokori": "あと すこしなのだ！",
}
for d, k in DAN_K.items():
    LINES[f"m_w{d}"] = f"{k} ワールドなのだ！"

KANA_CHECK = {f"m_w{d}": k + "ワールドナノダ" for d, k in DAN_K.items()}


def req(path, body=None):
    r = urllib.request.Request(HOST + path, data=json.dumps(body).encode() if body is not None else b"",
                               headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(r, timeout=60) as f:
        return f.read()


def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    report = []
    for key, text in LINES.items():
        q = json.loads(req(f"/audio_query?speaker={SP}&text={urllib.parse.quote(text)}"))
        got = "".join(m["text"] for ap in q["accent_phrases"] for m in ap["moras"])
        report.append(f"{key}\t{text}\t{got}")
        q["speedScale"] = 1.05; q["prePhonemeLength"] = 0.05; q["postPhonemeLength"] = 0.08
        open(os.path.join(out, key + ".wav"), "wb").write(req(f"/synthesis?speaker={SP}", q))
    open(os.path.join(out, "yomi.tsv"), "w").write("\n".join(report) + "\n")
    print("\n".join(report))


if __name__ == "__main__":
    main()
