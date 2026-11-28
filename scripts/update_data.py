import csv
import io
import json
import math
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

URL = 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS2,DGS10'

def convert(text):
    points = []
    for row in csv.DictReader(io.StringIO(text)):
        try:
            two, ten = float(row['DGS2']), float(row['DGS10'])
        except (ValueError, TypeError):
            continue
        date = row.get('observation_date') or row.get('DATE')
        if date and date >= '2021-01-01' and math.isfinite(two) and math.isfinite(ten):
            points.append({'date': date, 'two': two, 'ten': ten})
    if not points:
        raise ValueError('FRED returned no valid observations')
    return {'updatedAt': datetime.now(timezone.utc).isoformat(), 'source': URL, 'points': points}

if __name__ == '__main__':
    with urllib.request.urlopen(URL, timeout=60) as response:
        data = convert(response.read().decode('utf-8-sig'))
    target = Path(__file__).resolve().parents[1] / 'data.json'
    temporary = target.with_suffix('.tmp')
    temporary.write_text(json.dumps(data, separators=(',', ':')) + '\n')
    temporary.replace(target)
