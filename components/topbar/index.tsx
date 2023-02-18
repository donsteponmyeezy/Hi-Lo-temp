/* eslint-disable react-hooks/exhaustive-deps */
import React, { useEffect, useState } from 'react'
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui'
import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction } from '@solana/web3.js'
import { authorizeUser, createNonce, depositCredit, getCredit, getDepositAddress, withdrawCredit } from '@/functions/api-queries'
import { Select } from '../common/Select'
import { toast } from 'react-hot-toast'
import Image from 'next/image'
import logoImage from '/public/imgs/basedlogo.jpg'
import { $BONK_DECIMALS, $BONK_MINT, MIN_SOL_BALANCE } from '@/utils'
import { getTokenAccountInfo, getWalletTokenAccount } from '@/utils/spl-utils/common'
import { createAssociatedTokenAccountInstruction, createTransferInstruction, getAssociatedTokenAddressSync } from '@solana/spl-token'

interface NavbarProps {
  className?: string,
  creditUpdated: boolean,
  setCreditUpdated: React.Dispatch<React.SetStateAction<boolean>>
}

export const Topbar = ({ className, creditUpdated, setCreditUpdated }: NavbarProps) => {
  const [rendered, setRendered] = useState(false);
  const [signed, setSigned] = useState(false);
  const [isDepositing, setIsDepositing] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [balance, setBalance] = useState(0);
  const [balanceBonk, setBalanceBonk] = useState(0);
  const [balanceUpdated, setBalanceUpdated] = useState(false);
  const [credit, setCredit] = useState(0);
  const [creditBonk, setCreditBonk] = useState(0);
  const [depositAddress, setDepositAddress] = useState("");
  const {connection} = useConnection();
  const {publicKey, connected, signMessage, signTransaction} = useWallet();

  async function signNonceMessage(nonce: string) {
    const message = `Authorize your wallet. nonce:${nonce}`;
    const encodedMessage = new TextEncoder().encode(message);
    if(signMessage){
      const signature = await signMessage(encodedMessage);
      authWallet(message, signature, nonce);
    }
  }
  async function authWallet(message: string, signature: Uint8Array, nonce: string) {
    if(publicKey){
      const data = {
        wallet: publicKey,
        message: message,
        signature: Object.values(signature),
        nonce: nonce
      };
      authorizeUser(data)
          .then(
            status => {
                  if (status === 200) {
                      sessionStorage.setItem("user_wallet", publicKey?.toString());
                      sessionStorage.setItem("signature", signature.toString());
                      sessionStorage.setItem("nonce", nonce);
                      setSigned(true);
                  }
              }
          )
    }
  }
  useEffect(() => {
    setRendered(true);
  }, [])
  useEffect(() => {
    try {
        if (publicKey && !signed) {
            createNonce(publicKey.toString())
                .then(
                    nonce => {
                      signNonceMessage(nonce);
                    }
                );
        }
    } catch(e) {
        console.log(e);
    }
  }, [publicKey]);

  useEffect(() => {
    if(connected && publicKey && signed){
      connection.getBalance(publicKey).then((val)=>{
        if(val > 0 && val != balance){
          setBalance(val / LAMPORTS_PER_SOL);
        }
        getTokenAccountInfo(connection, publicKey, $BONK_MINT).then((info: any)=>{
          if(info){
            setBalanceBonk(info.uiAmount);
            setCreditUpdated(!creditUpdated);
          }
        })
      })
    }
  }, [publicKey, connected, balanceUpdated, signed])

  
  useEffect(() => {
    if(publicKey && signed){
      getCredit(publicKey.toString()).then((val: any)=>{
        setCredit(val.credit / LAMPORTS_PER_SOL);
        setCreditBonk(val.creditBonk / $BONK_DECIMALS);
      })
    }
  }, [creditUpdated, signed])
  useEffect(() => {
    if(connected && publicKey && signed){
      if(publicKey){
        getDepositAddress(publicKey.toString()).then((val)=>{
          setDepositAddress(val);
        })
      }
    }
  }, [publicKey, connected, connection, signed])

  const options: string[] = ['Deposit SOL', 'Withdraw SOL', 'Deposit BONK', 'Withdraw BONK']
  
  const handleClose = () => {
  }
  const handleChange = (selected: string) => {
    if(publicKey){
      const nonce = sessionStorage.getItem("nonce") as string;
      if(selected === options[0]){//deposit SOL
        const depositAmountStr = prompt("Input SOL amount to deposit", "1");
        if(!depositAmountStr){
          return;
        }
        try {
          const depositAmount = parseFloat(depositAmountStr!);
          const depositPubkey = new PublicKey(depositAddress);
          setIsDepositing(true);
          deposit(depositPubkey, depositAmount + 0.0001).then(()=>{
            console.log("deposited to vault", depositPubkey.toString());
            depositCredit(publicKey.toString(), depositAmount, nonce, false).then((data: any)=>{
              if(data.success){
                toast.success(data.success);
              }
              else {
                toast.error("error occured");
              }
              setBalanceUpdated(!balanceUpdated);
              setCreditUpdated(!creditUpdated);
              setIsDepositing(false);
            });
          });
        } catch(e){
          console.log("error occured!", e);
          setIsDepositing(false);
        }
      } else if(selected === options[1]){//withdraw SOL
        const withdrawAmountStr = prompt("Input SOL amount to withdraw");
        if(!withdrawAmountStr){
          return;
        }
        try {
          const withdrawAmount = parseFloat(withdrawAmountStr!);
          setIsWithdrawing(true);
          withdrawCredit(publicKey.toString(), withdrawAmount, nonce, false).then((data: any)=>{
            if(data.success){
              toast.success(data.success);
            }
            else {
              toast.error("error occured");
            }
            setBalanceUpdated(!balanceUpdated);
            setCreditUpdated(!creditUpdated);
            setIsWithdrawing(false);
          });
        } catch(e){
          console.log("error occured!", e);
          setIsWithdrawing(false);
        }
      } else if(selected === options[2]){//deposit BONK
        const depositAmountStr = prompt("Input amount to deposit", "100");
        try {
          const depositAmount = parseFloat(depositAmountStr!);
          const depositPubkey = new PublicKey(depositAddress);
          setIsDepositing(true);
          depositBonk(depositPubkey, depositAmount).then(()=>{
            depositCredit(publicKey.toString(), depositAmount, nonce, true).then((data: any)=>{
              if(data.success){
                toast.success(data.success);
              }
              else {
                toast.error("error occured");
              }
              setBalanceUpdated(!balanceUpdated);
              setCreditUpdated(!creditUpdated);
              setIsDepositing(false);
            });
          });
        } catch(e){
          console.log("error occured!", e);
        }
      } else if(selected === options[3]){//withdraw BONK
        const withdrawAmountStr = prompt("Input amount to withdraw", "100");
        try {
          const withdrawAmount = parseFloat(withdrawAmountStr!);
          setIsWithdrawing(true);
          withdrawCredit(publicKey.toString(), withdrawAmount, nonce, true).then((data: any)=>{
            if(data.success){
              toast.success(data.success);
            }
            else {
              toast.error("error occured");
            }
            setBalanceUpdated(!balanceUpdated);
            setCreditUpdated(!creditUpdated);
            setIsWithdrawing(false);
          });
        } catch(e){
          console.log("error occured!", e);
        }
      }
    }
  }
  const deposit = async (vaultPubkey: PublicKey, depositAmount: number) => {
    if(publicKey && signTransaction){
      const transaction = new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: publicKey,
          toPubkey: vaultPubkey,
          lamports: Math.floor(LAMPORTS_PER_SOL * depositAmount),
        })
      );
      transaction.feePayer = publicKey;
      transaction.recentBlockhash = (
        await connection.getLatestBlockhash()
      ).blockhash;
      const signedTransaction = await signTransaction(transaction);
      const sig = await connection.sendRawTransaction(
        signedTransaction.serialize()
      );
      await connection.confirmTransaction(sig, "finalized");
    }
    
  }

  const depositBonk = async (vaultPubkey: PublicKey, depositAmount: number) => {
    if(publicKey && signTransaction && depositAmount < balance){
      const curAta = await getWalletTokenAccount(connection, publicKey, $BONK_MINT)
      const ata = getAssociatedTokenAddressSync($BONK_MINT, vaultPubkey)
      const balance = await connection.getBalance(vaultPubkey)
      const solDeposit = MIN_SOL_BALANCE - balance;

      const transaction = new Transaction();
      if(solDeposit > 0){
        transaction.add(
          SystemProgram.transfer({
            fromPubkey: publicKey,
            toPubkey: vaultPubkey,
            lamports: solDeposit,
          })
        );
      }
      const ataAccountInfo = await connection.getAccountInfo(ata)
      if(!ataAccountInfo) {
        transaction.add(
          createAssociatedTokenAccountInstruction(
              publicKey,
              ata,
              vaultPubkey,
              $BONK_MINT,
          )
        );
      }
      transaction.add(
        createTransferInstruction(
          curAta,
          ata,
          publicKey,
          depositAmount * $BONK_DECIMALS
        )
      )
      transaction.feePayer = publicKey;
      transaction.recentBlockhash = (
        await connection.getLatestBlockhash()
      ).blockhash;
      const signedTransaction = await signTransaction(transaction);
      const sig = await connection.sendRawTransaction(
        signedTransaction.serialize()
      );
      await connection.confirmTransaction(sig, "finalized");
    }
  }
  return rendered ? (
    <div className={`inline-flex w-full py-1 bg-[#1b1b1b] border-bottom ${className || ''}`}>
      <div className='inline-flex ml-[30px] items-center justify-center'>
        <Image className='logo-item-img' src={logoImage} width={350} height={250} alt='logo' />
      </div>

      <div className='inline-flex w-full'>
        <div className='m-auto text-white font-poppins'>
          Credit: {credit.toFixed(3)} SOL, {creditBonk.toFixed(3)} BONK
        </div>
      </div>
      <div className='inline-flex items-center h-16 px-8 gap-x-8 border-l-slate-400 last:border-l-[1px]'>
        <Select
          defaultOption={isDepositing ? "Depositing..." : isWithdrawing ? "Withdrawing..." : balance.toFixed(3) + "SOL,"+balanceBonk.toFixed(3) + "BONK"}
          options={options}
          handler={handleChange}
          closeHandler={handleClose}
          className={`h-12 !min-w-[200px] rounded-md bg-pink-600 font-semibold text-white text-small shadow-md md:min-w-fit hover:bg-pink-800`}
        />
        <WalletMultiButton className='shadow-md transition-colors min-w-[160px] justify-self-end' />
      </div>
    </div>
  ) : (
    <></>
  )
}
