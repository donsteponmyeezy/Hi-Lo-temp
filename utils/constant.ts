import { LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";

export const $BONK_MINT = new PublicKey("MonotXHqte5ASpr3KS1TYRUjR3EWeXGLxFvupsKBkMG");
export const $BONK_DECIMALS = 10 ** 9;
export const MIN_SOL_BALANCE = 0.01 * LAMPORTS_PER_SOL;

export const cardRanks = ["2","3","4","5","6","7","8","9","10","JACK","QUEEN","KING","ACE",];
export const redSuits = [
  "HEARTS",
  "DIAMONDS"
]
export const MULTIPLIERS = {
  high: [1.046875,1.127272727,1.23375,1.354166667,1.534375,1.780357143,2,2.4225,2.86875,3.6125,5.1,10,0],
  low: [0,10,5.1,3.6125,2.86875,2.4225,,2,1.780357143,1.534375,1.354166667,1.23375,1.127272727,1.046875],
  same: [12,12,12,12,12,12,12,12,12,12,12,12,12],
  suit: 3,
  color: 1.5,
}