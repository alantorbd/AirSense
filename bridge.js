// DT-06 in transparent TCP server mode. One complete tab-delimited line per sample.
const net = require('node:net')
const readline = require('node:readline')
const [host,port] = process.argv.slice(2)
if(!host || !Number(port) || !process.env.SENSOR_KEY) throw Error('Set SENSOR_KEY and pass device IP and TCP port')
function connect(){
  const socket = net.connect(Number(port),host)
  socket.on('error',err=>console.error(err.message))
  socket.on('close',()=>setTimeout(connect,3000))
  socket.setTimeout(30000,()=>socket.destroy())
  const lines = readline.createInterface({input:socket})
  lines.on('line',async line=>{
    const fields=line.split('\t').map(s=>s.trim())
    if(fields.length!==7 || [0,1,2,4,6].some(i=>!fields[i]||!Number.isFinite(Number(fields[i]))))return
    const [co2,temperature,humidity,,pm25,,co]=fields.map(Number)
    try{
      const response=await fetch('http://127.0.0.1:3000/api/sensor',{
        method:'POST',headers:{'Content-Type':'application/json','X-Sensor-Key':process.env.SENSOR_KEY},
        body:JSON.stringify({pm25,co2,co,temperature,humidity})
      })
      console.log('Sensor status',response.status)
    }catch(err){console.error(err.message)}
  })
}
connect()
