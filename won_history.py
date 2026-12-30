"""BIS WS_XRU, Korean won per USD, month end. Index 0 = Dec 1984."""
import csv, io, json, sys, zipfile
from pathlib import Path
from market_inputs import download

def refresh(raw,count):
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        with archive.open(archive.namelist()[0]) as file:
            head=next(csv.reader([file.readline().decode()]))
            row=next(csv.reader([next(line for line in file if line.startswith(b'M,Monthly,KR,Korea,KRW,Won,E,')).decode()]))
    data=dict(zip(head,row))
    rates=[]
    for i in range(325+count):
        year,m=divmod(1985*12+i-1,12)
        key=f'{year}-{m+1:02}'
        rate=float(data[key])
        if not 300<rate<3000:raise ValueError(key)
        rates.append(rate)
    print(len(rates),rates[:2],rates[-2:])
    return rates
