"""Trendfyr private daily prices. python3 nordic.py [se dk fi is no]. No redistribution."""
from pathlib import Path
import datetime as dt,json,sys,subprocess,concurrent.futures,math,threading
from zoneinfo import ZoneInfo
zone=ZoneInfo('Europe/Oslo')
now=dt.datetime.now(zone)
conf={'se':('ST','STO'),'dk':('CO','CPH'),'fi':('HE','HEL'),'is':('IC','ICE'),'no':('OL','OSL')}
catalog=json.loads(Path('index.html').read_text().split('const markets=')[1].split(';/*endmarkets*/')[0]) if Path('index.html').exists() else json.loads(Path('markets.json').read_text())
stop=threading.Event()
def fetch(item):
 code,t,n=item
 suffix,ex=conf[code]
 sym=t.replace('_','-').replace('.','-')+'.'+suffix
 path=Path('hist')/sym
 try:
  if '--cached' in sys.argv:
   if not path.exists():return
   raw=path.read_bytes()
  else:
   if stop.is_set():return
   res=subprocess.run(['curl','-sS','-A','Mozilla/5.0','--max-time','22','-w','%{http_code}','https://query2.finance.yahoo.com/v8/finance/chart/'+sym+'?range=3y&interval=1d'],capture_output=True)
   if res.stdout[-3:]==b'429':stop.set();return
   if res.stdout[-3:]!=b'200':return
   raw=res.stdout[:-3]
  r=json.loads(raw)['chart']['result'][0];m=r['meta']
  if m['currency']!=catalog[code]['cc'] or m['symbol']!=sym or m['exchangeName']!=ex or m['instrumentType']!='EQUITY':return
  q=r['indicators']['quote'][0]; bars={}
  for ts,h,l,c,v,a,o in zip(r['timestamp'],q['high'],q['low'],q['close'],q['volume'],r['indicators']['adjclose'][0]['adjclose'],q['open']):
   d=dt.datetime.fromtimestamp(ts,zone).date()
   if d>now.date() or d==now.date() and now.hour<18:continue
   if None in (h,l,c,v,a) or min(l,c,a)<=0 or h<l or v<0:continue
   bars[str(d)]=[h*a/c,l*a/c,a,v,c,o*a/c if o and l<=o<=h else None]
  last=max(bars)
  if (now.date()-dt.date.fromisoformat(last)).days>7:return
  scale=bars[last][4]/bars[last][2]
  if '--save-cache' in sys.argv:path.write_bytes(raw)
  return dict(t=t,n=n,bars=[[d,round(h*scale,6),round(l*scale,6),round(a*scale,6),int(v),round(o*scale,6) if o else None] for d,(h,l,a,v,c,o) in sorted(bars.items())])
 except (ValueError,KeyError,TypeError,IndexError,ZeroDivisionError):return
if __name__=='__main__':
 keys=[k for k in sys.argv[1:] if k in conf] or list(conf)
 if '--save-cache' in sys.argv:Path('hist').mkdir(exist_ok=True)
 jobs=[(k,t,n) for k in keys for t,n in catalog[k]['rows']]
 groups={k:[] for k in keys}
 with concurrent.futures.ThreadPoolExecutor(5) as pool:
  for (k,t,n),row in zip(jobs,pool.map(fetch,jobs)):
   if row:groups[k].append(row)
 for k,rows in groups.items():
  count=len(catalog[k]['rows'])
  latest=max((s['bars'][-1][0] for s in rows),default='')
  fresh=sum(s['bars'][-1][0]==latest for s in rows)
  print(k,len(rows),count,latest,fresh,flush=True)
  out=Path('Trendfyr-'+k+'.json')
  if fresh<count*.8 or stop.is_set():print('Low coverage or rate limit. Previous file retained.');continue
  if out.exists() and json.loads(out.read_text())['latest']>latest:continue
  tmp=out.with_suffix('.tmp')
  tmp.write_text(json.dumps(dict(market=k,currency=catalog[k]['cc'],latest=latest,stocks=rows),ensure_ascii=False,separators=(',',':'),allow_nan=False).replace('<','\\u003c'))
  tmp.replace(out)
 if stop.is_set():raise SystemExit('Rate limit')
