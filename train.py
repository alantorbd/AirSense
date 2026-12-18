"""Rebuild the local inference artifact from the original 17-column thesis CSV."""
import json
import sys
from pathlib import Path
import pandas as pd
import numpy as np
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.ensemble import ExtraTreesClassifier
from imblearn.over_sampling import SMOTENC

try:
    data = pd.read_csv(sys.argv[1], encoding='utf-8-sig')
except UnicodeDecodeError:
    data = pd.read_csv(sys.argv[1], encoding='latin1')
names = ['PM2.5 (µg/m³)','PM10 (µg/m³)','CO2 (ppm)','CO (ppm)','Humidity (%)','Temperature (°C)','AgeYears','Sex','job_c','Maritalstatus_c','mold','mosquitorepellants','CookingPlace_c']
targets = ['Cough','Wheezing','ShortnessBreath','NasalSymptoms']
keys = ['pm25','pm10','co2','co','humidity','temperature','age','sex','job','marital','mould','repellent','cooking']
X = data[names].copy()
X.columns = keys
numeric = ['pm25','co2','co','humidity','temperature','age']
categories = keys[8:]
encoder = OneHotEncoder(sparse_output=False).fit(X[categories])
def transform(frame):
    return np.column_stack([frame[numeric], encoder.transform(frame[categories])])

artifact = dict(numeric=numeric, categories=categories, rows=len(X), forests=[],
    options={k:sorted(X[k].unique().tolist()) for k in keys[7:]},
    ranges={k:[float(X[k].min()),float(X[k].max())] for k in keys[:7]})
expected = []
for target in targets:
    y = data[target].map({'Yes':1,'No':0})
    scaled = X[numeric+categories].copy()
    scaler = StandardScaler()
    scaled[numeric] = scaler.fit_transform(X[numeric])
    balanced, labels = SMOTENC(categorical_features=categories,random_state=42).fit_resample(scaled,y)
    balanced[numeric] = scaler.inverse_transform(balanced[numeric])
    model = ExtraTreesClassifier(n_estimators=100,max_depth=6,min_samples_leaf=5,random_state=42)
    model.fit(transform(balanced), labels)
    trees = []
    for estimator in model.estimators_:
        tree = estimator.tree_
        trees.append([[int(tree.feature[i]),float(tree.threshold[i]),int(tree.children_left[i]),
                       int(tree.children_right[i]),float(tree.value[i,0,1]/tree.value[i,0].sum())]
                      for i in range(tree.node_count)])
    artifact['forests'].append(trees)
    expected.append(model.predict_proba(transform(X))[:,1])
Path('model.json').write_text(json.dumps(artifact,allow_nan=False))
if '--verify' in sys.argv:
    Path('verify.json').write_text(json.dumps([X.to_dict('records'),np.array(expected).T.tolist()]))
print(len(X), 'rows, four forests exported')
