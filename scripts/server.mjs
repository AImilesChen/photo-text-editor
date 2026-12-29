import {spawn} from 'node:child_process'
import fs from 'node:fs'
const python=process.env.PYTHON || (process.platform==='win32'?'.venv/Scripts/python.exe':'.venv/bin/python')
const server=spawn(fs.existsSync(python)?python:'python',['-u','scripts/server.py'],{stdio:'inherit',windowsHide:true})
server.on('exit',code=>{process.exitCode=code??0})
for(const sig of ['SIGTERM','SIGINT'])process.on(sig,()=>server.kill())
