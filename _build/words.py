# 把 out/*.jsonl 合成 words.js。改了內容再跑一次：python3 -I _build/words.py
import json,os
D=os.path.dirname(os.path.abspath(__file__)); R=[json.loads(l) for i in range(1,6) for l in open(f'{D}/out/{i}.jsonl',encoding='utf8') if l.strip()]
assert len(R)==1250==len({r['w'] for r in R}),len(R)
# 字表用字根，這些單獨出現時不是正常的英文字，卡片改顯示實際用法
SHOW='headphone headquarter outdate pant telecommunication toiletry unauthorize'.split()
for r in R:
    if r['w'] in SHOW: r['w']=r['a']
assert len({r['w'] for r in R})==1250
open(D+'/../data/words.js','w',encoding='utf8').write('// 單字取自 TOEIC Service List 1.2（Browne, C. & Culligan, B.，newgeneralservicelist.com），CC BY-SA 4.0。\n// 中文、詞組、句子、選項是另外寫的，這個檔案同樣以 CC BY-SA 4.0 分享。\n// [單字, 中文, 詞組, 句子, 填進空格的字, 句子中文, 錯的選項, 主題]\nconst WORDS = [\n'+',\n'.join(json.dumps([r[k] for k in 'w m p s a z d t'.split()],ensure_ascii=False) for r in R)+'\n];\n'); print(len(R))
