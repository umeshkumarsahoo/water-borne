SIH25001 — Smart Community Health Monitoring (Final ZIP)
==========================================================

Files included:
- index.html, styles.css, app.js   : Frontend (Bootstrap, Leaflet, Chart.js)
- data/sample_dataset_ne_1000.json : Synthetic dataset (~1008 rows)
- data/admins.json                 : Initial admins
- ml/model.joblib                  : Trained sklearn logistic regression model
- ml/predictRisk.js                : JS predictor generated from model weights (used by app.js)
- pipeline.py                      : End-to-end ML pipeline (generate & train)
- assets/                          : icons
- README.md, requirements.txt      : this README + python deps

Admin credentials (initial):
- admin / Admin@123   (superadmin)
- officer1 / Officer@123
- engineer / Eng@123

Run frontend:
1. Unzip the package
2. Run a simple server (recommended):
   python3 -m http.server 8000
   Open: http://localhost:8000
3. Search locations, click 'Show', or login as admin to open Admin panel

Notes:
- This is a prototype: admin accounts are stored client-side for demo purposes only.
- To update frontend predictor after retraining, update ml/predictRisk.js with new coefficients printed by the pipeline.
