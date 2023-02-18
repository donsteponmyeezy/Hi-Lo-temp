import type { NextApiRequest, NextApiResponse } from 'next'
import UserModel from "../models/UserModel";
import Joi from "joi";
import * as web3 from "@solana/web3.js";
import bs58 from "bs58";
import base58 from "bs58";
import { verifySocketNonce } from '../middleware/verifySocketNonce';
import { $BONK_DECIMALS } from '@/utils';

const cardRanks = ["2","3","4","5","6","7","8","9","10","JACK","QUEEN","KING","ACE",];
const redSuits = [
  "HEARTS",
  "DIAMONDS"
]
const MULTIPLIERS = {
  high: [1.046875,1.127272727,1.23375,1.354166667,1.534375,1.780357143,2,2.4225,2.86875,3.6125,5.1,10,0],
  low: [0,10,5.1,3.6125,2.86875,2.4225,,2,1.780357143,1.534375,1.354166667,1.23375,1.127272727,1.046875],
  same: [12,12,12,12,12,12,12,12,12,12,12,12,12],
  suit: 3,
  color: 1.5,
}
const ShuffleDeckUrl =
  "https://www.deckofcardsapi.com/api/deck/new/shuffle/?deck_count=1";
const makeDrawCardUrl = (deckId: any) =>
  `https://www.deckofcardsapi.com/api/deck/${deckId}/draw/?count=1`;
  
const fetchAndShuffleDeck = async () => {
  try{
    const response1 = await fetch(ShuffleDeckUrl);
    const data1 = await response1.json();
    const url = makeDrawCardUrl(data1.deck_id);
    const response2 = await fetch(url)
    const data2 = await response2.json();
    return data2.cards[0];
  }
  catch(e){console.log(e)}
  return null;
};
const handleGuess = (cardOne: any, cardTwo: any, guess: any, betAmount: number, pSameSuit: boolean, pSameColor: boolean) => {
  const rankOne = cardRanks.indexOf(cardOne.value);
  const rankTwo = cardRanks.indexOf(cardTwo.value);
  const rankResult = rankTwo - rankOne; // greater -> >0, same-> 0, lower-> <0
  const sameSuit = cardOne.suit === cardTwo.suit;
  const sameColor = redSuits.includes(cardOne.suit) === redSuits.includes(cardTwo.suit);
  let correct = false;
  let multiplier: any = 0;
  switch (guess) {
    case "high":
      if(rankResult > 0){
        multiplier = MULTIPLIERS.high[rankTwo];
        correct = true;
      }
      break;
    case "low":
      if(rankResult < 0){
        multiplier = MULTIPLIERS.low[rankTwo];
        correct = true;
      }
      break;
    case "same":
      if(rankResult === 0){
        multiplier = MULTIPLIERS.same[rankTwo];
        correct = true;
      }
      break;
    default:
      break;
  }

  if(sameSuit && pSameSuit){
    multiplier *= MULTIPLIERS.suit;
  }else{
    if(pSameSuit && !sameSuit) correct = false;
  }

  if(sameColor && pSameColor){
    multiplier *= MULTIPLIERS.color;
  }else{
    if(pSameColor && !sameColor) correct = false;
  }
  
  const score = correct ? betAmount * multiplier : 0;
  return {correct, score}
};

export const play = async function (body: any) {
  const verifyResult =  await verifySocketNonce(body);
  if(!verifyResult.success){
    return verifyResult;
  }
  // Validate form
  const DepositSchema = Joi.object().keys({
      hilo: Joi.boolean().required(),
      wallet: Joi.string().required(),
      amount: Joi.number().required(),
      nonce: Joi.string().required(),
      cardOne: Joi.any().required(),
      guess: Joi.string().required(),
      sameSuit: Joi.boolean().required(),
      sameColor: Joi.boolean().required(),
      isBonk: Joi.boolean().required(),
  })

  const inputValidation = DepositSchema.validate(body)
  if(!!inputValidation.error) return {success: false, error: inputValidation.error.details[0].message}

  //Find user
  let foundUser
  try {
      foundUser = await UserModel.findOne({wallet: body.wallet}).exec()
  } catch (e) {
      console.log(e)
      return {success: false, error: "db error!"};
  }

  if(!!foundUser) {
    const { wallet, amount, cardOne, guess, sameSuit, sameColor, isBonk } = body;
    const decimals = isBonk ? $BONK_DECIMALS : web3.LAMPORTS_PER_SOL;
    const originCredit = isBonk ? foundUser.creditBonk: foundUser.credit;
    if(originCredit < amount * decimals) {
        return {success: false, error: "Insufficient credit!"};
    }
    // run game
    const cardTwo = await fetchAndShuffleDeck();
    if(!cardTwo){
      return {success: false, error: "card not fetched!"};
    }
    const gameResult = handleGuess(cardOne, cardTwo, guess, amount, sameSuit, sameColor);
    const prize = gameResult.score * decimals;
      const newCredit = originCredit - amount * decimals + prize;
      const filter = { wallet: wallet };
      const updateUser = isBonk ? {
          $set: {
            creditBonk: newCredit
          },
      }
      :
      {
        $set: {
          credit: newCredit
        },
      }
      await UserModel.updateOne(filter, updateUser);
    return {success: true, cardTwo, score: gameResult.score, correct: gameResult.correct};
  }
  return {success: false, error: "Invalid user!"};

};