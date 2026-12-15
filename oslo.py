"""Nordpuls – create a personal, local XOSL snapshot after market close.
Python 3.9+ and curl. Run python3 oslo.py in the same folder as index.html.
Do not commit output or redistribute provider data.
"""
import datetime as dt, json, re, html, pathlib, subprocess, concurrent.futures, sys
from zoneinfo import ZoneInfo
oslo=ZoneInfo('Europe/Oslo')
now=dt.datetime.now(oslo)
Path=pathlib.Path
def get(url,*args):
    return subprocess.check_output(['curl','-fsSL','--max-time','40','-A','Mozilla/5.0',url,*args])
def clean(s):
    return html.unescape(re.sub('<[^>]+>','',s)).strip()
def exchange():
    raw=Path('all').read_bytes() if '--cached' in sys.argv else get('https://live.euronext.com/en/product_directory/data/stocks-oslo-euronext-regulated-?mics=XOSL','-d','iDisplayStart=0&iDisplayLength=500&sEcho=1')
    res=json.loads(raw)
    out=[]
    for name,isin,t,market,price,change,stamp,*_ in res['aaData']:
        if clean(market)!='XOSL' or not re.fullmatch('[A-Z0-9.-]+',t):raise ValueError(t)
        d=re.search(r'\d{1,2} [A-Za-z]{3} \d{4}',stamp)
        date=dt.datetime.strptime(d[0],'%d %b %Y').date() if d else None
        p=clean(price).replace('NOK','').replace(',','').strip()
        out.append(dict(t=t,n=clean(name),isin=isin,date=str(date) if date else None,p=float(p) if re.fullmatch(r'\d+(\.\d+)?',p) else None))
    if len(out)<100 or len(out)!=int(res['iTotalRecords']) or len(set(x['t'] for x in out))!=len(out):raise ValueError('Incomplete XOSL directory')
    return out
def fetch(row):
    t=row['t']; sym=t.replace('.','-')+'.OL'
    try:
        f=Path('hist')/t
        raw=f.read_bytes() if '--cached' in sys.argv and f.exists() else get('https://query2.finance.yahoo.com/v8/finance/chart/'+sym+'?range=3y&interval=1d')
        r=json.loads(raw)['chart']['result'][0]
        m=r['meta']
        if m['currency']!='NOK' or m['symbol']!=sym or m['exchangeName']!='OSL':raise ValueError('instrument')
        q=r['indicators']['quote'][0]; adj=r['indicators']['adjclose'][0]['adjclose']
        bars={}
        for ts,h,l,c,v,a,o in zip(r['timestamp'],q['high'],q['low'],q['close'],q['volume'],adj,q['open']):
            d=dt.datetime.fromtimestamp(ts,oslo).date()
            if d>now.date() or (d==now.date() and (now.hour,now.minute)<(16,45)) or (row['date'] and str(d)>row['date']):continue
            if None in (h,l,c,v,a) or min(l,c,a)<=0 or h<l or v<0:continue
            bars[str(d)]=[h*a/c,l*a/c,a,v,c,o*a/c if o and l<=o<=h else None]
        last=sorted(bars)[-1]; h,l,a,v,c,o=bars[last]
        if row['date']==last and row['p'] and abs(c-row['p'])>max(.0051,c*.001):raise ValueError('close mismatch')
        scale=c/a
        row['bars']=[[d,round(h*scale,6),round(l*scale,6),round(a*scale,6),int(v),round(o*scale,6) if o else None] for d,(h,l,a,v,c,o) in sorted(bars.items())]
    except Exception as ex:
        print(t, str(ex)[:70],file=sys.stderr)
        row['bars']=[]
    return row
def save_atomic(name, content):
    dest=Path(name)
    temp=dest.with_suffix('.tmp')
    temp.write_text(content,encoding='utf8')
    temp.replace(dest)

if __name__=='__main__':
    stocks=exchange()
    with concurrent.futures.ThreadPoolExecutor(5) as pool:
        rows=list(pool.map(fetch,stocks))
    ok=sum(bool(r['bars']) for r in rows)
    if ok<len(rows)*.85:raise SystemExit('Too few verified histories. Previous output retained.')
    sessions=[r['bars'][-1][0] for r in rows if r['bars']]
    latest=max(sessions)
    if sessions.count(latest)<.85*len(rows):
        raise SystemExit('Insufficient same-day coverage')
    if Path('Oslo.json').exists():
        prev=json.loads(Path('Oslo.json').read_text())
        if latest<max(r['bars'][-1][0] for r in prev['stocks'] if r['bars']):
            raise SystemExit('Older data rejected')
    print('Latest session:', latest, sessions.count(latest))
    data=dict(asof=now.isoformat(timespec='minutes'),stocks=rows)
    raw=json.dumps(data,ensure_ascii=False,separators=(',',':'),allow_nan=False).replace('<','\\u003c')
    save_atomic('Oslo.json',raw)
    template=Path(__file__).with_name('index.html')
    if template.exists():
        save_atomic('Nordpuls-Oslo.html',template.read_text(encoding='utf8').replace('id="snapshot"></script>','id="snapshot">'+raw+'</script>'))
    print('XOSL:',len(rows),'Histories:',ok)
