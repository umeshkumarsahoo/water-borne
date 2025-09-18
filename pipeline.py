
# pipeline.py - full ML pipeline: generates dataset, trains logistic regression, saves model & metrics
import json, random, datetime
from pathlib import Path
import pandas as pd, joblib
from sklearn.model_selection import train_test_split
from sklearn.linear_model import LogisticRegression

OUT = Path("sih_pipeline_output")
OUT.mkdir(exist_ok=True)
DATA_FILE = OUT / "dataset.json"
MODEL_FILE = OUT / "outbreak_model.joblib"
REPORT = OUT / "metrics.txt"

# generate same synthetic dataset (6 NE cities)
cities = [
    {"location":"Guwahati","lat":26.1445,"lon":91.7362,"population":1100000},
    {"location":"Shillong","lat":25.5788,"lon":91.8933,"population":350000},
    {"location":"Imphal","lat":24.8170,"lon":93.9368,"population":270000},
    {"location":"Kohima","lat":25.6740,"lon":94.1108,"population":100000},
    {"location":"Aizawl","lat":23.7271,"lon":92.7176,"population":293000},
    {"location":"Agartala","lat":23.8315,"lon":91.2868,"population":400000},
]

def generate(n_days=120):
    rows=[]
    start = datetime.date(2025,1,1)
    for city in cities:
        for d in range(n_days):
            date=start+datetime.timedelta(days=d)
            month=date.month
            monsoon=1.6 if month in [6,7,8,9] else 1.0
            rainfall = max(0,int(random.gauss(18*monsoon,18)))
            turbidity = round(max(0.2, random.gauss(2.8*monsoon,2.0)),1)
            chlorine = round(max(0.01, random.gauss(0.9,0.35)),2)
            ecoli = int(max(0, random.gauss(25 + turbidity*14 + rainfall*0.5,70)))
            pop = city["population"]
            base_rate = (ecoli*0.013) + (turbidity*0.33) - (chlorine*1.6) + (rainfall*0.008)
            expected_cases = max(0, base_rate * (pop/100000) * random.uniform(0.35,1.5))
            cases = int(round(expected_cases))
            deaths = int(round(cases*random.uniform(0.002,0.05)))
            rows.append({
                "date": date.isoformat(),
                "location_name": city["location"],
                "lat": city["lat"],
                "lon": city["lon"],
                "population": pop,
                "turbidity_NTU": turbidity,
                "chlorine_ppm": chlorine,
                "ecoli_mpn_100ml": ecoli,
                "rainfall_24h_mm": rainfall,
                "cases": cases,
                "deaths": deaths
            })
    return rows

def run():
    rows=generate(120)
    with open(DATA_FILE,'w') as f: json.dump(rows,f,indent=2)
    import pandas as pd
    df=pd.DataFrame(rows)
    df['date']=pd.to_datetime(df['date'])
    df=df.sort_values(['location_name','date']).reset_index(drop=True)
    df['outbreak_next_7d']=0
    grouped=df.groupby('location_name')
    for name, grp in grouped:
        grp=grp.reset_index()
        for idx,row in grp.iterrows():
            start=idx+1; end=idx+7
            future_sum = grp.loc[start:end,'cases'].sum() if start < len(grp) else 0
            df.loc[row.name, 'outbreak_next_7d'] = 1 if future_sum >= 25 else 0
    features=['ecoli_mpn_100ml','turbidity_NTU','chlorine_ppm','rainfall_24h_mm','cases','population']
    X=df[features].fillna(0); y=df['outbreak_next_7d']
    X_train,X_test,y_train,y_test = train_test_split(X,y,test_size=0.25,random_state=42,stratify=y)
    model = LogisticRegression(max_iter=1000)
    model.fit(X_train,y_train)
    joblib.dump(model, MODEL_FILE)
    preds = model.predict(X_test)
    from sklearn.metrics import classification_report, accuracy_score, confusion_matrix
    acc = accuracy_score(y_test,preds)
    with open(REPORT,'w') as f:
        f.write('accuracy: {:.3f}\n'.format(acc))
        f.write(classification_report(y_test,preds))
    print('Pipeline complete. model saved to', MODEL_FILE)
    print('Coefficients:', model.coef_, 'Intercept:', model.intercept_)

if __name__ == '__main__':
    run()
