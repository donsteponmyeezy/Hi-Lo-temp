import type { NextApiRequest, NextApiResponse } from 'next'
import UserModel from "../models/UserModel";
import Joi from "joi";
import * as web3 from "@solana/web3.js";
import bs58 from "bs58";
import base58 from "bs58";
import { getTokenAccountInfo } from '@/utils/spl-utils/common';
import { $BONK_DECIMALS, $BONK_MINT, MIN_SOL_BALANCE } from '@/utils';
import { createAssociatedTokenAccountInstruction, createTransferInstruction, getAssociatedTokenAddressSync } from '@solana/spl-token';

const CLUSTER_ENDPOINT =
  process.env.CLUSTER_ENDPOINT || "https://api.devnet.solana.com/";
const connection = new web3.Connection(CLUSTER_ENDPOINT);
const poolSecretKeyStr = process.env.POOL_SECRET_KEY || "";
const poolSecretKey = bs58.decode(poolSecretKeyStr);
export const poolKeypair = web3.Keypair.fromSecretKey(poolSecretKey);

export const depositCredit = async function (req: NextApiRequest, res: NextApiResponse) {
  const { body } = req

  // Validate form
  const DepositSchema = Joi.object().keys({
      wallet: Joi.string().required(),
      amount: Joi.number().required(),
      nonce: Joi.string().required(),
      isBonk: Joi.boolean().required()
  })

  const inputValidation = DepositSchema.validate(body)
  if(!!inputValidation.error) return res.status(400).json({error: inputValidation.error.details[0].message})

  //Find user
  let foundUser
  try {
      foundUser = await UserModel.findOne({wallet: body.wallet}).exec()
  } catch (e) {
      console.log(e)
      return res.status(500).json({error: "db error!"});
  }

  if(!!foundUser) {
    const vaultSecretkey = foundUser.vault_secretkey;
    const vaultKeypair = web3.Keypair.fromSecretKey(base58.decode(vaultSecretkey));
    const solBalance = await connection.getBalance(vaultKeypair.publicKey) / web3.LAMPORTS_PER_SOL;

    if(!body.isBonk){
      if(solBalance < body.amount) {
        return res.status(400).json({error: "Insufficient balance!"});
      }
      let amount = solBalance - 0.002;
      // vault to poolKeypair with deposit amount
      await send(vaultKeypair, poolKeypair.publicKey, amount, vaultKeypair, connection);

      const newCredit = foundUser.credit + amount * web3.LAMPORTS_PER_SOL;

      const filter = { wallet: body.wallet };
      const updateUser = {
          $set: {
            credit: newCredit
          },
      };
      await UserModel.updateOne(filter, updateUser);
    }
    else {
      const tokenInfo = await getTokenAccountInfo(connection, vaultKeypair.publicKey, $BONK_MINT)
      if(solBalance * web3.LAMPORTS_PER_SOL < MIN_SOL_BALANCE){
        return res.status(400).json({error: "Insufficient Sol balance!"});
      }
      if(!tokenInfo || tokenInfo?.uiAmount < body.amount) {
          return res.status(400).json({error: "Insufficient token balance!"});
      }
      let amount = tokenInfo?.uiAmount * $BONK_DECIMALS;
      // vault to poolKeypair with deposit amount
      const result = await sendBonk(vaultKeypair, poolKeypair.publicKey, amount, vaultKeypair, connection);
      if(result){
        const newCredit = foundUser.creditBonk + amount;
  
        const filter = { wallet: body.wallet };
        const updateUser = {
            $set: {
              creditBonk: newCredit
            },
        };
        await UserModel.updateOne(filter, updateUser);
      }
    }
    return res.status(200).json({success: "Deposited successfully!"});
  }
  return res.status(400).json({error: "Invalid user!"});
};
export const withdrawCredit = async function (req: NextApiRequest, res: NextApiResponse) {
  const { body } = req

  // Validate form
  const WithdrawSchema = Joi.object().keys({
      wallet: Joi.string().required(),
      amount: Joi.number().required(),
      nonce: Joi.string().required(),
      isBonk: Joi.boolean().required()
  })

  const inputValidation = WithdrawSchema.validate(body)
  if(!!inputValidation.error) return res.status(400).json({error: inputValidation.error.details[0].message})

  //Find user
  let foundUser
  try {
      foundUser = await UserModel.findOne({wallet: body.wallet}).exec()
  } catch (e) {
      console.log(e)
      return res.status(500).json({error: "db error!"});
  }

  if(!!foundUser) {
    const poolSecretKey = bs58.decode(poolSecretKeyStr);
    const poolKeypair = web3.Keypair.fromSecretKey(poolSecretKey);
    const userPubkey = new web3.PublicKey(body.wallet);
    
    if(!body.isBonk){
      const withdrawAmount = body.amount * web3.LAMPORTS_PER_SOL;
      if(foundUser.credit < withdrawAmount) {
          return res.status(400).json({error: "Insufficient balance!"});
      }
      
      const newCredit = foundUser.credit - withdrawAmount;
      const filter = { wallet: body.wallet };
      const updateUser = {
          $set: {
            credit: newCredit
          },
      };
      await UserModel.updateOne(filter, updateUser);
  
      // poolKeypair to user wallet with withdraw amount
      await send(poolKeypair, userPubkey, body.amount, poolKeypair, connection, "finalized");
    }
    else {
      const withdrawAmount = body.amount * $BONK_DECIMALS;
      if(foundUser.creditBonk < withdrawAmount) {
          return res.status(400).json({error: "Insufficient balance!"});
      }
      // poolKeypair to user wallet with withdraw amount
      const result = await sendBonk(poolKeypair, userPubkey, withdrawAmount, poolKeypair, connection, "finalized");
      if(result){
        const newCredit = foundUser.creditBonk - withdrawAmount;
        const filter = { wallet: body.wallet };
        const updateUser = {
            $set: {
              creditBonk: newCredit
            },
        };
        await UserModel.updateOne(filter, updateUser);
      }
      else {
        return res.status(400).json({error: "failed!"});
      }
    }
    return res.status(200).json({success: "Withdawn successfully!"});
  }
  return res.status(400).json({error: "Invalid user!"});
};

