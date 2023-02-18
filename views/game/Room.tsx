/* eslint-disable @next/next/no-img-element */
/* eslint-disable react-hooks/exhaustive-deps */
import { Button } from '@/components/common'
import { useWallet } from '@solana/wallet-adapter-react'
import { useRouter } from 'next/router'
import React, { useRef } from 'react'
import { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import { FaCheck } from 'react-icons/fa'
import { setTimeout } from 'timers'
import io from 'socket.io-client'
let socket: any;

export const Room = ({ creditUpdated, setCreditUpdated }: any) => {
  const [rendered, setRendered] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const socketInitializer = async () => {
    await fetch('/api/socket')
    socket = io()

    socket.on('connect', () => {
      console.log('socket connected')
    })
    socket.on('to-client', (message: any) => {
      try {
        let msgData = JSON.parse(message)
        if(msgData && msgData.monopoly){
          msgData.msg += "->parent"
          postMessage(JSON.stringify(msgData))
        }
      } catch(e){}
    })
  }
  const postHandler = (event: MessageEvent) => {
    try{
      const message = event.data;
      let msgData = JSON.parse(message)
      if(msgData && msgData.monopoly){
        msgData.msg += "->parent"
        socket.emit('to-server', JSON.stringify(msgData))
      }
    } catch(e){}
  };
  useEffect(()=>{
    setRendered(true);
  }, [])
  useEffect(()=>{
    socketInitializer()
  }, [rendered])

  useEffect(() => {
    window.addEventListener('message', postHandler);
    return () => window.removeEventListener('message', postHandler);
  }, []);

  const postMessage = (message: string) => {
    iframeRef.current!.contentWindow!.postMessage(message);
  };
  return (
    <main className='w-full h-full'>
      <iframe
        className='w-full h-full'
        src='/monopoly/index.html'
        ref={iframeRef}
      ></iframe>
    </main>
  )
}
