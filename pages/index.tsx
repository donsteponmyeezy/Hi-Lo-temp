import React, { useEffect, useState } from 'react'
import { Button } from '@/components/common'
import { NextPage } from 'next'
import { FaArrowAltCircleDown } from 'react-icons/fa'
import { useRouter } from 'next/router'
import CardGame from "@/components/CardGame";

const Index: NextPage = ({creditUpdated, setCreditUpdated} : any) => {
  const router = useRouter();
  return (
    <main className='main grid-content inline-flex w-full h-full !p-0 !m-0'>
      <div className='w-full h-full overlap'></div>
      <CardGame creditUpdated={creditUpdated} setCreditUpdated={setCreditUpdated}></CardGame>
    </main>
  )
}

export default Index
