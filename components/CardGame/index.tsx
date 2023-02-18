import React, { useState, useEffect } from "react";
import cardDown from "/public/imgs/cardDown.png";
import Image from 'next/image'
import { useWallet } from '@solana/wallet-adapter-react'
import { toast } from "react-hot-toast";
import { play } from "@/functions/api-queries";
import { cardRanks, MULTIPLIERS } from "@/utils";

const ShuffleDeckUrl =
  "https://www.deckofcardsapi.com/api/deck/new/shuffle/?deck_count=1";
const makeDrawCardUrl = (deckId: any) =>
  `https://www.deckofcardsapi.com/api/deck/${deckId}/draw/?count=1`;


const CardGame = ({creditUpdated, setCreditUpdated}: any) => {
  
  const [rendered, setRendered] = useState(false);
  const [deckId, setDeckId] = useState();
  const [cards, setCards] = useState<any[]>([]);
  const [userAnswered, setUserAnswered] = useState(false);
  const [userWon, setUserWon] = useState(false);
  const [userScore, setUserScore] = useState(0);
  const [betAmount, setBetAmount] = useState(0.1);
  const [gameStarted, setGameStarted] = useState(false);
  const [timerStarted, setTimerStarted] = useState(false);
  const [disableBtns, setDisableBtns] = useState(false);
  const [sameSuit, setSameSuit] = useState(false);
  const [sameColor, setSameColor] = useState(false);
  const [time, setTime] = useState<string>("00:00")
  const [startedTime, setStartedTime] = useState<number>(0)
  const [timeUpdated, setTimeUpdated] = useState(false)

  const {publicKey} = useWallet();

  const toWinMsg = (cardOne: any, guess: any, betAmount: number, pSameSuit: boolean, pSameColor: boolean, isBonk: boolean) => {
    const rankOne = cardRanks.indexOf(cardOne.value);
    let multiplier: any = 0;
    switch (guess) {
      case "high":
        multiplier = MULTIPLIERS.high[rankOne];
        break;
      case "low":
        multiplier = MULTIPLIERS.low[rankOne];
        break;
      case "same":
        multiplier = MULTIPLIERS.same[rankOne];
        break;
      default:
        break;
    }
    if(pSameSuit){
      multiplier *= MULTIPLIERS.suit;
    }
    if(pSameColor){
      multiplier *= MULTIPLIERS.color;
    }
    const winning = betAmount * multiplier;
    return "To win " + winning.toFixed(3) + (isBonk?" BONK":" SOL")
  };
  
  const updateCredit = () => {
    creditUpdated = !creditUpdated
    setCreditUpdated(creditUpdated)
  }
  
  useEffect(()=>{
    setRendered(true);
  }, [])
  useEffect(()=>{
    updateCredit()
  }, [rendered])
  
  const updateTime = () => {
    const now = Date.now()
    const spend = (now - startedTime) / 1000
    const minutes = Math.floor((spend % 3600) / 60)
    const minutesStr = minutes >= 10 ? minutes : '0' + minutes
    const seconds = Math.floor(spend % 60)
    const secondsStr = seconds >= 10 ? seconds : '0' + seconds
    setTime(minutesStr + ':' + secondsStr)
    setTimeout(() => {
      setTimeUpdated(!timeUpdated)
    }, 1000)
  }
  useEffect(() => {
    if (timerStarted) {
      updateTime()
    }
  }, [timerStarted, timeUpdated])

  useEffect(() => {
    const fetchAndShuffleDeck = async () => {
      const response = await fetch(ShuffleDeckUrl);
      const data = await response.json();
      setDeckId(data.deck_id);
    };
    fetchAndShuffleDeck();
  }, []);

  const handleDrawTwoCards = async () => {
    if (!deckId) return alert("deck id required");
    const response = await fetch(makeDrawCardUrl(deckId));
    const data = await response.json();
    setUserAnswered(false);
    setGameStarted(true);
    setTimerStarted(true);
    setStartedTime(Date.now())
    setTime("00:00")
    setDisableBtns(true);
    while(cards.length > 0){
      cards.pop()
    }
    cards.push(data.cards[0])
    cards.push(data.cards[0])
    setCards(cards);
    setDisableBtns(false);
  };

  const userCorrect = () => {
    setUserWon(true);
  };
  const userIncorrect = () => {
    setUserWon(false);
  };

  const handleGuess = (e: any) => {
    if(disableBtns) return;
    if(publicKey){
      if(userAnswered){
        toast.error("play again!")
        return;
      }
      const guess = e.target.id;
      const [cardOne] = cards;
      
      const nonce = sessionStorage.getItem("nonce") as string;
      const isBonk = betAmount >= 100000;
      const msgData = {hilo: true, wallet: publicKey.toString(), amount: betAmount, nonce, cardOne, guess, sameSuit, sameColor, isBonk}
      play(msgData).then((result)=>{
        if(result.success){
          const {cardTwo, score, correct} = result;
          cards[1] = cardTwo;
          setCards(cards);
          setUserAnswered(true);
          correct ? userCorrect() : userIncorrect();
          setUserScore(score)

          updateCredit()
        } else if(result.error){
          toast.error(result.error)
        } else {
          toast.error("unknown error occured!")
        }
      })
      setTimerStarted(false);
    }
    else {
      toast.error("connect your wallet first!");
    }
  };

  return (
    <div className="card-game">
      <div className="content">
        <div>
        {!gameStarted && (
          <>
            <p className="instructions-2">Click the button below to begin</p>
            <button onClick={handleDrawTwoCards} className="btn start-btn">
              Start
            </button>
          </>
        )}

  {cards.length > 0 && (
          <div className="main">
            <div className="card-container">
              <div>
                <Image
                  width={160}
                  height={200}
                  alt={`${cards[0].value} of ${cards[0].suit}`}
                  src={cards[0].image}
                  className="card"
                />
              </div>
              <button className="timer">{time}</button>
              <div className="scene">
                <div className={`flip-card ${userAnswered && "is-flipped"}`}>
                  <Image
                    width={160}
                    height={200}
                    alt="card facing down"
                    src={cardDown}
                    className="card card__face"
                  />
                  <Image
                    width={160}
                    height={200}
                    src={cards[1].image}
                    alt={`${cards[1].value} of ${cards[1].suit}`}
                    className="card card__face card__face--back"
                  />
                </div>
              </div>
            </div>
           <div className="bet-amount">
            <div className={betAmount === 0.1 ? "bet-selected" : "bet-select"} onClick={()=>setBetAmount(0.1)}>0.1 SOL</div>
            <div className={betAmount === 0.2 ? "bet-selected" : "bet-select"} onClick={()=>setBetAmount(0.2)}>0.2 SOL</div>
            <div className={betAmount === 0.3 ? "bet-selected" : "bet-select"} onClick={()=>setBetAmount(0.3)}>0.3 SOL</div>
            <div className={betAmount === 0.4 ? "bet-selected" : "bet-select"} onClick={()=>setBetAmount(0.4)}>0.4 SOL</div>
            <div className={betAmount === 0.5 ? "bet-selected" : "bet-select"} onClick={()=>setBetAmount(0.5)}>0.5 SOL</div>
            <div className={betAmount === 1 ? "bet-selected" : "bet-select"} onClick={()=>setBetAmount(1)}>1 SOL</div>
           </div>
           <div className="bet-amount">
            <div className={betAmount === 100000 ? "bet-selected" : "bet-select"} onClick={()=>setBetAmount(100000)}>100K BONK</div>
            <div className={betAmount === 200000 ? "bet-selected" : "bet-select"} onClick={()=>setBetAmount(200000)}>200K BONK</div>
            <div className={betAmount === 300000 ? "bet-selected" : "bet-select"} onClick={()=>setBetAmount(300000)}>300K BONK</div>
            <div className={betAmount === 400000 ? "bet-selected" : "bet-select"} onClick={()=>setBetAmount(400000)}>400K BONK</div>
            <div className={betAmount === 500000 ? "bet-selected" : "bet-select"} onClick={()=>setBetAmount(500000)}>500K BONK</div>
            <div className={betAmount === 1000000 ? "bet-selected" : "bet-select"} onClick={()=>setBetAmount(1000000)}>1M BONK</div>
           </div>
           <div className="choice">
              <div className="h-l-btn choice-div">
                <button className="btn" id="high" onClick={handleGuess}>
                  Guess Higher
                  <br></br>
                  <br></br>
                  {toWinMsg(cards[0], "high", betAmount, sameSuit, sameColor, betAmount >= 100000)}
                </button>
                <button className="btn same-btn" id="same" onClick={handleGuess}>
                  Guess Same
                  <br></br>
                  <br></br>
                  {toWinMsg(cards[0], "same", betAmount, sameSuit, sameColor, betAmount >= 100000)}
                </button>
                <button className="btn" id="low" onClick={handleGuess}>
                  Guess Lower
                  <br></br>
                  <br></br>
                  {toWinMsg(cards[0], "low", betAmount, sameSuit, sameColor, betAmount >= 100000)}
                </button>
              </div>
           </div>
           <div className="multiplier">
            <div className={sameSuit ? "btn" : "btn no-select"} id="suit" onClick={()=>setSameSuit(!sameSuit)}>
              Same Suit
            </div>
            <div className={sameColor ? "btn" : "btn no-select"} id="color" onClick={()=>setSameColor(!sameColor)}>
              Same Color
              </div>
           </div>
           <div className="result">
              {userAnswered && (
                <>
                  <p>
                    {userWon
                      ? "You guessed correctly! Good job!"
                      : "Sorry, you guessed incorrectly. Try again!"}
                  </p>
                  <p>Your score is: {userScore.toFixed(3)} </p>
                  <button onClick={handleDrawTwoCards} className="btn">
                    Play Again
                  </button>
                </>
              )}
            </div>
          </div>
    )}
        </div> 
      </div> 
    </div>
  );
};

export default CardGame;
