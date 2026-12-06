import os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
os.makedirs('hosted', exist_ok=True)
import json, glob
def load_bank(pattern):
    bank={'easy':[],'normal':[],'hard':[]}
    for f in sorted(glob.glob(pattern)):
        for line in open(f):
            line=line.strip()
            if not line: continue
            p=json.loads(line)
            for k in ('tries','ms','trickPly'): p.pop(k,None)
            for o in p['opts']:
                for c in o['cells']: c.pop('value',None); c.pop('capped',None)
            bank[p['level']].append(p)
    bj=json.dumps(bank,ensure_ascii=False,separators=(',',':'))
    assert '</script' not in bj
    return bank,bj
bank,bj=load_bank('bank/*.jsonl')
# スター・トレックの読みモードの同梱問題
bank_trk,bj_trk=load_bank('bank_trk/*.jsonl')
# 良問集（手で選んだ問題。{ "id": 問題ID, "title": 見出し, "note": 解いた後に出すひとこと }）
ryo=[q for q in json.load(open('ryomon.json')) if q.get('id')] if os.path.exists('ryomon.json') else []
rj=json.dumps(ryo,ensure_ascii=False,separators=(',',':'))
assert '</script' not in rj.lower()
t3=open('template3.html').read()
base=t3[t3.index('<style>')+7:t3.index('</style>')]
t=open('template4.html').read().replace('/*BASECSS*/',base); e1=open('engine.js').read(); e2=open('engine2.js').read()
assert '</script' not in e1+e2
full=t.replace('/*BANK*/',bj).replace('/*BANK_TRK*/',bj_trk).replace('/*RYOMON*/',rj).replace('/*ENGINE1*/',e1).replace('/*ENGINE2*/',e2)
open('index.html','w').write(full)
head=open('hosted_head.html').read()
open('hosted/index.html','w').write(full.replace('<!--HEAD_EXTRA-->',head,1))
print({k:len(v) for k,v in bank.items()}, 'bank KB', len(bj.encode())//1024, 'trk', {k:len(v) for k,v in bank_trk.items()}, 'KB', len(bj_trk.encode())//1024, 'ryomon', len(ryo))
