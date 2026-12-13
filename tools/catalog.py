"""Optional refresh of the local NHTSA vPIC make/model index for importing a GLB."""
import requests,json,time,re
from pathlib import Path
from urllib.parse import quote
makes='Tesla,Porsche,BMW,Mercedes-Benz,Audi,Volkswagen,Toyota,Honda,Subaru,Mitsubishi,Mazda,Nissan,Suzuki,Ford,Chevrolet,Dodge,Lamborghini,Ferrari,Bentley,Aston Martin,Lotus,McLaren,Jaguar,Land Rover,Rolls-Royce,MINI,Volvo,Polestar,Hyundai,Kia,Genesis,Lexus,Acura,Infiniti,Renault,Alfa Romeo,Fiat,Maserati,Cadillac,Buick,Jeep,Peugeot,Saab,Smart,Chrysler,Lincoln,Lucid,Rivian'.split(',')
session=requests.Session()
filename=Path('public/vehicles/catalog.json')
db=json.loads(filename.read_text()) if filename.exists() else {}
def key(s):return re.sub('[^a-z0-9]','',s.lower())
for name in makes:
 try:
  url='https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMake/'+quote(name.upper())+'?format=json'
  values=session.get(url,timeout=12).json()['Results']
  models=sorted(set(r['Model_Name'].strip() for r in values if key(r['Make_Name'])==key(name)),key=str.casefold)
  if models:
   db[name]=models
   filename.write_text(json.dumps(db,ensure_ascii=False,separators=(',',':')))
  print(name,len(models),flush=True)
 except Exception as e:print(name,str(e)[:80],flush=True)
 time.sleep(.68)
print(len(db),sum(map(len,db.values())))
