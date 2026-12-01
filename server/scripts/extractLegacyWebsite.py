"""Build structured, script-free page records from the private source archive."""
import json,re,sys,html
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse,urljoin
ROOT=Path(__file__).resolve().parents[2]
BASE=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'migration-data/bookstayo-2026-11-30'
VOID={'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}
BLOCK={'p','div','section','article','main','li','ul','ol','h1','h2','h3','h4','h5','h6','table','tr','td','th','br'}
class Node:
 def __init__(self,tag='root',attrs=(),parent=None):self.tag=tag;self.attrs=dict(attrs);self.parent=parent;self.children=[]
 def walk(self):
  yield self
  for child in self.children:
   if isinstance(child,Node):yield from child.walk()
 def text(self,visible=False):
  if self.tag in {'script','style','noscript','svg'}:return ''
  if visible and (self.tag in {'header','footer','nav','form'} or 'd-none' in self.attrs.get('class','').split() or self.attrs.get('aria-hidden')=='true'):return ''
  parts=[]
  for child in self.children:
   if isinstance(child,Node):parts.append(('\n' if child.tag in BLOCK else ' ')+child.text(visible)+('\n' if child.tag in BLOCK else ' '))
   else:parts.append(child)
  return ''.join(parts)
class Parser(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.root=Node();self.stack=[self.root];self.comments=[]
 def handle_starttag(self,tag,attrs):
  n=Node(tag,attrs,self.stack[-1]);self.stack[-1].children.append(n)
  if tag not in VOID:self.stack.append(n)
 def handle_startendtag(self,tag,attrs):self.handle_starttag(tag,attrs);self.handle_endtag(tag)
 def handle_endtag(self,tag):
  for i in range(len(self.stack)-1,0,-1):
   if self.stack[i].tag==tag:self.stack=self.stack[:i];break
 def handle_data(self,data):self.stack[-1].children.append(data)
 def handle_comment(self,data):self.comments.append(data)
def clean(text):
 lines=[]
 for line in text.splitlines():
  line=re.sub(r'\s+',' ',line).strip()
  if line and (not lines or line!=lines[-1]):lines.append(line)
 return '\n'.join(lines)
def node_html(n):
 if isinstance(n,str):return html.escape(n)
 attrs=''.join(' '+k+'="'+html.escape(v or '',quote=True)+'"' for k,v in n.attrs.items() if not k.startswith('on') and k not in {'action','srcdoc'})
 if n.tag in {'script','style','form','noscript','iframe'}:return ''
 return '<'+n.tag+attrs+'>'+''.join(node_html(c) for c in n.children)+('</'+n.tag+'>' if n.tag not in VOID else '')
def extract(source,url):
 p=Parser();p.feed(source);nodes=list(p.root.walk());parsed=urlparse(url);path=parsed.path.rstrip('/') or '/'
 title=next((clean(n.text()) for n in nodes if n.tag=='title'),'')
 main=next((n for n in nodes if n.attrs.get('id')=='page-content'),None) or next((n for n in nodes if n.tag=='main'),p.root)
 headings=[{'tag':n.tag,'text':clean(n.text())}for n in main.walk() if n.tag in {'h1','h2','h3','h4'} and clean(n.text())]
 sections={n.attrs['id']:clean(n.text(True)) for n in main.walk() if n.attrs.get('id') and n.tag not in {'script','style','form','input','select'} and clean(n.text(True))}
 images=[];links=[];tables=[];inputs=[];jsonld=[];paragraphs=[];videos=[];amenities=[]
 for n in nodes:
  if n.tag=='img':
   src=n.attrs.get('src') or n.attrs.get('data-src');
   if src:images.append({'url':urljoin(url,src),'alt':n.attrs.get('alt',''),'title':n.attrs.get('title','')})
  if n.tag in {'video','source'} and n.attrs.get('src') and re.search(r'\.(mp4|webm|mov)(?:\?|$)',n.attrs['src'],re.I):videos.append(urljoin(url,n.attrs['src']))
  if n.tag=='li' and n.parent and 'amenities' in n.parent.attrs.get('class',''):amenities.append(clean(n.text()))
  if n.tag=='a' and n.attrs.get('href'):links.append({'url':urljoin(url,n.attrs['href']),'text':clean(n.text())})
  if n.tag=='table':tables.append([[clean(c.text()) for c in r.children if isinstance(c,Node) and c.tag in {'td','th'}]for r in n.walk() if r.tag=='tr'])
  if n.tag in {'input','option'}:
   if n.attrs.get('type') in {'hidden','radio'} or n.tag=='option':inputs.append({'tag':n.tag,'attributes':{k:v for k,v in n.attrs.items() if k not in {'_token','csrf-token'}},'text':clean(n.text())})
  if n.tag=='script' and n.attrs.get('type')=='application/ld+json':
   try:jsonld.append(json.loads(''.join(c for c in n.children if isinstance(c,str))))
   except Exception:pass
 for n in main.walk():
  if n.tag=='p':
   txt=clean(n.text(True))
   if txt and txt not in paragraphs:paragraphs.append(txt)
 abouts=[(key,value)for key,value in sections.items() if key.lower() in {'about','hotel-about','description','product-tab-description'} and len(value)>80]
 # Prefer a dedicated description; retain all other text in the source record for review.
 description=max((v for k,v in abouts),key=len,default='')
 if not description:
  for n in main.walk():
   if n.tag in {'h2','h3'} and clean(n.text()).lower()=='about this hotel':
    parent=n.parent
    if parent:
     value=clean(parent.text(True))
     if 100<len(value)<16000:description=value;break
 metadata={n.attrs.get('property') or n.attrs.get('name'):n.attrs.get('content','') for n in nodes if n.tag=='meta' and (n.attrs.get('property') or n.attrs.get('name')) and n.attrs.get('name')!='csrf-token'}
 css_images=re.findall(r'url\(\s*[\"\x27]?([^\)\"\x27]+)',source)
 room_inputs=[row for row in inputs if row['attributes'].get('class','').find('room-type-radio')>=0]
 return {'url':url,'path':path,'slug':path.rsplit('/',1)[-1], 'kind':'hotel' if path.startswith('/hotels/') and not path.endswith('/gallery') else 'gallery' if path.endswith('/gallery') or path=='/gallery' else 'destination' if path.startswith('/destinations/') else 'policy' if path.startswith('/page/') else 'restaurant' if 'restaurant' in path else 'page',
 'title':title,'headings':headings,'text':clean(main.text(True)),'allText':clean(main.text()),'description':description,'sections':sections,'paragraphs':paragraphs,'amenities':list(dict.fromkeys(amenities)),'videos':list(dict.fromkeys(videos)),'images':images,'backgroundImages':[urljoin(url,x)for x in css_images],'links':links,'tables':tables,'roomInputs':room_inputs,'metadata':metadata,'jsonld':jsonld,
 'commentedContent':[' '.join(re.sub('<[^>]+>',' ',c).split())for c in p.comments if len(c)>200 and '<p' in c][:20]}
def main():
 manifest=json.loads((BASE/'website-manifest.json').read_text());pages=[]
 for item in manifest['pages']:
  if not item['type'].startswith('text/html'):continue
  record=extract((BASE/item['file']).read_text(errors='replace'),item['url']);record['sourceFile']=item['file'];pages.append(record)
 (BASE/'structured-pages.json').write_text(json.dumps(pages,ensure_ascii=False,indent=2))
 print(json.dumps({'pages':len(pages),'hotels':sum(p['kind']=='hotel' for p in pages),'destinations':sum(p['kind']=='destination' for p in pages),'policies':sum(p['kind']=='policy' for p in pages),'restaurants':sum(p['kind']=='restaurant' for p in pages)}))
 for p in pages:
  if p['path']=='/hotels/hunters-lodge':print(json.dumps({'example':'Hunters Lodge','descriptionCharacters':len(p['description']),'paragraphs':len(p['paragraphs']),'roomInputs':len(p['roomInputs']),'descriptionStart':p['description'][:350]}))
if __name__=='__main__':main()
