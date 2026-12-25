# 檢查一份單字內容：python3 -I check.py in/1.json out/1.jsonl
import json,sys,re
src=json.load(open(sys.argv[1],encoding='utf8')); rows=[];bad=[]
for i,l in enumerate(open(sys.argv[2],encoding='utf8'),1):
    if l.strip():
        try: rows.append(json.loads(l))
        except Exception as e: bad.append(f'第{i}行 JSON 壞了 {e}')
TOP='辦公 會議 人事 財務 採購 物流 出差 餐飲 購物 房屋 健康 活動 科技 製造 法律 媒體 交通 生活 一般'.split()
if [r.get('w') for r in rows]!=[x['w'] for x in src]: bad.append('字的順序或數量不符，缺 %s'%[x['w'] for x in src if x['w'] not in {r.get('w') for r in rows}][:20])
han=re.compile('[\u4e00-\u9fff]'); simp=set('这个们来说时会对发经样请订单员务业务报试验师长门问间题过还进远连选车东动办协议图书馆电话网络营销费资讯购买卖价')-set('個們會對員試長門會務業報題選車協議電費資價來時說請訂單問間過進買賣務會東動圖書館話網營銷購')
for r in rows:
    w=r.get('w'); 
    def b(m): bad.append(f'{w}: {m}')
    if set(r)!={'w','m','p','s','a','z','d','t'}: b('欄位不對'); continue
    if r['s'].count('___')!=1: b('句子要剛好一個 ___')
    if len(r['d'])!=3 or len(set(map(str.lower,r['d']+[r['a']])))!=4: b('錯的選項要三個不重複')
    if r['a'].lower()[:3]!=w.lower()[:3]: b('答案不是這個字')
    if w.lower()[:3] not in r['p'].lower(): b('詞組沒有這個字')
    if not han.search(r['m']) or len(r['m'])>12: b('中文太長或沒有中文')
    if not han.search(r['z']): b('缺句子中文')
    if not 5<=len(r['s'].split())<=16: b('句子長度 %d 字'%len(r['s'].split()))
    if len(r['p'])>38: b('詞組太長')
    if r['t'] not in TOP: b('主題不在清單')
    if set(r['m']+r['z'])&simp: b('有簡體字 '+''.join(set(r['m']+r['z'])&simp))
    if re.search('TOEIC|多益',str(r)): b('不要出現考試名稱')
print(len(rows),'字','通過' if not bad else '\n'.join(bad)); sys.exit(bool(bad))
