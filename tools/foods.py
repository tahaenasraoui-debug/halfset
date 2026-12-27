"""Makes assets/data/foods.bin from the USDA "SR Legacy" CSV files (public domain, CC0).
   python3 -I tools/foods.py <folder with the CSV files>
   One food per line: id|name|group|nutrients per 100 g|portions. An empty nutrient means it was never measured, which is not the same as none."""
import csv, sys, re, os
D, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/data/foods.bin')
# Order must match NUTRIENTS in src/data/nutrients.ts. Several ids are added together (omega-3) or tried in turn (|).
N = ['1008','1003','1005','1004','1079','2000|1063','1258','1292','1293','1257','1404|1270+1278+1280+1272','1253','1093','1092','1087','1089','1090','1091','1095','1098','1101','1103','1106','1162','1114','1109','1185','1165','1166','1167','1170','1175','1190','1178','1180','1057','1018','1051']
rows = lambda f: csv.DictReader(open(os.path.join(D, f), encoding='utf-8'))
val, por = {}, {}
want = set(re.findall(r'\d+', ' '.join(N)))
for r in rows('food_nutrient.csv'):
    if r['nutrient_id'] in want and r['amount']: val.setdefault(r['fdc_id'], {})[r['nutrient_id']] = float(r['amount'])
for r in rows('food_portion.csv'):
    por.setdefault(r['fdc_id'], []).append((int(r['seq_num'] or 0), float(r['amount'] or 1), (r['modifier'] or r['portion_description']).strip(), float(r['gram_weight'] or 0)))
sr = lambda x: '0' if x == 0 else re.sub(r'^0\.', '.', f'{float(f"{x:.3g}"):f}'.rstrip('0').rstrip('.') if x < 1000 else str(round(x)))
def nut(v, spec):
    tot = None
    for part in spec.split('+'):
        x = next((v[i] for i in part.split('|') if i in v), None)
        if x is not None: tot = (tot or 0) + x
    return '' if tot is None else sr(tot)
def tidy(s):
    s = re.sub(r"\s*\(Includes foods for USDA's Food Distribution Program\)", '', s); return re.sub(r'\s+', ' ', s).replace('|', '/').strip()
SKIP = {'Baby Foods'}
cat = {r['id']: r['description'] for r in rows('food_category.csv')}; groups = []; out = []
for r in rows('food.csv'):
    c = cat[r['food_category_id']]; v = val.get(r['fdc_id'], {})
    if c in SKIP or '1008' not in v: continue
    if c not in groups: groups.append(c)
    ps, seen = [], set()
    # One medium banana is what people mean, not a cup of it mashed.
    for _, a, d, g in sorted(por.get(r['fdc_id'], []), key=lambda x: (not re.search(r'\bmedium\b', x[2]), x[0])):
        if g <= 0 or not d or 'yield' in d: continue
        d = re.sub(r'\s*\([^)]*\)?', '', d).strip(' ,') or d
        d = re.sub(r'\s+', ' ', d.replace('|', '/').replace(';', ',').replace('~', '-')); d = ({.5: '1/2', .25: '1/4', .75: '3/4', 1.5: '1 1/2', .33: '1/3', .333: '1/3', .67: '2/3', .12: '1/8', .13: '1/8', .125: '1/8', .17: '1/6', .167: '1/6', .2: '1/5', .1: '1/10'}.get(a, re.sub(r'^\.', '0.', sr(a))) + ' ' + d) if a != 1 or not re.match(r'\d', d) else d
        if d not in seen and len(ps) < 5: seen.add(d); ps.append(f'{d[:44]}~{sr(g)}')
    out.append('|'.join([r['fdc_id'], tidy(r['description']), str(groups.index(c)), ','.join(nut(v, s) for s in N).rstrip(','), ';'.join(ps)]))
os.makedirs(os.path.dirname(OUT), exist_ok=True); open(OUT, 'w', encoding='utf-8').write(';'.join(groups) + '\n' + '\n'.join(out)); print(len(out), 'foods')
