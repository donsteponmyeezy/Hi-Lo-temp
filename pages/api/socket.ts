import { play } from '@/api-core/controllers/GameController'
import { Server } from 'socket.io'

const handler = (req: any, res: any) => {
  if (res.socket.server.io) {
    console.log('Socket is already running')
  } else {
    console.log('Socket is initializing')
    const io = new Server(res.socket.server)
    res.socket.server.io = io

    io.on('connection', socket => {
      socket.on('to-server', message => {
        try {
          let msgData = JSON.parse(message)
          if(msgData && msgData.hilo){
            play(msgData).then((result)=>{
              const returnData = {hilo: true, ...result}
              socket.broadcast.emit('to-client', JSON.stringify(returnData))
            })
          }
        } catch(e){}
        
      })
    })
  }
  res.end()
}

export default handler