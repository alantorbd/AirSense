const express = require("express");
const model = require("./model.json");
const predict = require("./predict");
const app = express();
app.use(express.json({ limit: "10kb" }));
app.use(express.static("public"));
const sensorKeys = Object.keys(model.ranges).filter((key) => key !== "age");
let latest;
function valid(row, keys) {
  return keys.every(
    (key) =>
      Number.isFinite(row?.[key]) &&
      (key === "temperature" || row[key] >= 0) &&
      (key !== "humidity" || row[key] <= 100) &&
      Number.isFinite(Math.fround(row[key])),
  );
}
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.get("/api/schema", (req, res) => res.json(model.options));
app.post("/api/sensor", (req, res) => {
  if (
    !process.env.SENSOR_KEY ||
    req.get("X-Sensor-Key") !== process.env.SENSOR_KEY
  )
    return res.sendStatus(403);
  if (!valid(req.body, sensorKeys)) return res.sendStatus(400);
  const values = Object.fromEntries(
    sensorKeys.map((key) => [key, req.body[key]]),
  );
  latest = { values, time: Date.now() };
  res.sendStatus(204);
});
app.get("/api/sensor", (req, res) => {
  if (!latest || Date.now() - latest.time > 30000) return res.sendStatus(204);
  res.json(latest);
});
app.post("/api/predict", (req, res) => {
  const row = req.body;
  if (
    !valid(row, Object.keys(model.ranges)) ||
    !Object.entries(model.options).every(([key, values]) =>
      values.includes(row[key]),
    )
  )
    return res
      .status(400)
      .json({ error: "Check the readings and complete all fields." });
  const outside = model.numeric.filter((key) => {
    const [min, max] = model.ranges[key];
    return row[key] < min || row[key] > max;
  });
  res.json({ scores: predict(row), outside });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});
