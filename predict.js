const model = require('./model.json')
function predict(row) {
  const inputs = model.numeric.map(key => Math.fround(row[key]))
  for (const key of model.categories) {
    for (const value of model.options[key]) inputs.push(Number(value === row[key]))
  }
  return model.forests.map(forest => {
    let total = 0
    for (const tree of forest) {
      let node = tree[0]
      while (node[0] >= 0) {
        node = tree[inputs[node[0]] <= node[1] ? node[2] : node[3]]
      }
      total += node[4]
    }
    return total / forest.length
  })
}
module.exports = predict
