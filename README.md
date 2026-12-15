# AirSense | DUET research prototype

Install Node.js 22 or 24 with npm. Extract the archive. Open PowerShell in AirSense, where package.json is located.

    npm.cmd ci
    npm.cmd start

Open http://127.0.0.1:3000 in Chrome. Use Fill all fields with example data, then Check inputs.
Internet is needed for installation. For later runs use npm.cmd start. Stop with Ctrl+C.
On macOS/Linux use npm instead of npm.cmd. After editing app.jsx run npm.cmd run build.
React is prebuilt. Express and Node serve the app and model locally. No database or Python required for inference.
All six personal and household values are manual in both modes. No Symptoms means all four scores are <= 0.5.
Scores are mean positive leaf proportions. This is research on reported symptoms, not clinical diagnosis or validated future risk.

## Automatic mode
Use DT-06 in transparent TCP server mode on the same network, UART 9600 baud.
The bridge expects one newline-terminated tab-separated row: CO2, temperature, humidity, PM1, PM2.5, PM10, CO.
Incomplete rows and Wait are skipped. PM1 and PM10 are ignored. Stop the existing server first.
PowerShell window 1 in AirSense:

    $env:SENSOR_KEY="choose-your-own-key"
    npm.cmd start

PowerShell window 2 in AirSense (same key, replace example IP and port with your module settings):

    $env:SENSOR_KEY="choose-your-own-key"
    node bridge.js 192.168.1.50 9000

Select Automatic. The bridge posts to /api/sensor with X-Sensor-Key. HTTP 204 means accepted.
The UI polls every 3 seconds. Data expires after 30 seconds. Results refer to the snapshot at Check inputs.
Tested with simulated TCP input. Physical hardware was unavailable.

## Optional retraining
Stop the server. Use Python 3.12 and your private original CSV, supplied separately.

    py -3.12 -m venv .venv
    .venv\Scripts\python.exe -m pip install -r requirements.txt
    .venv\Scripts\python.exe train.py "C:\data\collected_dataset_orginal.csv"
    npm.cmd start

model.json is a fresh fit on 545 observations with the notebook's 11 final features (excluding PM10 and sex).
Per target: SMOTENC with standardised numeric neighbours, inverse scaling, one-hot encoding, 100 Extra Trees,
depth 6, minimum leaf 5, random state 42. Keep the model private.
Node scores matched Python for all 545 rows. This verifies export fidelity only, not predictive performance.
The optional --verify flag writes sensitive records into verify.json. Keep that file private.