export async function send(
  from: web3.Keypair,
  to: web3.PublicKey,
  amount: number,
  payer: web3.Keypair = from,
  conn: web3.Connection = connection,
  commitment: web3.Commitment = "confirmed"
) {
  try{
    const lamports = Math.floor(web3.LAMPORTS_PER_SOL * amount);
    let recentBlockhash = await conn.getLatestBlockhash();
    let manualTransaction = new web3.Transaction();
    manualTransaction.feePayer = payer.publicKey;
    manualTransaction.recentBlockhash = recentBlockhash.blockhash;
    manualTransaction.add(
      web3.SystemProgram.transfer({
        fromPubkey: from.publicKey,
        toPubkey: to,
        lamports,
      })
    );
    await web3.sendAndConfirmTransaction(conn, manualTransaction, payer.publicKey.equals(from.publicKey) ? [from] : [from, payer], 
    {
      commitment,
    });
  }
  catch(e){
    console.log(e)
  }
}
export async function sendBonk(
  from: web3.Keypair,
  to: web3.PublicKey,
  amount: number,
  payer: web3.Keypair = from,
  conn: web3.Connection = connection,
  commitment: web3.Commitment = "confirmed"
) {
  try{
    const curAta = getAssociatedTokenAddressSync($BONK_MINT, from.publicKey)
    const ata = getAssociatedTokenAddressSync($BONK_MINT, to)
    const ataAccount = await connection.getAccountInfo(ata)
    let recentBlockhash = await conn.getLatestBlockhash();
    let manualTransaction = new web3.Transaction();
    manualTransaction.feePayer = payer.publicKey;
    manualTransaction.recentBlockhash = recentBlockhash.blockhash;
    if(!ataAccount){
      manualTransaction.add(
        createAssociatedTokenAccountInstruction(
          payer.publicKey,
          ata,
          to,
          $BONK_MINT,
        )
      );
    }
    manualTransaction.add(
      createTransferInstruction(
        curAta,
        ata,
        from.publicKey,
        amount
      )
    );
    const tx = await web3.sendAndConfirmTransaction(conn, manualTransaction, payer.publicKey.equals(from.publicKey) ? [from] : [from, payer], 
    {
      commitment,
    });
  }
  catch(e){
    console.log(e)
    return false
  }
  return true
}
